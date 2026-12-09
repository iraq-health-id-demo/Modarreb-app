import { $, $$, esc, icon, num, today, MONTHS, parseItems, groupItems, SS_LABEL, SS_LETTERS, toast, brand, lineChart, shrink, avatar, dayName, planDays, nextDay, minutes, TILE_ART } from './ui.js';
import { progressView, chatView, byDate, FIELDS } from './shared.js';
import { COACH_NAME } from './config.js';
import { savedToast } from './sync.js';
import { findExercise, showExercise, setCustom } from './exercises.js';

const infoBtn = name => findExercise(name) ? `<button type="button" class="info" data-exname="${esc(name)}" aria-label="شرح التمرين">?</button>` : '';

const NAV = [['home', 'home', 'الرئيسية'], ['workouts', 'dumbbell', 'التمارين'], ['food', 'food', 'التغذية'], ['progress', 'chart', 'التقدم'], ['account', 'user', 'حسابي']];

const shell = (page, body, unread) => `<main>${body}</main>
  <a href="#chat" class="fab">${icon('chat')}<span>دردشة مباشرة</span>${unread ? `<i>${+unread}</i>` : ''}</a>
  <nav>${NAV.map(([k, i, t]) => `<a href="#${k}" class="${k === page ? 'on' : ''}">${icon(i)}<span>${t}</span></a>`).join('')}</nav>`;

