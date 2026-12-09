// حالة الاتصال والمزامنة: تُحفظ الكتابات محلياً أولاً ثم تُرفع تلقائياً عند توفر الإنترنت.
import { toast } from './ui.js';

let pending = 0;
const subs = new Set();

export const isOnline = () => navigator.onLine !== false;
export const syncState = () => ({ online: isOnline(), pending });
const emit = () => subs.forEach(f => f(syncState()));
addEventListener('online', emit);
addEventListener('offline', emit);

// تتبّع كتابة حتى يؤكدها الخادم. canToast: هل يجوز إظهار تنبيه عند فشلها لاحقاً
export function track(p, canToast = () => true) {
  pending++; emit();
  p.then(() => { pending = Math.max(0, pending - 1); emit(); },
    e => { pending = Math.max(0, pending - 1); emit(); console.error(e); if (canToast()) toast('تعذر رفع بعض البيانات إلى الخادم'); });
}

// كتابات سابقة قد تكون عالقة من جلسة سابقة: تُحتسب فقط إن تأخرت أكثر من لحظات
export function trackSlow(p, delay = 700) {
  let counted = false;
  const t = setTimeout(() => { counted = true; pending++; emit(); }, delay);
  p.catch(() => {}).finally(() => { clearTimeout(t); if (counted) { pending = Math.max(0, pending - 1); emit(); } });
}

// رسالة حفظ تراعي الاتصال: بدون إنترنت يُقال إن البيانات محفوظة على الجهاز
export const savedToast = ok => toast(isOnline() ? ok : 'حُفظ على جهازك وسيُرفع تلقائياً عند عودة الإنترنت 📲');

export function mountSyncBar() {
  if (document.getElementById('syncbar')) return;
  const el = document.createElement('div');
  el.id = 'syncbar'; el.hidden = true; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
  document.body.append(el);
  let hideTimer = 0, wasBusy = false;
  const show = (cls, text) => { clearTimeout(hideTimer); el.className = cls; el.textContent = text; el.hidden = false; };
  subs.add(({ online, pending: n }) => {
    if (!online) { wasBusy = n > 0 || wasBusy; show('off', n ? `📴 بدون إنترنت — ${n} تغيير محفوظ على جهازك وسيُرفع تلقائياً` : '📴 بدون إنترنت — يمكنك المتابعة، وتُرفع بياناتك عند عودة الاتصال'); return; }
    if (n > 0) { wasBusy = true; show('busy', '⏳ جارٍ رفع بياناتك...'); return; }
    if (wasBusy) { wasBusy = false; show('ok', '✅ تمت المزامنة'); hideTimer = setTimeout(() => { el.hidden = true; }, 2500); return; }
    el.hidden = true;
  });
  emit();
}
