import { createStore, isDemo } from './store.js';
import { $, $$, esc, icon, toast, brand } from './ui.js';
import { traineePage } from './trainee.js';
import { coachPage } from './coach.js';
import { COACH_NAME, APK_URL } from './config.js';
import { mountSyncBar } from './sync.js';

const root = $('#app');
const native = !!window.Capacitor?.isNativePlatform?.();
let installEvent = null, db, user, role = null;
const ctx = { root, subs: [], token: 0, rerender: () => route() };

addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if (location.hash === '#install') route(); });

const apkUrl = () => {
  if (APK_URL) return APK_URL;
  if (!location.hostname.endsWith('.github.io')) return '';
  const owner = location.hostname.split('.')[0], repo = location.pathname.split('/')[1] || location.hostname;
  return `https://github.com/${owner}/${repo}/releases/latest/download/modarrebi.apk`;
};

// داخل APK يكون العنوان localhost، لذلك نستخدم رابط الموقع الذي يضيفه ملف البناء
const siteUrl = () => native ? (window.SITE_URL || '') : location.href.split('#')[0];

function installPage() {
  const apk = apkUrl(), url = siteUrl();
  root.innerHTML = `<main class="narrow">${brand(true)}<h2>ثبّت تطبيق مدربي</h2>
    ${url ? `<section class="card"><h3>رابط التطبيق</h3><code>${esc(url)}</code></section>` : '<section class="card warn">رابط الموقع غير متوفر في هذه النسخة. تجده في GitHub ضمن Settings ثم Pages.</section>'}
    <section class="card"><h3>أندرويد</h3>
      ${native ? '<p>أرسل رابط التطبيق للمشترك ليحمّل ملف APK من صفحة التثبيت.</p>' : installEvent ? '<button class="btn big" id="inst">تثبيت التطبيق الآن</button>' : '<p>من متصفح Chrome: القائمة ⋮ ثم «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق».</p>'}
      ${apk ? `<a class="btn ghost big" href="${esc(apk)}">تحميل ملف APK</a>` : ''}</section>
    <section class="card"><h3>آيفون (iOS)</h3><ol><li>افتح الرابط في متصفح Safari.</li><li>اضغط زر المشاركة.</li><li>اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».</li></ol></section>
    ${url ? '<button class="btn ghost big" id="share">مشاركة رابط التطبيق</button>' : ''}
    <a class="link center" href="#home">متابعة</a></main>`;
  $('#inst') && ($('#inst').onclick = async () => { await installEvent.prompt(); installEvent = null; route(); });
  $('#share') && ($('#share').onclick = async () => {
    try { if (navigator.share) await navigator.share({ title: 'مدربي', url }); else { await navigator.clipboard.writeText(url); toast('نُسخ الرابط'); } } catch { toast('اضغط مطولاً على الرابط لنسخه'); }
  });
}