export async function profileForm(ctx, p = {}) {
  const { db, user, root } = ctx;
  const token = ctx.token;
  const [all, request] = await Promise.all([db.list('coaches'), p.name ? null : db.get('coachRequests/' + user.uid).catch(() => null)]);
  const coaches = all.filter(c => c.name);
  if (ctx.token !== token) return;
  const mineCoach = coaches.find(c => c.id === p.coachId);
  const picker = !coaches.length && !p.coachId ? ''
    : p.coachId
    ? `<label>مدربك<input value="${esc(mineCoach?.name || COACH_NAME)}" disabled></label><small>لتغيير المدرب راجع إدارة الجيم.</small>`
    : `<label>اختر مدربك<select name="coachId" required>${coaches.length === 1 ? '' : '<option value="">اختر المدرب...</option>'}${coaches.map(c => `<option value="${esc(c.id)}">${esc(c.name)}${c.bio ? ' — ' + esc(c.bio) : ''}</option>`).join('')}</select></label>`;
  const f = (k, label, extra = '') => `<label>${label}<input name="${k}" value="${esc(p[k] ?? '')}" ${extra}></label>`;
  const s = (k, label, opts) => `<label>${label}<select name="${k}">${opts.map(o => `<option ${p[k] == o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
  root.innerHTML = `<main class="narrow">${brand(true)}<h2>${p.name ? 'ملفي الشخصي' : 'أرسل معلوماتك إلى المدرب'}</h2>
  <p class="muted">تصل معلوماتك مباشرة إلى المدرب الذي تختاره، وتطّلع عليها إدارة الجيم.</p>
  <form id="pf" class="card">
    ${picker}
    ${f('name', 'الاسم الكامل', 'required maxlength="60"')}
    ${f('phone', 'رقم الهاتف', 'required type="tel" maxlength="20"')}
    <div class="two">${f('age', 'العمر', 'required inputmode="numeric"')}${s('gender', 'الجنس', ['ذكر', 'أنثى'])}</div>
    <div class="two">${f('height', 'الطول (cm)', 'required inputmode="decimal"')}${f('weight', 'الوزن (kg)', 'required inputmode="decimal"')}</div>
    <div class="two">${f('targetWeight', 'الوزن المستهدف', 'inputmode="decimal"')}${s('days', 'أيام التمرين أسبوعياً', [3, 4, 5, 6])}</div>
    ${s('goal', 'الهدف', ['خسارة الدهون', 'بناء العضلات', 'زيادة الوزن', 'لياقة عامة'])}
    ${s('level', 'المستوى', ['مبتدئ', 'متوسط', 'متقدم'])}
    <label>إصابات أو أمراض (اختياري)<textarea name="injuries" maxlength="500">${esc(p.injuries)}</textarea></label>
    <label>صورة شخصية (اختياري)<input type="file" accept="image/*" id="photo"></label>
    <label class="check"><input type="checkbox" required ${p.name ? 'checked' : ''}> أوافق على مشاركة هذه المعلومات مع المدرب وإدارة الجيم</label>
    <button class="btn big">${p.name ? 'حفظ التعديلات' : 'إرسال إلى المدرب'}</button>
  </form>
  ${p.name ? '<a class="link center" href="#account">رجوع</a>' : `<button class="link" id="out">تسجيل الخروج</button><details class="card" ${request ? 'open' : ''}><summary>أنا مدرب</summary>
    ${request ? '<p class="tag">طلبك بانتظار موافقة المدرب الرئيسي. بعد الموافقة أغلق التطبيق وافتحه.</p>' : ''}
    <form id="cr"><label>اسمك كمدرب<input name="name" required maxlength="60" value="${esc(request?.name)}"></label><button class="btn big">${request ? 'تحديث الطلب' : 'طلب الانضمام كمدرب'}</button></form>
    <p class="muted">معرّف الحساب (UID):</p><code>${esc(user.uid)}</code></details>`}</main>`;
  $('#out') && ($('#out').onclick = () => db.signOut());
  $('#cr') && ($('#cr').onsubmit = async e => {
    e.preventDefault();
    const name = new FormData(e.target).get('name').trim(); if (!name) return;
    try { await db.set('coachRequests/' + user.uid, { name, email: user.email, at: Date.now() }); toast('أُرسل طلبك ✅'); ctx.rerender(); }
    catch (err) { console.error(err); toast('تعذر إرسال الطلب'); }
  });
  $('#pf').onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    for (const k of ['age', 'height', 'weight', 'targetWeight', 'days']) d[k] = num(d[k]);
    if (!d.age || !d.height || !d.weight) return toast('أدخل العمر والطول والوزن بأرقام صحيحة');
    const btn = $('.btn.big'); btn.disabled = true;
    try {
      const file = $('#photo').files[0]; if (file) d.avatar = await shrink(file, 240);
      const first = !p.name;
      if (first) Object.assign(d, { createdAt: Date.now(), startWeight: d.weight, unreadCoach: 0, unreadTrainee: 0 });
      await db.set('trainees/' + user.uid, d);
      if (first || d.weight !== p.weight) await db.set(`trainees/${user.uid}/logs/${today()}`, { date: today(), weight: d.weight });
      savedToast(first ? 'وصلت معلوماتك إلى المدرب ✅' : 'تم الحفظ');
      if (first) { location.hash = '#home'; ctx.rerender(); } else location.hash = '#account';
    } catch (err) { console.error(err); toast('تعذر الإرسال، حاول مرة أخرى'); btn.disabled = false; }
  };
}

const CHALLENGES = [
  { id: 'water', t: 'اشرب 3 لتر ماء يومياً', d: 30, e: '💧' },
  { id: 'steps', t: '10,000 خطوة يومياً', d: 14, e: '👟' },
  { id: 'plank', t: 'بلانك دقيقة كل يوم', d: 14, e: '🔥' },
  { id: 'sleep', t: 'نوم 7 ساعات فأكثر', d: 14, e: '😴' },
  { id: 'sugar', t: 'بدون سكر مضاف', d: 21, e: '🍬' },
  { id: 'streak', t: 'تمرّن 7 أيام متتالية', d: 7, e: '🏆' },
];

