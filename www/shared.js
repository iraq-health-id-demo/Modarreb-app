// أجزاء يستخدمها المتدرب والمدرب: الدردشة، التقرير الشهري
import { $, $$, esc, icon, num, today, monthName, MONTHS, lineChart, safeImg, toast, shrink } from './ui.js';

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

const okImg = v => typeof v === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < 600000;
const preview = m => m.deleted ? 'تم حذف رسالة' : (m.img ? '📷 ' : '') + (m.text || (m.img ? 'صورة' : '')).slice(0, 80);

export function chatView(ctx, uid, me, title, backHash, keepUnread = false) {
  const { db, root, subs, user } = ctx;
  root.innerHTML = `<div class="chat"><header class="top"><a href="${backHash}" class="iconbtn" aria-label="رجوع">${icon('back')}</a><b>${esc(title)}</b></header>
    <div class="msgs" id="msgs"></div>
    <div id="bar" hidden></div>
    <form id="send"><label class="clip" aria-label="إرفاق صورة"><input type="file" accept="image/*" id="file" hidden>${icon('image')}</label><input id="text" placeholder="اكتب رسالتك..." maxlength="2000" autocomplete="off"><button class="btn" aria-label="إرسال">${icon('send')}</button></form></div>`;
  const mine = me === 'coach' ? 'unreadCoach' : 'unreadTrainee';
  const other = me === 'coach' ? 'unreadTrainee' : 'unreadCoach';
  const base = `trainees/${uid}/messages`;
  let cur = [], editing = null, picked = null;
  const isMine = m => m.by ? m.by === user.uid : m.from === me;
  const when = m => new Date(m.at).toLocaleString('ar-IQ-u-nu-latn', { day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' });
  const bar = () => {
    const b = $('#bar'); b.hidden = !(editing || picked);
    b.innerHTML = editing ? `<span>تعديل الرسالة</span><button type="button" class="x2" aria-label="إلغاء">✕</button>`
      : picked ? `<img src="${picked}" alt=""><span>صورة جاهزة للإرسال</span><button type="button" class="x2" aria-label="إلغاء">✕</button>` : '';
    b.querySelector('.x2') && (b.querySelector('.x2').onclick = () => { editing = null; picked = null; $('#text').value = ''; bar(); });
  };
  const draw = () => {
    const box = $('#msgs'); if (!box) return;
    cur = [...cur].sort((a, b) => a.at - b.at);
    box.innerHTML = cur.map(m => {
      const mi = isMine(m);
      const body = m.deleted ? '<p class="gone">🚫 تم حذف هذه الرسالة</p>'
        : `${okImg(m.img) ? `<img class="shot" src="${m.img}" alt="صورة مرسلة" data-view="${esc(m.id)}">` : ''}${m.text ? `<p>${esc(m.text)}</p>` : ''}`;
      return `<div class="msg ${mi ? 'me' : ''}">${body}<time>${when(m)}${m.edited && !m.deleted ? ' · معدّلة' : ''}</time>${mi && !m.deleted ? `<button class="dots" data-m="${esc(m.id)}" aria-label="خيارات الرسالة">⋮</button>` : ''}</div>`;
    }).join('') || '<p class="muted center">ابدأ المحادثة 👋</p>';
    box.scrollTop = box.scrollHeight;
    $$('[data-view]', box).forEach(i => i.onclick = () => viewer(i.src));
    $$('[data-m]', box).forEach(b => b.onclick = () => menu(cur.find(m => m.id === b.dataset.m)));
  };
  const viewer = src => {
    const el = document.createElement('div'); el.className = 'sheet center-sheet';
    el.innerHTML = `<img class="big" src="${src}" alt="">`; el.onclick = () => el.remove(); document.body.append(el);
  };
  const syncLast = (m, patch) => {
    const last = cur[cur.length - 1];
    if (last && last.id === m.id) db.set('trainees/' + uid, { lastMsg: preview({ ...m, ...patch }) }).catch(() => {});
  };
  const menu = m => {
    if (!m) return;
    const el = document.createElement('div'); el.className = 'sheet';
    el.innerHTML = `<div class="panel"><button class="btn ghost big" id="ed" ${m.text ? '' : 'hidden'}>تعديل النص</button><button class="btn ghost big danger-b" id="rm">حذف الرسالة</button><button class="link" id="cl">إلغاء</button></div>`;
    el.onclick = e => { if (e.target === el || e.target.id === 'cl') el.remove(); };
    el.querySelector('#ed').onclick = () => { el.remove(); editing = m; picked = null; $('#text').value = m.text; $('#text').focus(); bar(); };
    el.querySelector('#rm').onclick = async () => {
      el.remove(); if (!confirm('حذف هذه الرسالة للطرفين؟')) return;
      try { const patch = { deleted: true, text: '', img: '' }; await db.set(`${base}/${m.id}`, patch); syncLast(m, patch); if (editing?.id === m.id) { editing = null; $('#text').value = ''; bar(); } }
      catch { toast('تعذر حذف الرسالة'); }
    };
    document.body.append(el);
  };
  $('#file').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (!f.type.startsWith('image/')) return toast('يمكن إرسال الصور فقط');
    try { const d = await shrink(f, 900, .72); if (!okImg(d)) return toast('الصورة كبيرة جداً'); picked = d; editing = null; bar(); }
    catch { toast('تعذر قراءة الصورة'); }
  };
  subs.push(db.watch(base, list => {
    cur = list; draw();
    if (!keepUnread && list.length && list[list.length - 1].from !== me) db.set('trainees/' + uid, { [mine]: 0 }).catch(() => {});
  }, () => toast('تعذر تحميل المحادثة')));
  if (!keepUnread) db.set('trainees/' + uid, { [mine]: 0 }).catch(() => {});
  $('#send').onsubmit = async e => {
    e.preventDefault();
    const input = $('#text'), text = input.value.trim();
    if (editing) {
      const m = editing; if (!text) return toast('اكتب نص الرسالة أو احذفها');
      editing = null; input.value = ''; bar();
      if (text !== m.text) try { await db.set(`${base}/${m.id}`, { text, edited: true }); syncLast(m, { text }); } catch { toast('تعذر تعديل الرسالة'); }
      return;
    }
    if (!text && !picked) return;
    const img = picked; picked = null; input.value = ''; bar();
    const msg = { from: me, by: user.uid, text, at: Date.now() }; if (img) msg.img = img;
    try {
      const p = await db.get('trainees/' + uid);
      await db.add(base, msg);
      db.set('trainees/' + uid, { lastMsg: preview(msg), lastMsgAt: msg.at, [other]: (p?.[other] || 0) + 1 }).catch(() => {});
    } catch { toast('لم تُرسل الرسالة'); input.value = text; picked = img; bar(); }
  };
}
