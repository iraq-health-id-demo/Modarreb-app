import { $, $$, esc, icon, today, dayName, planDays, num, toast, brand, avatar } from './ui.js';
import { savedToast } from './sync.js';
import { progressView, chatView } from './shared.js';
import { COACH_NAME } from './config.js';
import { allExercises, setCustom, findExercise, showExercise } from './exercises.js';
import { shrink } from './ui.js';

const loadCoaches = async db => (await db.list('coaches')).filter(c => c.name);
const NAV = [['home', 'users', 'المشتركين'], ['inbox', 'chat', 'الرسائل'], ['settings', 'user', 'حسابي']];
const shell = (page, body, unread) => `<main>${body}</main><nav>${NAV.map(([k, i, t]) => `<a href="#${k}" class="${k === page ? 'on' : ''}">${icon(i)}<span>${t}</span>${k === 'inbox' && unread ? `<i>${unread}</i>` : ''}</a>`).join('')}</nav>`;
const daysLeft = end => end ? Math.round((new Date(end) - new Date(today())) / 864e5) : null;

const TEMPLATES = {
  'صدر + ترايسبس': 'بنش برس مستوي | 4 | 10\nبنش مائل بالدمبل | 3 | 12\nتفتيح كيبل | 3 | 15\nترايسبس حبل | 4 | 12\nديبس | 3 | 10',
  'ظهر + بايسبس': 'سحب أمامي | 4 | 10\nتجديف بالبار | 4 | 10\nسحب أرضي | 3 | 12\nبايسبس بالبار | 3 | 12\nهامر كيرل | 3 | 12',
  'أرجل': 'سكوات | 4 | 10\nمكبس أرجل | 4 | 12\nتمديد أرجل | 3 | 15\nثني أرجل | 3 | 12\nسمانة واقف | 4 | 15',
  'أكتاف + بطن': 'ضغط أكتاف دمبل | 4 | 10\nرفرفة جانبية | 4 | 15\nرفرفة خلفية للكتف | 3 | 15\nكرنش | 3 | 20\nبلانك | 3 | 45 ثانية',
  'كارديو': 'مشي مائل | 1 | 20 دقيقة\nدراجة | 1 | 15 دقيقة',
  'صدر + ترايسبس (سوبر سيت)': 'بنش برس مستوي | 4 | 10\n+ تفتيح كيبل | 4 | 12\nبنش مائل بالدمبل | 3 | 12\n+ ديبس | 3 | 10\nترايسبس حبل | 3 | 12\n+ ترايسبس بالبار | 3 | 12',
  'ذراعين (سوبر سيت)': 'بايسبس بالبار | 3 | 12\n+ ترايسبس حبل | 3 | 12\nهامر كيرل | 3 | 12\n+ ديبس | 3 | 10',
};

// سطر اختيار تمرين للسوبر سيت: كتابة حرة مع اقتراحات من المكتبة
const ssRow = () => `<input data-ssname list="exlib" placeholder="اسم التمرين" maxlength="60">`;