export async function traineePage(ctx, page, id) {
  const { db, user, root } = ctx;
  const base = 'trainees/' + user.uid;
  const token = ctx.token;
  const p = await db.get(base);
  if (ctx.token !== token) return;
  if (!p?.name) return profileForm(ctx);
  if (page === 'chat') {
    const c = p.coachId ? await db.get('coaches/' + p.coachId) : null;
    if (ctx.token !== token) return;
    return chatView(ctx, user.uid, 'trainee', 'المدرب ' + (c?.name || COACH_NAME), '#home');
  }
  if (page === 'profile') return profileForm(ctx, p);
  const [plan, member, logs, workouts, chal] = await Promise.all([db.get(base + '/plan/current'), db.get(base + '/plan/membership'), db.list(base + '/logs'), db.list(base + '/workouts'), page === 'challenges' ? db.list(base + '/challenges').catch(() => []) : []]);
  if (page === 'workouts') setCustom(await db.list('exercises').catch(() => []));
  if (ctx.token !== token) return;
  const days = planDays(plan), nxt = nextDay(workouts, days.length);
  const sel = page === 'workouts' && /^\d+$/.test(id || '') && +id < days.length ? +id : nxt;
  const day = days[sel];
  const items = parseItems(day?.items);
  const log = workouts.find(w => w.id === today() && w.day === sel);
  const sorted = byDate(logs);
  const weight = sorted.filter(l => l.weight != null).at(-1)?.weight ?? p.weight;
  const doneDays = workouts.filter(w => w.completed).length;
  const goalPct = (() => { const s = p.startWeight, t = p.targetWeight; if (!t || s === t) return null; return Math.max(0, Math.min(100, Math.round((s - weight) / (s - t) * 100))); })();
  const left = member?.end ? Math.round((new Date(member.end) - new Date(today())) / 864e5) : null;
  const ring = n => `<div class="ring" style="--p:${n ?? 0}"><span>${n == null ? '—' : n + '%'}</span></div>`;
  let body = '';

  if (page === 'workouts') {
    const doneN = log?.done?.length || 0;
    body = `<h2>برنامجي التدريبي</h2>${days.length ? `<div class="chips">${days.map((d, i) => `<a class="chip ${i === sel ? 'on' : ''}" href="#workouts/${i}">${dayName(i)}${i === nxt ? ' ●' : ''}</a>`).join('')}</div>
    <section class="card hl"><div class="row"><b>${dayName(sel)}</b><span class="tag">${esc(day.title || 'تمارين')}</span></div>
    <div class="bar"><i style="width:${items.length ? Math.round(doneN / items.length * 100) : 0}%"></i></div>
    ${groupItems(items).map(g => {
      const row = ({ x, i }, k) => `<div class="exrow"><label class="ex"><input type="checkbox" data-i="${i}" ${log?.done?.includes(i) ? 'checked' : ''}><span><b>${g.group != null ? `<em class="ssl">${SS_LETTERS[k] || k + 1}</em>` : ''}${esc(x.name)}</b><small>${x.sets ? esc(x.sets) + ' مجموعات' : ''} ${x.reps ? '× ' + esc(x.reps) : ''} ${esc(x.note)}</small></span></label>${infoBtn(x.name)}</div>`;
      return g.group == null ? g.rows.map(row).join('') : `<div class="superset"><div class="sshd"><span class="tag">⚡ ${SS_LABEL(g.rows.length)}</span><small>نفّذ التمارين ورا بعض بدون راحة ثم ارتح بعد الجولة</small></div>${g.rows.map(row).join('')}</div>`;
    }).join('')}</section>
    <p class="muted center">● هو اليوم التالي في دورك. عند إكمال يوم يُفتح لك اليوم الذي بعده.</p>` : '<p class="muted">لم يرسل المدرب برنامجك بعد. راسله من زر الدردشة.</p>'}`;
  } else if (page === 'challenges') {
    const mine = Object.fromEntries(chal.map(c => [c.id, c]));
    body = `<h2>التحديات</h2><p class="muted">اختر تحدياً وسجّل إنجازك كل يوم.</p>${CHALLENGES.map(c => {
      const m = mine[c.id], n = m?.days?.length || 0, doneToday = m?.days?.includes(today());
      return `<section class="card chal"><div class="row"><b>${c.e} ${esc(c.t)}</b><span class="tag">${c.d} يوم</span></div>
        ${m ? `<div class="bar"><i style="width:${Math.min(100, Math.round(n / c.d * 100))}%"></i></div><small>${n >= c.d ? '🏆 أكملت التحدي!' : `أنجزت ${n} من ${c.d}`}</small>
        ${n >= c.d ? `<button class="btn ghost big" data-cx="${c.id}" data-act="reset">ابدأ من جديد</button>` : `<button class="btn big" data-cx="${c.id}" data-act="check" ${doneToday ? 'disabled' : ''}>${doneToday ? 'أنجزت اليوم ✓' : 'أنجزت اليوم'}</button>`}`
        : `<button class="btn big" data-cx="${c.id}" data-act="start">ابدأ التحدي</button>`}</section>`;
    }).join('')}`;
  } else if (page === 'food') {
    body = `<h2>نظام التغذية</h2>${plan?.calories || plan?.meals ? `<section class="card"><div class="metrics">
      ${[['السعرات', plan.calories], ['بروتين (غ)', plan.protein], ['كارب (غ)', plan.carbs], ['دهون (غ)', plan.fat]].map(([t, v]) => `<div><small>${t}</small><b>${esc(v ?? '—')}</b></div>`).join('')}</div></section>
      ${String(plan.meals || '').split('\n').filter(Boolean).map(m => `<section class="card">${icon('food')} ${esc(m)}</section>`).join('')}` : '<p class="muted">لم يرسل المدرب نظامك الغذائي بعد. راسله من زر الدردشة.</p>'}`;
  } else if (page === 'progress') {
    body = `<h2>تقدمي</h2><details class="card"><summary><b>＋ إضافة قياس جديد</b></summary><form id="mf">
      <label>التاريخ<input type="date" name="date" value="${today()}" max="${today()}" required></label>
      <div class="two">${Object.entries(FIELDS).map(([k, t]) => `<label>${t}<input name="${k}" inputmode="decimal"></label>`).join('')}</div>
      <label>صورة التطور (اختياري)<input type="file" accept="image/*" id="shot"></label><button class="btn big">حفظ وإرسال للمدرب</button></form></details>
      ${progressView(logs, workouts)}`;
  } else if (page === 'account') {
    body = `${brand(true)}<section class="card who">${avatar(p)}<div><b>${esc(p.name)}</b><small>${esc(p.goal)} · ${esc(p.level)}</small></div></section>
      ${member?.end ? `<section class="card ${left < 7 ? 'warn' : ''}"><b>اشتراكي في الجيم</b><p>ينتهي: ${esc(member.end)} — ${left < 0 ? 'منتهي' : 'باقي ' + left + ' يوم'}</p></section>` : ''}
      ${[['#profile', 'user', 'ملفي الشخصي'], ['#workouts', 'dumbbell', 'خطط التمارين'], ['#challenges', 'trophy', 'التحديات'], ['#food', 'food', 'نظام التغذية'], ['#progress', 'chart', 'تقارير الأداء'], ['#chat', 'chat', 'المساعدة والدعم (دردشة)'], ['#install', 'phone', 'تثبيت التطبيق']].map(([h, i, t]) => `<a class="item" href="${h}">${icon(i)}<span>${t}</span>${icon('back')}</a>`).join('')}
      <button class="btn big" id="out">${icon('out')} تسجيل الخروج</button>
      <p class="muted center">MODARREBI · ${esc(COACH_NAME)}</p>`;
  } else {
    page = 'home';
    const first = esc(p.name.split(' ')[0]);
    const tile = (href, art, t, sub, cls = '') => `<a class="tile ${cls}" href="${href}"><div class="art">${TILE_ART[art]}</div><div class="tx"><b>${t}</b><small>${sub}</small><span class="go">${icon('back')}</span></div></a>`;
    body = `<header class="topbar"><div class="logo"><img src="img/icon-192.png" alt=""><div><b>مدربي</b><small>MODARREBI</small></div></div><a class="me" href="#account" aria-label="حسابي">${avatar(p)}</a></header>
    ${left != null && left < 7 ? `<a class="card warn" href="#account">${left < 0 ? 'انتهى اشتراكك، راجع المدرب' : `اشتراكك ينتهي خلال ${left} يوم`}</a>` : ''}
    <section class="hero2"><img src="img/hero2.jpg" alt=""><div class="txt"><small>أهلاً ${first}</small><h1>أقوى نسخة<br><em>من نفسك</em></h1><p>مع مدربي .. نحو هدفك بثقة</p>
      <a class="cta" href="${days.length ? '#workouts/' + nxt : '#workouts'}"><span>ابدأ التمرين الآن</span>${icon('play')}</a></div></section>
    <div class="tiles">${tile('#workouts', 'dumbbell', 'التمارين', 'خطط وتمارين متنوعة')}${tile('#food', 'food', 'التغذية', 'خطط غذائية متكاملة', 'green')}
    ${tile('#progress', 'chart', 'متابعة التقدم', 'راقب تطورك بسهولة')}${tile('#challenges', 'trophy', 'التحديات', 'اختر تحديك اليوم', 'gold')}</div>
    <section class="todaycard"><div class="art">${TILE_ART.clip}</div><div class="in"><div class="hd"><span>تمرين اليوم</span>${icon('cal')}</div>
      <h3>${days.length ? `${dayName(nxt)}: ${esc(day.title || 'تمارين')}` : 'بانتظار برنامج المدرب'}</h3>
      <div class="meta"><span>${icon('dumbbell')}${items.length} تمارين</span><span>${icon('clock')}${items.length ? minutes(items) : 0} دقيقة</span><a class="btn" href="#workouts/${nxt}">عرض التفاصيل</a></div></div></section>
    <p class="muted center">${doneDays} يوم تدريب منذ انضمامك · وزنك الحالي ${esc(weight)} كغ</p>`;
  }
  root.innerHTML = shell(page, body, p.unreadTrainee);

  $('#out') && ($('#out').onclick = () => db.signOut());
  $$('[data-exname]').forEach(b => b.onclick = () => { const e = findExercise(b.dataset.exname); if (e) showExercise(e); });
  $$('.ex input').forEach(c => c.onchange = () => {
    const done = $$('.ex input').filter(x => x.checked).map(x => +x.dataset.i);
    db.set(`${base}/workouts/${today()}`, { done, completed: done.length === items.length, day: sel }).catch(() => toast('تعذر الحفظ'));
    const bar = $('.bar i'); if (bar) bar.style.width = Math.round(done.length / items.length * 100) + '%';
    if (done.length === items.length) toast('أحسنت! أكملت تمرين اليوم 🔥');
  });
  $$('[data-cx]').forEach(b => b.onclick = async () => {
    const c = CHALLENGES.find(x => x.id === b.dataset.cx), m = chal.find(x => x.id === c.id), act = b.dataset.act;
    const daysDone = act === 'reset' || act === 'start' ? [] : [...(m?.days || []), today()];
    try { await db.set(`${base}/challenges/${c.id}`, { days: daysDone, startedAt: act === 'check' ? m?.startedAt || Date.now() : Date.now() }); if (daysDone.length >= c.d) toast('🏆 مبروك! أكملت التحدي'); ctx.rerender(); }
    catch { toast('تعذر الحفظ'); }
  });
  $('#mf') && ($('#mf').onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    for (const k in FIELDS) { const n = num(d[k]); if (n == null) delete d[k]; else d[k] = n; }
    const file = $('#shot').files[0];
    if (Object.keys(d).length === 1 && !file) return toast('أدخل قياساً واحداً على الأقل');
    try {
      if (file) d.photo = await shrink(file, 640);
      await db.set(`${base}/logs/${d.date}`, d);
      const latest = !sorted.length || d.date >= sorted.at(-1).date;
      if (d.weight && latest) await db.set(base, { weight: d.weight });
      savedToast('تم الحفظ ✅'); ctx.rerender();
    } catch { toast('تعذر الحفظ'); }
  });
}