function authPage(mode = 'in') {
  root.innerHTML = `<main class="narrow">${brand()}<p class="slogan">اصنع قوتك .. وتجاوز حدودك</p>
    ${isDemo ? `<section class="card warn"><b>وضع تجريبي</b><p>البيانات تبقى على هذا الجهاز ولا تصل إلى المدرب حتى يتم ربط Firebase.</p></section>
      <button class="btn big" data-demo="trainee">جرّب كمتدرب</button><button class="btn ghost big" data-demo="new">جرّب كمشترك جديد</button><button class="btn ghost big" data-demo="coach">جرّب لوحة المدرب</button><button class="btn ghost big" data-demo="coach2">جرّب مدرباً ثانياً</button>`
    : `<div class="tabs"><button data-mode="in" class="${mode === 'in' ? 'on' : ''}">تسجيل الدخول</button><button data-mode="up" class="${mode === 'up' ? 'on' : ''}">مشترك جديد</button></div>
      <form id="af" class="card"><label>البريد الإلكتروني<input type="email" name="email" required autocomplete="email"></label>
      <label>كلمة المرور<input type="password" name="pass" required minlength="6" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}"></label>
      <button class="btn big">${mode === 'up' ? 'إنشاء حساب' : 'دخول'}</button>${mode === 'in' ? '<button type="button" class="link" id="reset">نسيت كلمة المرور؟</button>' : ''}</form>`}
    ${native ? '' : `<a class="item" href="#install">${icon('phone')}<span>تثبيت البرنامج على هاتفك</span>${icon('back')}</a>`}
    <p class="muted center">بإشراف: ${esc(COACH_NAME)}</p></main>`;
  $$('[data-demo]').forEach(b => b.onclick = () => { location.hash = '#home'; db.demoLogin(b.dataset.demo); });
  $$('[data-mode]').forEach(b => b.onclick = () => authPage(b.dataset.mode));
  const errors = { 'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة', 'auth/email-already-in-use': 'هذا البريد مسجّل مسبقاً', 'auth/weak-password': 'كلمة المرور ضعيفة', 'auth/network-request-failed': 'لا يوجد اتصال بالإنترنت',
    'auth/operation-not-allowed': 'فعّل Email/Password في Firebase Authentication',
    'auth/configuration-not-found': 'خدمة Authentication غير مفعّلة في Firebase',
    'auth/invalid-email': 'صيغة البريد الإلكتروني غير صحيحة',
    'auth/too-many-requests': 'محاولات كثيرة، انتظر قليلاً ثم حاول' };
  $('#af') && ($('#af').onsubmit = async e => {
    e.preventDefault(); const d = new FormData(e.target);
    try { await db[mode === 'up' ? 'signUp' : 'signIn'](d.get('email').trim(), d.get('pass')); }
    catch (err) { console.error(err); toast(errors[err.code] || `تعذر تسجيل الدخول (${err.code || err.message})`); }
  });
  $('#reset') && ($('#reset').onclick = async () => {
    const email = $('[name=email]').value.trim(); if (!email) return toast('اكتب بريدك أولاً');
    try { await db.reset(email); toast('أرسلنا رابط إعادة التعيين إلى بريدك'); } catch { toast('تعذر الإرسال'); }
  });
}

// يظهر المدرب في قائمة اختيار المتدربين بعد إنشاء ملفه وكتابة اسمه
async function ensureCoachProfile() {
  try {
    const me = await db.get('coaches/' + user.uid);
    if (!me || (role === 'owner' && !me.name)) await db.set('coaches/' + user.uid, { name: role === 'owner' ? COACH_NAME : '', bio: '' });
  } catch (err) { console.error(err); }
}

async function route() {
  ctx.subs.splice(0).forEach(f => f());
  ctx.token++;
  const [page = 'home', id, tab] = location.hash.slice(1).split('/').filter(Boolean);
  scrollTo(0, 0);
  if (page === 'install') return installPage();
  if (!user) return authPage();
  try { await (role ? coachPage(ctx, page, id, tab) : traineePage(ctx, page, id)); }
  catch (err) { console.error(err); toast('هذه الصفحة غير محفوظة على جهازك بعد، افتحها مرة واحدة مع الإنترنت'); }
}

(async () => {
  const splash = new Promise(r => setTimeout(r, 2600));
  try {
    db = await createStore();
    ctx.db = db;
    await splash;
    $('#splash').remove();
    mountSyncBar();
    addEventListener('hashchange', route);
    db.onUser(async u => {
      user = ctx.user = u;
      try { role = ctx.role = u ? await db.role(u.uid) : null; } catch { role = ctx.role = null; }
      if (role) await ensureCoachProfile();
      route();
    });
  } catch (err) {
    console.error(err);
    $('#splash')?.remove();
    root.innerHTML = '<main class="narrow center"><h2>لا يوجد اتصال</h2><p>افتح التطبيق مرة واحدة مع الإنترنت ليُحفظ على جهازك، وبعدها يعمل بدون إنترنت.</p><button class="btn big" onclick="location.reload()">إعادة المحاولة</button></main>';
  }
})();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