export async function coachPage(ctx, page, id, tab) {
  const { db, root, subs, user } = ctx;
  const owner = ctx.role === 'owner', token = ctx.token;
  if (page === 'chat' && id) {
    const p = await db.get('trainees/' + id);
    if (ctx.token !== token) return;
    // اطّلاع المدرب الرئيسي على محادثة مدرب آخر لا يعلّمها كمقروءة
    return chatView(ctx, id, 'coach', p?.name || 'متدرب', '#t/' + id, !!p?.coachId && p.coachId !== user.uid);
  }
  if (page === 't' && id) return traineeDetail(ctx, id, tab || 'info');
  if (page === 'exercises') return exercisesPage(ctx);
  if (page === 'settings') {
    const [me, coaches, requests] = await Promise.all([db.get('coaches/' + user.uid), loadCoaches(db), owner ? db.list('coachRequests').catch(() => []) : []]);
    if (ctx.token !== token) return;
    root.innerHTML = shell('settings', `${brand(true)}<form id="cf" class="card"><h3>ملفي كمدرب</h3>
        <label>اسمي الظاهر للمتدربين<input name="name" required maxlength="60" value="${esc(me?.name)}"></label>
        <label>التخصص (اختياري)<input name="bio" maxlength="80" value="${esc(me?.bio)}"></label><button class="btn big">حفظ</button></form>
      ${owner ? `<h3>طلبات انضمام المدربين</h3>${requests.map(r => `<section class="card"><b>${esc(r.name)}</b><p class="muted" dir="ltr">${esc(r.email)}</p><div class="two"><button class="btn" data-ok="${esc(r.id)}">موافقة</button><button class="btn ghost" data-no="${esc(r.id)}">رفض</button></div></section>`).join('') || '<p class="muted">لا توجد طلبات. لإضافة مدرب: ينشئ حساباً جديداً، ثم يرسل الطلب من «أنا مدرب» أسفل النموذج.</p>'}
      <section class="card"><h3>المدربون (${coaches.length})</h3>${coaches.map(c => `<div class="row line"><span><b>${esc(c.name)}</b> <small>${esc(c.bio)}</small></span>${c.id === user.uid ? '<span class="tag">أنت</span>' : `<button class="btn ghost" data-rm="${esc(c.id)}">إزالة</button>`}</div>`).join('')}</section>` : ''}
      <a class="item" href="#exercises">${icon('dumbbell')}<span>مكتبة التمارين وشرحها</span>${icon('back')}</a>
      <a class="item" href="#install">${icon('phone')}<span>رابط وتعليمات التثبيت</span>${icon('back')}</a><button class="btn big" id="out">${icon('out')} تسجيل الخروج</button>`);
    $('#out').onclick = () => db.signOut();
    const run = async (job, done) => {
      try { await job(); toast(done); ctx.rerender(); }
      catch (err) { console.error(err); toast('تعذر التنفيذ، تأكد من نشر قواعد Firestore الجديدة'); }
    };
    $$('[data-ok]').forEach(b => b.onclick = () => {
      const r = requests.find(x => x.id === b.dataset.ok);
      if (confirm(`اعتماد ${r.name} (${r.email}) مدرباً؟`)) run(async () => {
        if (!await db.get('admins/' + r.id)) await db.put('admins/' + r.id, { role: 'coach' });
        await db.put('coaches/' + r.id, { name: r.name, bio: '' });
        await db.del('coachRequests/' + r.id);
      }, 'تمت إضافة المدرب ✅');
    });
    $$('[data-no]').forEach(b => b.onclick = () => run(() => db.del('coachRequests/' + b.dataset.no), 'رُفض الطلب'));
    $$('[data-rm]').forEach(b => b.onclick = () => {
      const c = coaches.find(x => x.id === b.dataset.rm);
      if (confirm(`إزالة ${c.name}؟ سينتقل متدربوه إليك.`)) run(async () => {
        for (const t of (await db.list('trainees')).filter(t => t.coachId === c.id)) await db.set('trainees/' + t.id, { coachId: user.uid });
        await db.del('admins/' + c.id);
        await db.del('coaches/' + c.id);
      }, 'أُزيل المدرب');
    });
    $('#cf').onsubmit = async e => {
      e.preventDefault(); const d = new FormData(e.target);
      try { await db.set('coaches/' + user.uid, { name: d.get('name').trim(), bio: d.get('bio').trim() }); toast('تم الحفظ ✅'); ctx.rerender(); }
      catch { toast('تعذر الحفظ'); }
    };
    return;
  }
  const inbox = page === 'inbox';
  let all = [], q = '', filter = '';
  const members = {};
  const coaches = await loadCoaches(db);
  if (ctx.token !== token) return;
  const coachName = cid => coaches.find(c => c.id === cid)?.name || 'بدون مدرب';
  // الرسائل غير المقروءة تُحسب لمشتركي هذا المدرب (وغير المعيّنين للمدرب الرئيسي)
  const myUnread = p => !p.coachId || p.coachId === user.uid ? p.unreadCoach || 0 : 0;
  root.innerHTML = shell(inbox ? 'inbox' : 'home', `<header class="hello"><img class="av" src="img/icon-192.png" alt=""><div><h2>${inbox ? 'الرسائل' : 'أهلاً كابتن'}</h2><p>${esc(coachName(user.uid) === 'بدون مدرب' ? 'أكمل اسمك من «حسابي» ليظهر للمتدربين' : coachName(user.uid))}</p></div></header>
    ${inbox ? '' : '<div class="stats" id="stats"></div><input id="q" type="search" placeholder="ابحث بالاسم أو الهاتف">'}${owner && !inbox ? `<select id="by"><option value="">كل المدربين</option>${coaches.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}<option value="none">بدون مدرب</option></select>` : ''}<div id="list"><p class="muted center">جارٍ التحميل...</p></div>`);
  if (owner) subs.push(db.watch('coachRequests', list => {
    if (list.length && !$('#req')) $('#list')?.insertAdjacentHTML('beforebegin', `<a id="req" class="card warn" href="#settings">طلبات انضمام مدربين: ${+list.length} — اضغط للمراجعة</a>`);
  }, () => {}));
  const draw = () => {
    const list = $('#list'); if (!list) return;
    const unread = all.reduce((n, p) => n + myUnread(p), 0);
    let nav = $('nav a[href="#inbox"]'); nav.querySelector('i')?.remove(); if (unread) nav.insertAdjacentHTML('beforeend', `<i>${+unread}</i>`);
    if ($('#stats')) {
      const soon = all.filter(p => { const d = daysLeft(members[p.id]?.end); return d != null && d < 7; }).length;
      $('#stats').innerHTML = `<div class="card">${icon('users')}<b>${all.length}</b><small>مشترك</small></div><div class="card">${icon('chat')}<b>${+unread}</b><small>رسالة جديدة</small></div><div class="card hot">${icon('cal')}<b>${soon}</b><small>اشتراك ينتهي</small></div>`;
    }
    const rows = all.filter(p => p.name && (inbox ? p.lastMsgAt : (p.name + ' ' + p.phone).includes(q) && (!filter || (filter === 'none' ? !p.coachId : p.coachId === filter))))
      .sort((a, b) => inbox ? b.lastMsgAt - a.lastMsgAt : b.createdAt - a.createdAt);
    list.innerHTML = rows.map(p => {
      const d = daysLeft(members[p.id]?.end);
      return `<a class="item person" href="#${inbox ? 'chat' : 't'}/${esc(p.id)}">${avatar(p)}<span><b>${esc(p.name)}</b><small>${inbox ? esc(p.lastMsg) : `${esc(p.goal)} · ${esc(p.weight)} kg`}${owner ? ' · ' + esc(coachName(p.coachId)) : ''}</small></span>
      ${!inbox && d != null && d < 7 ? `<em class="tag warn">${d < 0 ? 'منتهي' : d + ' يوم'}</em>` : ''}${myUnread(p) ? `<i>${+myUnread(p)}</i>` : ''}${icon('back')}</a>`;
    }).join('') || `<p class="muted center">${inbox ? 'لا رسائل بعد' : 'لا يوجد مشتركون بعد. شارك رابط التطبيق معهم.'}</p>`;
  };
  $('#q') && ($('#q').oninput = e => { q = e.target.value.trim(); draw(); });
  $('#by') && ($('#by').onchange = e => { filter = e.target.value; draw(); });
  subs.push(db.watch('trainees', async list => {
    all = list; draw();
    await Promise.all(list.filter(p => !(p.id in members)).map(async p => members[p.id] = await db.get(`trainees/${p.id}/plan/membership`)));
    draw();
  }, () => toast('تعذر تحميل المشتركين، تحقق من قواعد Firestore'), owner ? null : ['coachId', user.uid]));
}

