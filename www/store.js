// طبقة البيانات: Firebase عند توفر الإعدادات، وإلا تخزين محلي تجريبي بنفس الواجهة.
import { firebaseConfig } from './config.js';
import { isOnline, track, trackSlow } from './sync.js';

export const isDemo = !firebaseConfig;
const V = '10.12.2';

// قراءة تفضّل الخادم، وتعود إلى النسخة المحفوظة على الجهاز عند انقطاع الإنترنت أو بطئه
const SLOW_MS = 3500;
function cachedFirst(server, cache) {
  if (!isOnline()) return cache();
  return new Promise((resolve, reject) => {
    let done = false;
    const fallback = err => cache().then(resolve, () => reject(err || new Error('offline-no-cache')));
    const t = setTimeout(() => { if (!done) { done = true; fallback(); } }, SLOW_MS);
    server().then(v => { if (!done) { done = true; clearTimeout(t); resolve(v); } },
      e => { if (!done) { done = true; clearTimeout(t); fallback(e); } });
  });
}

// كتابة: تُحفظ فوراً في الكاش المحلي وتُرفع عند الاتصال. لا ننتظر تأكيد الخادم بدون إنترنت
function queued(fn) {
  let p;
  try { p = Promise.resolve(fn()); } catch (e) { return Promise.reject(e); }
  let released = false;
  track(p, () => released);
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { released = true; resolve(); }, isOnline() ? 1500 : 0);
    p.then(v => { clearTimeout(t); released = true; resolve(v); },
      e => { clearTimeout(t); if (!released) { released = true; reject(e); } });
  });
}

async function firebaseStore() {
  const base = `https://www.gstatic.com/firebasejs/${V}/firebase-`;
  const [A, U, F] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(base + m + '.js')));
  const app = A.initializeApp(firebaseConfig);
  const auth = U.initializeAuth(app, { persistence: [U.indexedDBLocalPersistence, U.browserLocalPersistence] });
  let db;
  // كاش دائم يعمل بين التبويبات؛ وهو الذي يحتفظ بالكتابات المعلّقة حتى لو أُغلق التطبيق
  try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
  catch { try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache() }); } catch { db = F.getFirestore(app); } }
  const d = p => F.doc(db, p), c = p => F.collection(db, p);
  const rows = s => s.docs.map(x => ({ ...x.data(), id: x.id }));
  const isDoc = p => p.split('/').length % 2 === 0;
  const roleKey = uid => 'modarrebi-role-' + uid;
  let syncedOnce = false;
  return {
    onUser: cb => U.onAuthStateChanged(auth, u => {
      // عند فتح التطبيق: انتظر رفع أي بيانات بقيت من جلسة سابقة (دون اتصال)
      if (u && !syncedOnce) { syncedOnce = true; trackSlow(F.waitForPendingWrites(db)); }
      cb(u && { uid: u.uid, email: u.email });
    }),
    signUp: (e, p) => U.createUserWithEmailAndPassword(auth, e, p),
    signIn: (e, p) => U.signInWithEmailAndPassword(auth, e, p),
    reset: e => U.sendPasswordResetEmail(auth, e),
    signOut: () => U.signOut(auth),
    // الدور يُحفظ على الجهاز حتى لا يتحول المدرب إلى واجهة متدرب عند انقطاع الإنترنت
    role: async uid => {
      try {
        const s = await cachedFirst(() => F.getDoc(d('admins/' + uid)), () => F.getDocFromCache(d('admins/' + uid)));
        const r = s.exists() ? (s.data().role === 'owner' ? 'owner' : 'coach') : null;
        try { localStorage.setItem(roleKey(uid), r || ''); } catch {}
        return r;
      } catch (err) {
        let saved = null; try { saved = localStorage.getItem(roleKey(uid)); } catch {}
        if (saved === null) throw err;
        return saved || null;
      }
    },
    get: async p => { const s = await cachedFirst(() => F.getDoc(d(p)), () => F.getDocFromCache(d(p))); return s.exists() ? s.data() : null; },
    list: async p => rows(await cachedFirst(() => F.getDocs(c(p)), () => F.getDocsFromCache(c(p)))),
    set: (p, data) => queued(() => F.setDoc(d(p), data, { merge: true })),
    put: (p, data) => queued(() => F.setDoc(d(p), data)),
    add: (p, data) => queued(() => F.addDoc(c(p), data)),
    del: p => queued(() => F.deleteDoc(d(p))),
    watch: (p, cb, err, where) => isDoc(p)
      ? F.onSnapshot(d(p), s => cb(s.exists() ? s.data() : null), err)
      : F.onSnapshot(where ? F.query(c(p), F.where(where[0], '==', where[1])) : c(p), s => cb(rows(s)), err),
  };
}

