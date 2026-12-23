# منهاج — ملف تسليم الوكيل الجاي

آخر تحديث: 23 ديسمبر 2026، 12:25 م (EET).

> **مكان الملف:** النسخة الرسمية في `HANDOFF.md` في جذر ريبو `OmarAbdElAziz2/manhaj-web` (مش جوه `docs/` لأن الـworkflow بيعمل `rm -rf docs` كل بناء).
>
> **الأسرار مش في الريبو.** مفيش باسوردات ولا توكنات ولا معرّفات حسابات هنا ولا في أي ملف في الريبو. حسابات الاختبار وأي مفتاح نشر موجودين في الـvault بتاع صاحب الحساب.

## قواعد الإنتاج (إلزامية، صفر استثناءات)
1. **ممنوع تسجيل الدخول لحساب GitHub الشخصي من المتصفح، وممنوع إنشاء توكنات.** لو محتاج commit، اطلب من الأب (main) — أو استخدم جلسة GitHub المسجّلة أصلًا في المتصفح السحابي لو الأب وافق على المسار ده.
2. **ممنوع أي سكريبت بيمسح أو بيعدّل بيانات على الإنتاج من غير dry-run الأول** يطبع إيه اللي هيتمسح/هيتعدّل بالظبط، والنتيجة بتتراجع قبل التنفيذ الفعلي.
3. **أي ترجمة لنصوص جاية من السيرفر تتحل في الـAPI نفسه** (زي `nameEn/descEn` في كتالوج الأدوات) **أو بخريطة ترجمة وقت القراءة في الـAPI** (زي أسماء الباقات والقوالب وعناوين الفواتير) **أو بمترجم نظام في الويب** (زي `systemTextLabel` في `lib/format.ts`). **مش هاردكود** ومش نسخ نص عربي جوه كومبوننت.
4. **الأسعار وأسماء الكورسات والطلاب والمدرسين والأكاديميات والنصوص اللي المدرس كتبها بنفسه = بيانات.** متترجمهاش ومتلمسهاش.
5. مفاتيح الدفع live **مقفولة** والوضع الافتراضي test. مفيش حاجة بتتحسب «مدفوع» إلا بتأكيد موقّع (HMAC) من بوابة دفع.
6. متلمسش أكاديمية `demo233353` ولا تصفّر باسوردات.
7. **أي عدّاد بيظهر لجمهور (طالب، ولي أمر، زائر) يعدّ المنشور بس.** أي عدّاد في لوحة المدرس يعدّ الكل.

## البنية والنشر
- **الويب**: https://omarabdelaziz2.github.io/manhaj-web/ — Next.js static export. كل push على main في `OmarAbdElAziz2/manhaj-web` بيشغّل `.github/workflows/build-docs.yml` → `docs/` → GitHub Pages. مفيش كوتة على ده.
- **الـAPI**: https://manhaj-eta.vercel.app — `OmarAbdElAziz2/manhaj-api` على Vercel. أي push على main بيفتح نشر من نفسه.
- **حصة Vercel (Hobby) = 100 deployment في اليوم**، بتترجع 00:00 UTC = **2:00 ص بتوقيت القاهرة**. لما تخلص، خطوة `Deploy prebuilt` بتفشل بالكود `api-deployments-free-per-day`؛ البيلد نفسه بينجح والرفض بيحصل عند إنشاء الـdeployment.
- **الحكم على النشر** من `GET https://api.vercel.com/v6/deployments?projectId=…&teamId=…` (لازم `READY` وعلى نفس sha) و`GET /api/v1/health`، **مش** من لون الـrun. وأسهل اختبار عملي: نداء لايف على السلوك الجديد نفسه.
- الـweb `/version.json` بيقول الـsha المنشور — أي تقرير لازم يذكر الـsha اللي اللقطة اتاخدت عليه.
- **الرفع من واجهة GitHub** (المسار اللي بيشتغل من غير توكن): صفحة `/{owner}/{repo}/upload/main/{folder}` بترفع نسخة كاملة من الملف وبتعمل commit على main. ملف بنفس الاسم بيستبدل الموجود. تحذير: الرفع في مجلد فيه أقواس مربعة (`app/api/v1/[...path]`) بيعلّق في المتصفح — استخدم `middleware.ts` أو ملف تاني بدل تعديل الملف ده من الويب.

## نظام الترجمة (i18n) — إزاي بيشتغل
- المزوّد: `lib/i18n/provider.tsx` — بيحفظ اللغة في `localStorage["mh_locale"]` (القيم `ar` و`en` بس)، بيضبط `document.documentElement.lang/dir`، **وبيضبط `document.title` بلغة الواجهة على كل الصفحات**.
- النمط المعتمد في كل صفحة:
```tsx
import { useT } from "@/lib/i18n/provider";
const { locale } = useT();
const L = (a: string, e: string) => (locale === "ar" ? a : e);
... {L("عربي", "English")}
```
- للعناصر المشتركة: `label` + `labelEn` (زي سايدبار `components/AppShell.tsx` ومجموعاته `group`/`groupEn`)، و`key` + `t("…")` للنصوص اللي في قاموس الترجمة.
- **مهم:** أي صفحة بتستخدم `useT` لازم تبدأ بـ`"use client"`، وإلا `npm run build` بيفشل في الـprerender بـ`TypeError: (0 , i.N) is not a function`. دايماً شوف exit code البيلد، مش كلمة "Compiled successfully".

