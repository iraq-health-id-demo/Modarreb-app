import { $, $$, esc, icon, num, today, DAYS, MONTHS, parseItems, toast, brand, lineChart, shrink, avatar } from './ui.js';
import { progressView, chatView, byDate, FIELDS } from './shared.js';
import { COACH_NAME } from './config.js';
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
      toast(first ? 'وصلت معلوماتك إلى المدرب ✅' : 'تم الحفظ');
      if (first) { location.hash = '#home'; ctx.rerender(); } else location.hash = '#account';
    } catch (err) { console.error(err); toast('تعذر الإرسال، تأكد من الإنترنت'); btn.disabled = false; }
  };
}

export async function traineePage(ctx, page) {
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
  const [plan, member, logs, workouts] = await Promise.all([db.get(base + '/plan/current'), db.get(base + '/plan/membership'), db.list(base + '/logs'), db.list(base + '/workouts')]);
  if (page === 'workouts') setCustom(await db.list('exercises').catch(() => []));
  if (ctx.token !== token) return;
  const dow = new Date().getDay();
  const day = plan?.workout?.[dow];
  const items = parseItems(day?.items);
  const log = workouts.find(w => w.id === today());
  const sorted = byDate(logs);
  const weight = sorted.filter(l => l.weight != null).at(-1)?.weight ?? p.weight;
  const doneDays = workouts.filter(w => w.completed).length;
  const goalPct = (() => { const s = p.startWeight, t = p.targetWeight; if (!t || s === t) return null; return Math.max(0, Math.min(100, Math.round((s - weight) / (s - t) * 100))); })();
  const left = member?.end ? Math.round((new Date(member.end) - new Date(today())) / 864e5) : null;
  const ring = n => `<div class="ring" style="--p:${n ?? 0}"><span>${n == null ? '—' : n + '%'}</span></div>`;
  let body = '';

  if (page === 'workouts') {
    body = `<h2>برنامجي التدريبي</h2>
    <section class="card hl"><div class="row"><b>اليوم: ${DAYS[dow]}</b><span class="tag">${esc(day?.title || 'راحة')}</span></div>
    ${items.map((x, i) => `<div class="exrow"><label class="ex"><input type="checkbox" data-i="${i}" ${log?.done?.includes(i) ? 'checked' : ''}><span><b>${esc(x.name)}</b><small>${x.sets ? esc(x.sets) + ' مجموعات' : ''} ${x.reps ? '× ' + esc(x.reps) : ''} ${esc(x.note)}</small></span></label>${infoBtn(x.name)}</div>`).join('') || '<p class="muted">لا يوجد تمرين اليوم. استرح واستعد 💪</p>'}</section>
    <h3>جدول الأسبوع</h3>${[6, 0, 1, 2, 3, 4, 5].map(i => { const d = plan?.workout?.[i]; return `<details class="card"><summary><b>${DAYS[i]}</b> — ${esc(d?.title || 'راحة')}</summary><ul>${parseItems(d?.items).map(x => `<li>${esc(x.name)} <small dir="ltr">${esc(x.sets)}${x.reps ? ' × ' + esc(x.reps) : ''}</small> ${infoBtn(x.name)}</li>`).join('')}</ul></details>`; }).join('')}`;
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
      ${[['#profile', 'user', 'ملفي الشخصي'], ['#workouts', 'dumbbell', 'خطط التمارين'], ['#food', 'food', 'نظام التغذية'], ['#progress', 'chart', 'تقارير الأداء'], ['#chat', 'chat', 'المساعدة والدعم (دردشة)'], ['#install', 'phone', 'تثبيت التطبيق']].map(([h, i, t]) => `<a class="item" href="${h}">${icon(i)}<span>${t}</span>${icon('back')}</a>`).join('')}
      <button class="btn big" id="out">${icon('out')} تسجيل الخروج</button>
      <p class="muted center">MODARREBI · ${esc(COACH_NAME)}</p>`;
  } else {
    page = 'home';
    const pts = sorted.filter(l => l.weight != null).map(l => ({ v: l.weight, label: MONTHS[+l.date.slice(5, 7) - 1] }));
    body = `<header class="hello">${avatar(p)}<div><h2>أهلاً بك، ${esc(p.name.split(' ')[0])}</h2><p>كن أقوى كل يوم 💪</p></div></header>
    ${left != null && left < 7 ? `<a class="card warn" href="#account">${left < 0 ? 'انتهى اشتراكك، راجع المدرب' : `اشتراكك ينتهي خلال ${left} يوم`}</a>` : ''}
    <div class="stats"><div class="card">${icon('cal')}<b>${doneDays}</b><small>يوم تدريب</small></div><div class="card">${icon('dumbbell')}<b dir="ltr">${esc(weight)} kg</b><small>الوزن الحالي</small></div><div class="card hot">${icon('fire')}<b>${esc(plan?.calories ?? '—')}</b><small>سعرة يومية</small></div></div>
    <section class="today"><img src="img/workout.jpg" alt=""><div><small>تمرين اليوم</small><h3>${esc(day?.title || (plan ? 'يوم راحة' : 'بانتظار خطة المدرب'))}</h3><a class="btn" href="#workouts">${log?.completed ? 'أُنجز ✅' : 'ابدأ التمرين'}</a></div></section>
    <section class="card"><h3>${icon('chart')} تقدمك الرياضي</h3>${lineChart(pts)}</section>
    <div class="two"><a class="card mini" href="#progress"><h3>${icon('target')} هدفك</h3><div class="row"><div><b dir="ltr">${esc(p.targetWeight ?? '—')} kg</b><small>الآن ${esc(weight)}</small></div>${ring(goalPct)}</div></a>
    <a class="card mini" href="#food"><h3>${icon('food')} التغذية</h3><b>${esc(plan?.calories ?? '—')}</b><small>سعرة حرارية</small></a></div>`;
  }
  root.innerHTML = shell(page, body, p.unreadTrainee);

  $('#out') && ($('#out').onclick = () => db.signOut());
  $$('[data-exname]').forEach(b => b.onclick = () => { const e = findExercise(b.dataset.exname); if (e) showExercise(e); });
  $$('.ex input').forEach(c => c.onchange = () => {
    const done = $$('.ex input').filter(x => x.checked).map(x => +x.dataset.i);
    db.set(`${base}/workouts/${today()}`, { done, completed: done.length === items.length }).catch(() => toast('تعذر الحفظ'));
    if (done.length === items.length) toast('أحسنت! أكملت تمرين اليوم 🔥');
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
      toast('تم الحفظ ✅'); ctx.rerender();
    } catch { toast('تعذر الحفظ'); }
  });
}