function demoStore() {
  const KEY = 'modarrebi-demo4';
  let mem;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || mem || seed(); } catch { return mem || seed(); } };
  const subs = new Set();
  const save = x => { mem = x; try { localStorage.setItem(KEY, JSON.stringify(x)); } catch {} subs.forEach(f => f()); };
  addEventListener('storage', () => subs.forEach(f => f()));
  let userCb, user = null;
  try { user = JSON.parse(sessionStorage.getItem(KEY + '-u')); } catch {}
  const setUser = u => { user = u; try { sessionStorage.setItem(KEY + '-u', JSON.stringify(u)); } catch {} userCb?.(u); };
  const isDoc = p => p.split('/').length % 2 === 0;
  const read = p => {
    const x = load().docs;
    if (isDoc(p)) return x[p] ? { ...x[p] } : null;
    return Object.keys(x).filter(k => k.startsWith(p + '/') && k.split('/').length === p.split('/').length + 1)
      .map(k => ({ ...x[k], id: k.split('/').pop() }));
  };
  const write = (p, data, merge) => { const s = load(); s.docs[p] = merge ? { ...s.docs[p], ...data } : data; save(s); };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  return {
    onUser: cb => { userCb = cb; cb(user); },
    demoLogin: role => setUser(role === 'coach' ? { uid: 'coach', email: 'coach@demo' } : role === 'coach2' ? { uid: 'coach2', email: 'coach2@demo' } : role === 'new' ? { uid: 'n' + newId(), email: 'new@demo' } : { uid: 'demo1', email: 'trainee@demo' }),
    signUp: async () => { throw { code: 'demo' }; },
    signIn: async () => { throw { code: 'demo' }; },
    reset: async () => { throw { code: 'demo' }; },
    signOut: async () => setUser(null),
    role: async uid => uid === 'coach' ? 'owner' : read('admins/' + uid) ? 'coach' : null,
    get: async p => read(p),
    list: async p => read(p),
    set: async (p, d) => write(p, d, true),
    put: async (p, d) => write(p, d, false),
    add: async (p, d) => write(p + '/' + newId(), d),
    del: async p => { const s = load(); delete s.docs[p]; save(s); },
    watch: (p, cb, err, where) => { const f = () => cb(where ? read(p).filter(x => x[where[0]] === where[1]) : read(p)); subs.add(f); f(); return () => subs.delete(f); },
  };
  function seed() {
    const day = 864e5, now = Date.now();
    const iso = t => new Date(t).toLocaleDateString('en-CA');
    const docs = {
      'admins/coach2': { role: 'coach' },
      'coaches/coach': { name: 'Taif Saleh James', bio: 'المدرب الرئيسي' },
      'coaches/coach2': { name: 'مدرب تجريبي', bio: 'لياقة عامة' },
      'trainees/demo1': { coachId: 'coach', name: 'متدرب تجريبي', phone: '07700000000', age: 27, gender: 'ذكر', height: 178, startWeight: 91, weight: 86, targetWeight: 82, goal: 'خسارة الدهون', level: 'متوسط', days: 4, injuries: '', createdAt: now - 80 * day, lastMsg: 'كابتن، خلصت تمرين اليوم', lastMsgAt: now - 36e5, unreadCoach: 1, unreadTrainee: 0 },
      'trainees/demo1/messages/a': { from: 'coach', text: 'أهلاً بك! خطتك جاهزة، بالتوفيق 💪', at: now - 2 * day },
      'trainees/demo1/messages/b': { from: 'trainee', text: 'كابتن، خلصت تمرين اليوم', at: now - 36e5 },
      'trainees/demo1/plan/membership': { start: iso(now - 25 * day), end: iso(now + 5 * day), fee: '50,000 د.ع' },
      'trainees/demo1/plan/current': {
        workout: {
          0: { title: 'صدر + ترايسبس', items: 'بنش برس مستوي | 4 | 10\nبنش مائل بالدمبل | 3 | 12\nتفتيح كيبل | 3 | 15\nترايسبس حبل | 4 | 12' },
          1: { title: 'ظهر + بايسبس', items: 'سحب أمامي | 4 | 10\nتجديف بالبار | 4 | 10\nسحب أرضي | 3 | 12\nبايسبس بالبار | 3 | 12' },
          2: { title: 'أرجل', items: 'سكوات | 4 | 10\nمكبس أرجل | 4 | 12\nتمديد أرجل | 3 | 15\nثني أرجل | 3 | 12' },
          3: { title: 'أكتاف + بطن', items: 'ضغط أكتاف دمبل | 4 | 10\nرفرفة جانبية | 4 | 15\nكرنش | 3 | 20\nبلانك | 3 | 45 ثانية' },
        },
        calories: 1850, protein: 160, carbs: 170, fat: 55,
        meals: 'الفطور: 3 بيضات + شوفان + موزة\nالغداء: 200غ صدر دجاج + رز + سلطة\nقبل التمرين: تمر + قهوة\nالعشاء: تونة أو لبن + خضار',
      },
    };
    [[75, 91, 98], [55, 89, 96], [35, 88, 94], [15, 87, 93], [1, 86, 91]].forEach(([ago, weight, waist], i) =>
      docs['trainees/demo1/logs/l' + i] = { date: iso(now - ago * day), weight, waist, chest: 104 + i * .5, arm: 36 + i * .4 });
    const s = { docs }; mem = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
    return s;
  }
}

export const createStore = () => isDemo ? Promise.resolve(demoStore()) : firebaseStore();
