// أدوات العرض المشتركة
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const num = v => { const n = parseFloat(String(v ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫,]/g, '.')); return Number.isFinite(n) ? n : null; };
export const today = () => new Date().toLocaleDateString('en-CA');
export const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
export const monthName = ym => MONTHS[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4);
export const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
// كل سطر تمرين: الاسم | المجموعات | التكرارات | ملاحظة
// السطر الذي يبدأ بعلامة + يُنفَّذ سوبر سيت مع السطر الذي قبله (وأكثر من سطر + يعني تراي/جاينت سيت)
const JOIN = /^[+＋]\s*/;
export const parseItems = t => {
  const out = []; let g = 0;
  for (const raw of String(t || '').split('\n').map(l => l.trim()).filter(Boolean)) {
    const join = JOIN.test(raw);
    const [name, sets, reps, note] = raw.replace(JOIN, '').split('|').map(s => s.trim());
    const it = { name, sets, reps, note };
    const prev = out[out.length - 1];
    if (join && prev) { if (prev.group == null) prev.group = ++g; it.group = prev.group; }
    out.push(it);
  }
  return out;
};
// تجميع التمارين للعرض مع بقاء الفهرس الأصلي (i) الذي يحفظ به المتدرب إنجازه
export const groupItems = items => {
  const out = [];
  items.forEach((x, i) => {
    const last = out[out.length - 1];
    if (x.group != null && last && last.group === x.group) last.rows.push({ x, i });
    else out.push({ group: x.group ?? null, rows: [{ x, i }] });
  });
  return out;
};
export const SS_LABEL = n => n === 2 ? 'سوبر سيت' : n === 3 ? 'تراي سيت' : 'جاينت سيت';
export const SS_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];

export function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.append(t); setTimeout(() => t.remove(), 3500);
}

const P = {
  home: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z',
  dumbbell: 'M2 10h2V7h3v4h10V7h3v3h2v4h-2v3h-3v-4H7v4H4v-3H2z',
  food: 'M6 2v7a2 2 0 002 2v11h2V11a2 2 0 002-2V2h-1.5v6h-1V2h-1v6h-1V2zm11 0c-2 0-3 3-3 6s1 4 2 4v10h2V2z',
  chart: 'M3 21v-6h4v6zm7 0V10h4v11zm7 0V4h4v17z',
  user: 'M12 12a5 5 0 100-10 5 5 0 000 10zm-9 10c0-5 4-8 9-8s9 3 9 8z',
  users: 'M9 11a4 4 0 100-8 4 4 0 000 8zm-8 10c0-5 4-7 8-7s8 2 8 7zm15-10a3.5 3.5 0 000-7 6 6 0 010 7zm2 10h5c0-4-2-6-6-6.500 1.500 1.500 1 4 1 6.500z',
  chat: 'M3 4h18v13H9l-6 5z',
  image: 'M3 4h18v16H3zm3 12h12l-4-5-3 4-2-2zm2-8a2 2 0 100 4 2 2 0 000-4z',
  clock: 'M12 2a10 10 0 100 20 10 10 0 000-20zm1 5h-2v6l5 3 1-1.700-4-2.300z',
  play: 'M7 4l13 8-13 8z',
  trophy: 'M7 3h10v4a5 5 0 01-4 4.900V15h3v3H8v-3h3v-3.100A5 5 0 017 7zM4 4h3v3H5a1 1 0 000 1h2v2H4zm13 0h3v6h-3V8h2a1 1 0 000-1h-2z',
  send: 'M21 3L3 11l7 2 2 7z',
  back: 'M9 4l8 8-8 8-2-2 6-6-6-6z',
  out: 'M4 3h10v5h-2V5H6v14h6v-3h2v5H4zm12 5l5 4-5 4v-3H9v-2h7z',
  phone: 'M7 2h10v20H7zm2 3v13h6V5z',
  fire: 'M13 2c1 5 7 7 7 13a8 7 0 01-16 0c0-4 3-6 4-8 0 2 1 3 2 3 2-2 3-5 3-8z',
  cal: 'M7 2h2v2h6V2h2v2h4v18H3V4h4zM5 10v10h14V10z',
  target: 'M12 2a10 10 0 1010 10h-3a7 7 0 11-7-7zm0 6a4 4 0 104 4h-3a1 1 0 11-1-1z',
};
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}" fill="currentColor"/></svg>`;

export const brand = (small) => `<div class="brand ${small ? 'sm' : ''}"><img src="img/icon-192.png" alt="مدربي"><b>مدربي</b><span>MODARREBI</span></div>`;