async function traineeDetail(ctx, id, tab) {
  const { db, root } = ctx;
  const base = 'trainees/' + id, token = ctx.token;
  const [p, plan, member, logs, workouts] = await Promise.all([db.get(base), db.get(base + '/plan/current'), db.get(base + '/plan/membership'), db.list(base + '/logs'), db.list(base + '/workouts')]);
  if (ctx.token !== token) return;
  if (!p) { location.hash = '#home'; return; }
  const owner = ctx.role === 'owner';
  const coaches = owner && tab === 'info' ? await loadCoaches(db) : [];
  if (ctx.token !== token) return;
  if (tab === 'train') setCustom(await db.list('exercises').catch(() => []));
  if (ctx.token !== token) return;
  const tabs = [['info', 'المعلومات'], ['train', 'التمارين'], ['food', 'التغذية'], ['prog', 'التطور']];
  let body = '';
  if (tab === 'train') {
    body = `<p class="muted">أيام التدريب مرتّبة: اليوم الأول ثم الثاني وهكذا، ويتنقل المتدرب بينها بالترتيب. كل سطر تمرين: الاسم | المجموعات | التكرارات | ملاحظة. للسوبر سيت ابدأ السطر بعلامة + ليُنفَّذ مع التمرين الذي قبله بدون راحة (أكثر من + = تراي سيت).</p><form id="wf"><datalist id="exlib">${allExercises().map(x => `<option value="${esc(x.name)}">`).join('')}</datalist><div id="days"></div>
      <button type="button" class="btn ghost big" id="addday">＋ إضافة يوم تدريب</button><button class="btn big">حفظ البرنامج وإرساله</button></form>`;
  } else if (tab === 'food') {
    const f = (k, t) => `<label>${t}<input name="${k}" inputmode="numeric" value="${esc(plan?.[k])}"></label>`;
    body = `<form id="nf" class="card"><div class="two">${f('calories', 'السعرات')}${f('protein', 'بروتين (غ)')}${f('carbs', 'كارب (غ)')}${f('fat', 'دهون (غ)')}</div>
      <label>الوجبات (كل سطر وجبة)<textarea name="meals" rows="8">${esc(plan?.meals)}</textarea></label><button class="btn big">حفظ النظام وإرساله</button></form>`;
  } else if (tab === 'prog') {
    body = progressView(logs, workouts);
  } else {
    const rows = [['الهاتف', p.phone], ['العمر', p.age], ['الجنس', p.gender], ['الطول', p.height], ['الوزن', p.weight], ['المستهدف', p.targetWeight], ['الهدف', p.goal], ['المستوى', p.level], ['أيام التمرين', p.days], ['إصابات / أمراض', p.injuries || 'لا يوجد']];
    body = `<section class="card">${rows.map(([k, v]) => `<div class="row line"><span class="muted">${k}</span><b>${esc(v ?? '—')}</b></div>`).join('')}</section>
      ${owner ? `<section class="card"><label>المدرب المسؤول<select id="assign"><option value="">بدون مدرب</option>${coaches.map(c => `<option value="${esc(c.id)}" ${c.id === p.coachId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label></section>` : ''}
      <form id="sf" class="card"><h3>الاشتراك في الجيم</h3><div class="two"><label>يبدأ<input type="date" name="start" value="${esc(member?.start || today())}"></label><label>ينتهي<input type="date" name="end" value="${esc(member?.end)}"></label></div>
      <label>المبلغ<input name="fee" value="${esc(member?.fee)}"></label><button class="btn big">حفظ الاشتراك</button></form>
      <button class="link danger" id="del">حذف المشترك وبياناته</button>`;
  }
  root.innerHTML = `<main><header class="top"><a class="iconbtn" href="#home" aria-label="رجوع">${icon('back')}</a>${avatar(p)}<b>${esc(p.name)}</b><a class="btn" href="#chat/${esc(id)}">${icon('chat')} دردشة${p.unreadCoach ? ` (${+p.unreadCoach})` : ''}</a></header>
    <div class="tabs">${tabs.map(([k, t]) => `<a href="#t/${esc(id)}/${k}" class="${k === tab ? 'on' : ''}">${t}</a>`).join('')}</div>${body}</main>`;

  const save = async (path, data) => { try { await db.set(path, data); savedToast('تم الحفظ ✅'); } catch { toast('تعذر الحفظ'); } };
  if ($('#wf')) {
    const collect = () => $$('.dayblk').map(el => ({ title: $('[name=t]', el).value.trim(), items: $('[name=i]', el).value.trim() }));
    const mount = (days, open = days.length - 1) => {
      $('#days').innerHTML = days.map((d, i) => `<details class="card dayblk" ${i === open ? 'open' : ''}><summary><b>${dayName(i)}</b> — ${esc(d.title || 'بدون عنوان')}</summary>
        <label>قالب جاهز<select data-tpl><option value="">اختر...</option>${Object.keys(TEMPLATES).map(k => `<option>${k}</option>`).join('')}</select></label>
        <label>إضافة تمرين من المكتبة<select data-lib><option value="">اختر تمرين...</option>${allExercises().map(x => `<option>${esc(x.name)}</option>`).join('')}</select></label>
        <label>عنوان اليوم<input name="t" value="${esc(d.title)}" placeholder="مثال: صدر + ترايسبس"></label>
        <details class="ssbox"><summary>＋ إضافة سوبر سيت</summary>
          <p class="muted">اختر تمرينين أو أكثر يُنفَّذون ورا بعض بدون راحة، ثم الراحة بعد الجولة.</p>
          <div data-ssrows>${[0, 1].map(() => ssRow()).join('')}</div>
          <button type="button" class="link" data-ssmore>＋ تمرين ثالث (تراي سيت)</button>
          <div class="two"><label>المجموعات<input data-sssets inputmode="numeric" value="3"></label><label>التكرارات<input data-ssreps value="12"></label></div>
          <button type="button" class="btn ghost big" data-ssadd>إضافة السوبر سيت للتمارين</button></details>
        <label>التمارين<textarea name="i" rows="6">${esc(d.items)}</textarea></label>
        ${days.length > 1 ? '<button type="button" class="link danger" data-rmday>حذف هذا اليوم</button>' : ''}</details>`).join('');
      $$('.dayblk').forEach((el, i) => {
        $('[data-tpl]', el).onchange = e => { if (!e.target.value) return; $('[name=t]', el).value = e.target.value; $('[name=i]', el).value = TEMPLATES[e.target.value] || ''; e.target.value = ''; };
        $('[data-lib]', el).onchange = e => { if (!e.target.value) return; const ta = $('[name=i]', el); ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + e.target.value + ' | 3 | 12'; e.target.value = ''; };
        const rowsBox = $('[data-ssrows]', el);
        $('[data-ssmore]', el).onclick = e => { if ($$('[data-ssname]', el).length >= 4) return toast('الحد الأقصى 4 تمارين في الجولة'); rowsBox.insertAdjacentHTML('beforeend', ssRow()); if ($$('[data-ssname]', el).length >= 4) e.target.hidden = true; };
        $('[data-ssadd]', el).onclick = () => {
          const names = $$('[data-ssname]', el).map(x => x.value.trim().replace(/[|\n]/g, ' ')).filter(Boolean);
          if (names.length < 2) return toast('اختر أو اكتب تمرينين على الأقل');
          const sets = num($('[data-sssets]', el).value) || 3, reps = $('[data-ssreps]', el).value.trim().replace(/[|\n]/g, ' ') || '12';
          const ta = $('[name=i]', el), add = names.map((n, k) => `${k ? '+ ' : ''}${n} | ${sets} | ${reps}`).join('\n');
          ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + add;
          $$('[data-ssname]', el).forEach(x => x.value = ''); toast('أُضيف السوبر سيت ✅');
        };
        $('[data-rmday]', el) && ($('[data-rmday]', el).onclick = () => { if (confirm(`حذف ${dayName(i)}؟`)) { const d = collect(); d.splice(i, 1); mount(d, Math.max(0, i - 1)); } });
      });
    };
    const init = planDays(plan); mount(init.length ? init : [{ title: '', items: '' }], init.length ? -1 : 0);
    $('#addday').onclick = () => { const d = collect(); if (d.length >= 12) return toast('الحد الأقصى 12 يوماً'); d.push({ title: '', items: '' }); mount(d); };
    $('#wf').onsubmit = e => {
      e.preventDefault();
      const d = collect().filter(x => x.title || x.items);
      const old = Object.keys(plan?.workout || {}).length;
      // الأيام الزائدة عن الجديدة تُفرَّغ لأن الحفظ يدمج الحقول
      save(base + '/plan/current', { workout: Object.fromEntries(Array.from({ length: Math.max(old, d.length, 1) }, (_, i) => [i, d[i] || { title: '', items: '' }])) });
    };
  }
  $('#nf') && ($('#nf').onsubmit = e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
    for (const k of ['calories', 'protein', 'carbs', 'fat']) d[k] = num(d[k]);
    save(base + '/plan/current', d);
  });
  $('#assign') && ($('#assign').onchange = e => save(base, { coachId: e.target.value }));
  $('#sf') && ($('#sf').onsubmit = e => { e.preventDefault(); save(base + '/plan/membership', Object.fromEntries(new FormData(e.target))); });
  $('#del') && ($('#del').onclick = async () => {
    if (!confirm(`حذف ${p.name} وكل بياناته نهائياً؟`)) return;
    try {
      for (const c of ['logs', 'workouts', 'messages', 'plan']) for (const x of await db.list(`${base}/${c}`)) await db.del(`${base}/${c}/${x.id}`);
      await db.del(base); location.hash = '#home';
    } catch { toast('تعذر الحذف'); }
  });
}

async function exercisesPage(ctx) {
  const { db, root } = ctx, token = ctx.token;
  const list = (await db.list('exercises').catch(() => [])).filter(c => c.name);
  if (ctx.token !== token) return;
  setCustom(list);
  let editing = null;
  const draw = () => {
    root.innerHTML = shell('settings', `<header class="top"><a class="iconbtn" href="#settings" aria-label="رجوع">${icon('back')}</a><b>مكتبة التمارين</b></header>
    <p class="muted">التمارين الجاهزة (${allExercises().filter(x => !x.custom).length}) تظهر تلقائياً للمتدرب بزر «؟» بجانب اسم التمرين عند تطابق الاسم. أضف هنا تمارينك الخاصة أو عدّل شرح تمرين جاهز بكتابة اسمه نفسه.</p>
    <form id="xf" class="card"><h3>${editing ? 'تعديل تمرين' : 'إضافة تمرين'}</h3>
      <label>اسم التمرين<input name="name" required maxlength="60" value="${esc(editing?.name)}"></label>
      <label>العضلات المستهدفة<input name="muscle" maxlength="80" value="${esc(editing?.muscle)}"></label>
      <label>طريقة الأداء (كل سطر خطوة)<textarea name="how" rows="5" maxlength="1500">${esc(editing?.how)}</textarea></label>
      <label>نصائح (كل سطر نصيحة)<textarea name="tips" rows="3" maxlength="800">${esc(editing?.tips)}</textarea></label>
      <label>رابط فيديو (اختياري، يبدأ بـ https)<input name="video" type="url" dir="ltr" maxlength="300" value="${esc(editing?.video)}"></label>
      <label>صورة التمرين (اختياري)<input type="file" accept="image/*" id="xp"></label>
      <button class="btn big">${editing ? 'حفظ التعديل' : 'إضافة'}</button>${editing ? '<button type="button" class="link" id="xc">إلغاء التعديل</button>' : ''}</form>
    <h3>تمارينك الخاصة (${list.length})</h3>
    ${list.map(c => `<section class="card"><div class="row"><b>${esc(c.name)}</b><span><button class="link" data-v="${esc(c.id)}">عرض</button><button class="link" data-e="${esc(c.id)}">تعديل</button><button class="link danger" data-d="${esc(c.id)}">حذف</button></span></div></section>`).join('') || '<p class="muted">لا توجد تمارين خاصة بعد.</p>'}
    <h3>التمارين الجاهزة</h3>${allExercises().filter(x => !x.custom).map(x => `<button class="item" style="width:100%;font:inherit;color:inherit;text-align:start" data-b="${esc(x.id)}"><span><b>${esc(x.name)}</b><small>${esc(x.muscle)}</small></span>${icon('back')}</button>`).join('')}`);
    $('#xc') && ($('#xc').onclick = () => { editing = null; draw(); });
    $$('[data-b]').forEach(b => b.onclick = () => showExercise(allExercises().find(x => x.id === b.dataset.b)));
    $$('[data-v]').forEach(b => b.onclick = () => showExercise({ ...list.find(x => x.id === b.dataset.v), custom: true }));
    $$('[data-e]').forEach(b => b.onclick = () => { editing = list.find(x => x.id === b.dataset.e); draw(); scrollTo(0, 0); });
    $$('[data-d]').forEach(b => b.onclick = async () => {
      const c = list.find(x => x.id === b.dataset.d); if (!confirm(`حذف «${c.name}»؟`)) return;
      try { await db.del('exercises/' + c.id); list.splice(list.indexOf(c), 1); setCustom(list); toast('تم الحذف'); draw(); } catch { toast('تعذر الحذف'); }
    });
    $('#xf').onsubmit = async e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target)); d.name = d.name.trim(); if (!d.name) return;
      if (d.video && !/^https:\/\//i.test(d.video)) return toast('رابط الفيديو يجب أن يبدأ بـ https');
      const btn = $('#xf .btn'); btn.disabled = true;
      try {
        const file = $('#xp').files[0];
        if (file) d.photo = await shrink(file, 640, .7); else if (editing?.photo) d.photo = editing.photo;
        if (editing) { await db.set('exercises/' + editing.id, d); Object.assign(editing, d); }
        else { await db.add('exercises', d); list.push(...(await db.list('exercises')).filter(x => !list.some(y => y.id === x.id) && x.name)); }
        setCustom(list); editing = null; toast('تم الحفظ ✅'); draw();
      } catch (err) { console.error(err); toast('تعذر الحفظ، تأكد من نشر قواعد Firestore الجديدة'); btn.disabled = false; }
    };
  };
  draw();
}