### مترجمات النظام في `lib/format.ts` (متكررهاش في مكان تاني)
- `systemTextLabel(text, locale)` — بيترجم الجمل والقوالب المولّدة في الويب: `شراء — X` · `اشتراك X — شهري/سنوي` · `شراء أداة — X` · `قسط N من M` · `رصيد إحالة X` · `شحن محفظة/المحفظة` · `مرتجع شحن` · أنواع الدفتر · `مستخدم` → User. أي اسم مش معروف بيرجع زي ما هو.
- `currencyLabel()` / `moneyLabel()` — العملة حسب اللغة (`ج.م` ↔ `EGP`). **متكتبش رمز العملة بإيدك**.
- `percent()` · `durationLabel()` · `priceLabel(course, locale)` في `lib/course.ts`.
- خرائط الحالة: `PAYMENT_STATUS_LABEL` + `PAYMENT_STATUS_LABEL_EN`، `LEDGER_TYPE_LABEL` + `LEDGER_TYPE_LABEL_EN`، `ENROLLMENT_STATUS_LABEL` …
- `num()`/`arDate()`/`arDateTime()` بتقرا اللغة من `currentLocale()`.

### خرائط وقت القراءة في الـAPI (مش تعديل داتابيز)
- `lib/features.ts`: `planNameEn(p)` + `FEATURES` فيها `nameEn`/`descEn`/`groupEn` لكل ميزة (٤٥ ميزة، ٦ مجموعات).
- `lib/certificates.ts`: `templateNameEn(name, style)`.
- `lib/tools.ts`: كتالوج الأدوات بيرجّع `nameEn/descEn` من `TOOL_META`.
- `lib/text-en.ts`: `invoiceTitleEn(title)` — عنوان الفاتورة/حركة الدفتر بالإنجليزي (`قسط N من M` · `شحن المحفظة` · `شراء — X` · `اشتراك <باقة> — شهري/سنوي` …). `listInvoices` بيرجّع `titleEn` جنب `title`.
- `lib/api-parent.ts` + `lib/parent-report.ts`: `textEn`/`labelEn`/`recommendationsEn`. `lib/api-payments.ts`: `modeLabelEn`. `lib/memory.ts`: `userNameEn`.

## حماية الميثودات
`middleware.ts` في جذر `manhaj-api` (matcher `/api/v1/:path*`) بيفرض الميثودات المسموحة على المسارات العامة:
`team` `directory` `features` `home` `tools` `payments` `sessions` `wallet` = GET ·
`certificate-templates` `decks` `cohorts` `attendance` `grades` = GET+POST · `parent-records` = GET.
أي ميثود تانية بترجع **405** مع هيدر `Allow` قبل ما توصل لأي handler. `OPTIONS`/`HEAD` بيعدّوا.

## الحالة الحالية للترجمة
**وضع EN إنجليزي بالكامل** في: الداشبورد كلها، لوحة الأدمن كلها (بما فيها مصفوفة الميزات والاشتراكات والفواتير)، `/parent` و`/me`، مسار الطالب، والصفحات العامة.

**البيانات المتعمّدة اللي بتفضل عربي في وضع EN** (سلوك مقصود): أسماء الطلاب والمدرسين والأكاديميات، عناوين الكورسات والدروس، الأسعار كأرقام، النصوص اللي المدرس كتبها، وأي اسم قالب/باقة/أداة مش موجود في خرايط الترجمة.

## دروس مستفادة (بتوفر وقت)
1. سكربت باتش بيرجع MISS؟ **الملف مكتتبش خالص** — اقرا سطر MISS بدل ما تفترض إن الشغل عدّى.
2. `{L("…","…")}` جوه backtick بيتطبع كنص خام. لو محتاج L جوه template literal اكتب `${L(...)}`.
3. تقرير الـQA ممكن يكون على بيلد أقدم — قارن الـsha من `/version.json` قبل ما «تصلّح» حاجة شغالة.
4. حقول زي `nameEn` لازم تتأكد إن الـAPI بيرجّعها فعلًا (نداء لايف)، مش بس إنها متعرّفة في الكود.
5. البيلد بيعدّي حتى لو فيه أخطاء TS قديمة في `node_modules`/أنواع mongoose — الحكم من `npm run build` exit code، وافلتر `npx tsc --noEmit` على الملفات اللي عدّلتها.
6. ردود GitHub على الـCDN (`raw.githubusercontent`) ممكن تكون متأخرة دقايق — التأكد الصح من `api.github.com/repos/.../contents/...?ref=<sha>` أو من السلوك اللايف.

## اللي لسه مفتوح
- مراجعة أمان: أي سر كان مكتوب في الريبو لازم يتغيّر من عند صاحبه، والتاريخ ينضّف (`git filter-repo` + force-push) أو الريبو يتحوّل private.
- البنود الوظيفية القديمة: تحقق الـIDs العام في المسارات.