export function lineChart(points, unit = 'kg') {
  if (!points.length) return '<p class="muted center">لا توجد قياسات بعد.</p>';
  const pts = points.slice(-8), W = 320, H = 150, L = 34, R = 36, T = 28, B = 22;
  const v = pts.map(p => p.v), lo = Math.floor(Math.min(...v) - 2), hi = Math.ceil(Math.max(...v) + 2);
  const x = i => pts.length === 1 ? (L + W - R) / 2 : L + i * (W - L - R) / (pts.length - 1);
  const y = n => T + (hi - n) * (H - T - B) / (hi - lo || 1);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.v)}`).join('');
  const last = pts.length - 1;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" direction="ltr" role="img" aria-label="مخطط التقدم">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a6ff00" stop-opacity=".3"/><stop offset="1" stop-color="#a6ff00" stop-opacity="0"/></linearGradient></defs>
    ${[lo, Math.round((lo + hi) / 2), hi].map(n => `<line x1="${L}" x2="${W - R}" y1="${y(n)}" y2="${y(n)}" class="grid"/><text x="4" y="${y(n) + 4}">${n}</text>`).join('')}
    <path d="${line}L${x(last)},${H - B}L${x(0)},${H - B}Z" fill="url(#g)"/><path d="${line}" class="ln"/>
    ${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.v)}" r="4"/>${i % 2 === last % 2 ? `<text x="${x(i)}" y="${H - 5}" text-anchor="middle">${esc(p.label)}</text>` : ''}`).join('')}
    <text class="tip" x="${Math.min(x(last), W - 30)}" y="${y(pts[last].v) - 10}" text-anchor="middle">${pts[last].v} ${unit}</text></svg>`;
}

// تصغير الصور قبل حفظها (حد مستند Firestore هو 1 ميغابايت)
export async function shrink(file, max, q = .72) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  } finally { URL.revokeObjectURL(url); }
}
export const safeImg = s => typeof s === 'string' && s.startsWith('data:image/jpeg;base64,') ? esc(s) : '';
export const avatar = p => safeImg(p?.avatar) ? `<img class="av" src="${safeImg(p.avatar)}" alt="">` : `<span class="av">${esc((p?.name || '؟').trim()[0])}</span>`;

// ---- أيام البرنامج مرتبة (اليوم الأول، الثاني...) بدل أيام الأسبوع
export const ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر'];
export const dayName = i => 'اليوم ' + (ORD[i] || i + 1);
export const planDays = plan => Object.entries(plan?.workout || {}).sort((a, b) => a[0] - b[0])
  .map(([, d]) => ({ title: String(d?.title || '').trim(), items: String(d?.items || '').trim() })).filter(d => d.title || d.items);
// اليوم التالي: بعد آخر يوم أُكمل، أو نفس اليوم إن لم يكتمل
export const nextDay = (workouts, n) => {
  if (!n) return 0;
  const l = workouts.filter(w => Number.isInteger(w.day)).sort((a, b) => b.id.localeCompare(a.id))[0];
  if (!l) return 0;
  const d = Math.min(l.day, n - 1);
  return l.completed ? (d + 1) % n : d;
};
// تمارين السوبر سيت أسرع لأن الراحة تكون بعد الجولة كاملة، لذلك يُحتسب لباقي تمارين المجموعة وقت أقل
export const minutes = items => Math.max(10, Math.round(items.reduce((s, x, i) => s + (num(x.sets) || 3) * (x.group != null && items[i - 1]?.group === x.group ? 1.5 : 2.5), 0) + 5));

// رسوم البطاقات
const G = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
export const TILE_ART = {
  dumbbell: `<svg viewBox="0 0 120 100" aria-hidden="true"><defs>${G('ga', '#f1f4f8', '#5d6674')}</defs><rect x="32" y="45" width="56" height="10" rx="5" fill="url(#ga)"/>${[[2, 34, 9, 32], [13, 22, 14, 56], [93, 22, 14, 56], [109, 34, 9, 32]].map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#1a1e26" stroke="#4a5360" stroke-width="1.500"/>`).join('')}</svg>`,
  food: `<svg viewBox="0 0 120 100" aria-hidden="true"><circle cx="40" cy="70" r="9" fill="#2f9e44"/><circle cx="52" cy="62" r="11" fill="#37b24d"/><circle cx="30" cy="60" r="10" fill="#2b8a3e"/><rect x="38" y="72" width="6" height="18" rx="3" fill="#8ce99a"/><circle cx="78" cy="58" r="27" fill="#e5222d"/><circle cx="68" cy="50" r="7" fill="#ff6b73" opacity=".5"/><path d="M78 32c0-9 6-14 12-15-1 8-5 13-12 15z" fill="#51cf66"/><path d="M78 33v-8" stroke="#5c3b1e" stroke-width="3" stroke-linecap="round"/></svg>`,
  chart: `<svg viewBox="0 0 120 100" aria-hidden="true"><defs>${G('gc', '#e9edf2', '#59626f')}</defs>${[[14, 66, 18], [38, 52, 32], [62, 38, 46], [86, 20, 64]].map(([x, y, h]) => `<rect x="${x}" y="${y + (84 - y - h)}" width="18" height="${h}" rx="2" fill="url(#gc)"/>`).join('')}<path d="M8 66l30-22 20 12 38-38" fill="none" stroke="#a6ff00" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M80 14h20v20z" fill="#a6ff00"/></svg>`,
  trophy: `<svg viewBox="0 0 120 100" aria-hidden="true"><defs>${G('gt', '#ffe27a', '#c68a12')}</defs><path d="M36 10h48v28c0 20-11 30-24 30S36 58 36 38z" fill="url(#gt)"/><path d="M36 18H22c0 20 8 28 18 30M84 18h14c0 20-8 28-18 30" fill="none" stroke="#e0a82e" stroke-width="5" stroke-linecap="round"/><rect x="54" y="66" width="12" height="14" fill="#c68a12"/><rect x="40" y="80" width="40" height="10" rx="3" fill="#1d1f24" stroke="#e0a82e"/></svg>`,
  clip: `<svg viewBox="0 0 120 100" aria-hidden="true"><rect x="22" y="10" width="76" height="84" rx="8" fill="#d9dee5"/><rect x="46" y="4" width="28" height="12" rx="4" fill="#59626f"/>${[28, 46, 64].map(y => `<path d="M34 ${y}l5 5 9-10" fill="none" stroke="#a6ff00" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><rect x="56" y="${y - 3}" width="34" height="5" rx="2.500" fill="#8b95a3"/>`).join('')}</svg>`,
};
