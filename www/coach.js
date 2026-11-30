import { $, $$, esc, icon, today, DAYS, num, toast, brand, avatar } from './ui.js';
import { progressView, chatView } from './shared.js';
import { COACH_NAME } from './config.js';

const loadCoaches = async db => (await db.list('coaches')).filter(c => c.name);
const NAV = [['home', 'users', 'المشتركين'], ['inbox', 'chat', 'الرسائل'], ['settings', 'user', 'حسابي']];
const shell = (page, body, unread) => `<main>${body}</main><nav>${NAV.map(([k, i, t]) => `<a href="#${k}" class="${k === page ? 'on' : ''}">${icon(i)}<span>${t}</span>${k === 'inbox' && unread ? `<i>${unread}</i>` : ''}</a>`).join('')}</nav>`;
const daysLeft = end => end ? Math.round((new Date(end) - new Date(today())) / 864e5) : null;

const TEMPLATES = {
  'صدر + ترايسبس': 'بنش برس مستوي | 4 | 10\nبنش مائل بالدمبل | 3 | 12\nتفتيح كيبل | 3 | 15\nترايسبس حبل | 4 | 12\nديبس | 3 | 10',
  'ظهر + بايسبس': 'سحب أمامي | 4 | 10\nتجديف بالبار | 4 | 10\nسحب أرضي | 3 | 12\nبايسبس بالبار | 3 | 12\nهامر كيرل | 3 | 12',
  'أرجل': 'سكوات | 4 | 10\nمكبس أرجل | 4 | 12\nرفرفة أمامية | 3 | 15\nرفرفة خلفية | 3 | 12\nسمانة واقف | 4 | 15',
  'أكتاف + بطن': 'ضغط أكتاف دمبل | 4 | 10\nرفرفة جانبية | 4 | 15\nرفرفة خلفية للكتف | 3 | 15\nكرنش | 3 | 20\nبلانك | 3 | 45 ثانية',
  'كارديو': 'مشي مائل | 1 | 20 دقيقة\nدراجة | 1 | 15 دقيقة',
};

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
  if (page === 'settings') {
    const [me, coaches, requests] = await Promise.all([db.get('coaches/' + user.uid), loadCoaches(db), owner ? db.list('coachRequests').catch(() => []) : []]);
    if (ctx.token !== token) return;
    root.innerHTML = shell('settings', `${brand(true)}<form id="cf" class="card"><h3>ملفي كمدرب</h3>
        <label>اسمي الظاهر للمتدربين<input name="name" required maxlength="60" value="${esc(me?.name)}"></label>
        <label>التخصص (اختياري)<input name="bio" maxlength="80" value="${esc(me?.bio)}"></label><button class="btn big">حفظ</button></form>
      ${owner ? `<h3>طلبات انضمام المدربين</h3>${requests.map(r => `<section class="card"><b>${esc(r.name)}</b><p class="muted" dir="ltr">${esc(r.email)}</p><div class="two"><button class="btn" data-ok="${esc(r.id)}">موافقة</button><button class="btn ghost" data-no="${esc(r.id)}">رفض</button></div></section>`).join('') || '<p class="muted">لا توجد طلبات. لإضافة مدرب: ينشئ حساباً جديداً، ثم يرسل الطلب من «أنا مدرب» أسفل النموذج.</p>'}
      <section class="card"><h3>المدربون (${coaches.length})</h3>${coaches.map(c => `<div class="row line"><span><b>${esc(c.name)}</b> <small>${esc(c.bio)}</small></span>${c.id === user.uid ? '<span class="tag">أنت</span>' : `<button class="btn ghost" data-rm="${esc(c.id)}">إزالة</button>`}</div>`).join('')}</section>` : ''}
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
  const tabs = [['info', 'المعلومات'], ['train', 'التمارين'], ['food', 'التغذية'], ['prog', 'التطور']];
  let body = '';
  if (tab === 'train') {
    body = `<p class="muted">كل سطر تمرين: الاسم | المجموعات | التكرارات | ملاحظة</p><form id="wf">${[6, 0, 1, 2, 3, 4, 5].map(i => {
      const d = plan?.workout?.[i] || {};
      return `<details class="card" ${i === new Date().getDay() ? 'open' : ''}><summary><b>${DAYS[i]}</b> — ${esc(d.title || 'راحة')}</summary>
        <label>قالب جاهز<select data-tpl="${i}"><option value="">اختر...</option>${Object.keys(TEMPLATES).map(k => `<option>${k}</option>`).join('')}<option value="rest">يوم راحة</option></select></label>
        <label>عنوان اليوم<input name="t${i}" value="${esc(d.title)}"></label><label>التمارين<textarea name="i${i}" rows="6">${esc(d.items)}</textarea></label></details>`;
    }).join('')}<button class="btn big">حفظ البرنامج وإرساله</button></form>`;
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

  const save = async (path, data) => { try { await db.set(path, data); toast('تم الحفظ ✅'); } catch { toast('تعذر الحفظ'); } };
  $$('[data-tpl]').forEach(s => s.onchange = () => {
    const i = s.dataset.tpl, rest = s.value === 'rest';
    $(`[name=t${i}]`).value = rest ? '' : s.value; $(`[name=i${i}]`).value = rest ? '' : TEMPLATES[s.value] || '';
  });
  $('#wf') && ($('#wf').onsubmit = e => {
    e.preventDefault(); const d = new FormData(e.target);
    save(base + '/plan/current', { workout: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(i => [i, { title: d.get('t' + i).trim(), items: d.get('i' + i).trim() }])) });
  });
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
