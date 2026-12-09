# مدربي | MODARREBI
تطبيق متابعة مشتركي الجيم — **Taif Saleh James**

## ماذا يفعل
- **المتدرب:** يثبّت التطبيق، ينشئ حساباً، يرسل معلوماته إلى المدرب، يتابع تمارينه وتغذيته، يسجل قياساته وصوره، ويدردش مع المدرب داخل التطبيق.
- **المدرب:** قائمة المشتركين، معلوماتهم، برنامج التمارين والتغذية لكل واحد، الاشتراك وتاريخ انتهائه، التقرير الشهري، والدردشة.

> حتى تربط Firebase (الخطوة 1) يعمل التطبيق في **وضع تجريبي** ولا تنتقل البيانات بين الهواتف.

## 1) ربط قاعدة البيانات (Firebase - الخطة المجانية Spark)
1. افتح https://console.firebase.google.com وأنشئ مشروعاً.
2. **Authentication** ← Sign-in method ← فعّل **Email/Password**.
3. **Firestore Database** ← Create database (وضع production) واختر منطقة قريبة.
4. في تبويب **Rules** الصق محتوى ملف `firestore.rules` ثم **Publish**.
5. **Project settings** ← Your apps ← أيقونة الويب `</>` ← انسخ `firebaseConfig`.
6. ضعه في `www/config.js` بدل `null`.

## 2) الرفع على GitHub
1. أنشئ مستودعاً جديداً (Public) باسم `modarrebi`.
2. ارفع **كل محتويات** هذا المجلد، بما فيها المجلد المخفي `.github` (يفضّل من الحاسوب):
```bash
git init -b main
git add .
git commit -m "Modarrebi"
git remote add origin https://github.com/USERNAME/modarrebi.git
git push -u origin main
```
3. **Settings ← Pages ← Source: GitHub Actions**.
4. **Settings ← Actions ← General ← Workflow permissions: Read and write**.
5. من تبويب **Actions** أعد تشغيل "Publish web app" إن فشل أول مرة.
6. في Firebase: Authentication ← Settings ← Authorized domains ← أضف `USERNAME.github.io`.

رابط التطبيق: `https://USERNAME.github.io/modarrebi/` — أرسله للمشتركين.

## 3) تفعيل حسابك كمدرب (مرة واحدة)
1. افتح التطبيق ← "مشترك جديد" ← أنشئ حسابك.
2. من شاشة المعلومات اضغط "أنا المدرب" وانسخ الـ UID.
3. في Firestore: Start collection ← الاسم `admins` ← Document ID = الـ UID ← أضف حقلاً مثل `role: "coach"`.
4. أعد فتح التطبيق: تظهر لوحة المدرب.

## 4) التثبيت على الهواتف
- **أندرويد (APK):** بعد نجاح "Build Android APK" تجده في **Releases** باسم `modarrebi.apk`.
- **أندرويد / آيفون من الرابط:** "إضافة إلى الشاشة الرئيسية" (في آيفون عبر Safari).
- **آيفون كتطبيق أصلي (IPA / App Store):** يتطلب حاسوب Mac وXcode وحساب Apple Developer مدفوع (99$ سنوياً):
```bash
npm install && npx cap add ios && npx cap sync ios && npx cap open ios
```
استخدم `resources/icon-1024.png` أيقونةً للتطبيق في Xcode.

## تحديثات APK (اختياري)
ملف APK هنا نسخة debug للتوزيع المباشر، وليس للنشر في Google Play. لتثبيت التحديثات فوق القديمة أنشئ مفتاحاً ثابتاً مرة واحدة:
```bash
keytool -genkeypair -keystore debug.keystore -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
base64 -w0 debug.keystore
```
وضع الناتج في Settings ← Secrets and variables ← Actions باسم `ANDROID_KEYSTORE_BASE64`. لا ترفع ملف المفتاح إلى المستودع.

## العمل بدون إنترنت (Online + Offline)
- افتح التطبيق **مرة واحدة مع الإنترنت** ليحفظ ملفاته ومكتبة Firebase على الجهاز؛ بعدها يفتح بدون إنترنت (متصفح، PWA، أو APK).
- بدون إنترنت يستطيع المتدرب تسجيل التمارين والقياسات وتعديل ملفه وإرسال الرسائل: تُحفظ على الجهاز وتُرفع **تلقائياً** عند عودة الاتصال، حتى لو أُغلق التطبيق قبلها.
- شريط أسفل الشاشة يوضح الحالة: «بدون إنترنت» ← «جارٍ رفع بياناتك» ← «تمت المزامنة».
- الدخول يبقى محفوظاً، ويُحفظ دور المدرب على الجهاز فلا تتحول لوحته إلى واجهة متدرب عند انقطاع الإنترنت.
- تسجيل حساب جديد وأول دخول يحتاجان إنترنت. عند تغيير نسخة Firebase في `store.js` غيّر `FIREBASE_VERSION` في `sw.js` أيضاً.

## تمارين السوبر سيت
- المدرب: في تبويب «التمارين» لكل يوم اضغط «＋ إضافة سوبر سيت» واختر تمرينين (أو ثلاثة للتراي سيت) مع المجموعات والتكرارات. أو اكتب يدوياً: ابدأ السطر بعلامة `+` ليُنفَّذ مع التمرين الذي قبله.
```
بنش برس مستوي | 4 | 10
+ تفتيح كيبل | 4 | 12
```
- المتدرب: تظهر المجموعة داخل إطار «⚡ سوبر سيت» بتمارين مرقّمة (أ، ب)، وكل تمرين يُعلَّم منفرداً. البرامج القديمة تعمل كما هي.

## حدود النسخة الحالية
- لا توجد إشعارات خارج التطبيق؛ تظهر الرسائل الجديدة عند فتحه.
- الصور تُصغّر وتحفظ داخل Firestore؛ راقب حدود الخطة المجانية.
- بيانات المشتركين شخصية وصحية: لا تشارك حساب المدرب.
- إعدادات `firebaseConfig` ليست سرية بطبيعتها؛ الحماية تأتي من قواعد Firestore.
