// أدوات العرض المشتركة
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const num = v => { const n = parseFloat(String(v ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫,]/g, '.')); return Number.isFinite(n) ? n : null; };
export const today = () => new Date().toLocaleDateString('en-CA');
export const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
export const monthName = ym => MONTHS[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4);
export const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const parseItems = t => String(t || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [name, sets, reps, note] = l.split('|').map(s => s.trim()); return { name, sets, reps, note }; });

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
