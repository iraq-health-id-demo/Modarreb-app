// أجزاء يستخدمها المتدرب والمدرب: الدردشة، التقرير الشهري
import { $, esc, icon, num, today, monthName, MONTHS, lineChart, safeImg, toast } from './ui.js';

export const byDate = a => [...a].sort((x, y) => String(x.date || x.id).localeCompare(String(y.date || y.id)));

export function monthly(logs, workouts) {
  const m = {};
  for (const l of byDate(logs)) (m[l.date.slice(0, 7)] ??= { logs: [], done: 0 }).logs.push(l);
  for (const w of workouts) if (w.completed) (m[w.id.slice(0, 7)] ??= { logs: [], done: 0 }).done++;
  let prev = {};
  return Object.keys(m).sort().map(k => {
    const last = {};
    for (const l of m[k].logs) for (const f of ['weight', 'waist', 'chest', 'arm', 'thigh', 'fat']) if (l[f] != null) last[f] = l[f];
    const diff = {};
    for (const f in last) if (prev[f] != null) diff[f] = Math.round((last[f] - prev[f]) * 10) / 10;
    prev = { ...prev, ...last };
    return { month: k, last, diff, done: m[k].done };
  }).reverse();
}

export const FIELDS = { weight: 'الوزن (kg)', waist: 'الخصر (cm)', chest: 'الصدر (cm)', arm: 'الذراع (cm)', thigh: 'الفخذ (cm)', fat: 'الدهون %' };

export function progressView(logs, workouts) {
  const sorted = byDate(logs);
  const pts = sorted.filter(l => l.weight != null).map(l => ({ v: l.weight, label: MONTHS[+l.date.slice(5, 7) - 1] }));
  const rep = monthly(logs, workouts);
  const photos = sorted.filter(l => safeImg(l.photo));
  return `<section class="card"><h3>${icon('chart')} تطور الوزن</h3>${lineChart(pts)}</section>
  <h3>التقرير الشهري</h3>
  ${rep.length ? rep.map(r => `<section class="card"><div class="row"><b>${monthName(r.month)}</b><span class="tag">${r.done} يوم تدريب</span></div>
    <div class="metrics">${Object.entries(r.last).map(([f, v]) => `<div><small>${FIELDS[f]}</small><b>${v}</b>${r.diff[f] ? `<em dir="ltr">${r.diff[f] > 0 ? '▲ +' : '▼ '}${r.diff[f]}</em>` : ''}</div>`).join('') || '<small class="muted">لا قياسات هذا الشهر</small>'}</div></section>`).join('') : '<p class="muted">يظهر التقرير بعد أول قياس.</p>'}
  ${photos.length ? `<h3>صور التطور</h3><div class="photos">${photos.map(l => `<figure><img src="${safeImg(l.photo)}" alt="صورة ${esc(l.date)}"><figcaption>${esc(l.date)}</figcaption></figure>`).join('')}</div>` : ''}`;
}

export function chatView(ctx, uid, me, title, backHash, keepUnread = false) {
  const { db, root, subs } = ctx;
  root.innerHTML = `<div class="chat"><header class="top"><a href="${backHash}" class="iconbtn" aria-label="رجوع">${icon('back')}</a><b>${esc(title)}</b></header>
    <div class="msgs" id="msgs"></div>
    <form id="send"><input id="text" placeholder="اكتب رسالتك..." maxlength="2000" autocomplete="off"><button class="btn" aria-label="إرسال">${icon('send')}</button></form></div>`;
  const mine = me === 'coach' ? 'unreadCoach' : 'unreadTrainee';
  const other = me === 'coach' ? 'unreadTrainee' : 'unreadCoach';
  subs.push(db.watch(`trainees/${uid}/messages`, list => {
    const box = $('#msgs'); if (!box) return;
    box.innerHTML = list.sort((a, b) => a.at - b.at).map(m => `<div class="msg ${m.from === me ? 'me' : ''}"><p>${esc(m.text)}</p><time>${new Date(m.at).toLocaleString('ar-IQ-u-nu-latn', { day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' })}</time></div>`).join('') || '<p class="muted center">ابدأ المحادثة 👋</p>';
    box.scrollTop = box.scrollHeight;
    if (!keepUnread && list.length && list[list.length - 1].from !== me) db.set('trainees/' + uid, { [mine]: 0 }).catch(() => {});
  }, () => toast('تعذر تحميل المحادثة')));
  if (!keepUnread) db.set('trainees/' + uid, { [mine]: 0 }).catch(() => {});
  $('#send').onsubmit = async e => {
    e.preventDefault();
    const input = $('#text'), text = input.value.trim(); if (!text) return;
    input.value = '';
    try {
      const p = await db.get('trainees/' + uid);
      db.add(`trainees/${uid}/messages`, { from: me, text, at: Date.now() }).catch(() => { toast('لم تُرسل الرسالة'); input.value = text; });
      db.set('trainees/' + uid, { lastMsg: text.slice(0, 80), lastMsgAt: Date.now(), [other]: (p?.[other] || 0) + 1 }).catch(() => {});
    } catch { toast('لم تُرسل الرسالة'); input.value = text; }
  };
}
