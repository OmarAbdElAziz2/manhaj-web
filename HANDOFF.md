> **مكان الملف:** النسخة الرسمية في `HANDOFF.md` في جذر ريبو `OmarAbdElAziz2/manhaj-web` (مش جوه `docs/` لأن الـworkflow بيعمل `rm -rf docs` كل بناء).
> **آخر sha للويب:** `670477d4` · **آخر sha للـAPI على main (مش منشور):** `b3f1792` · **آخر sha منشور فعليًا على الـAPI:** `9353034`.

# منهاج — ملف تسليم الوكيل الجاي

آخر تحديث: 22 ديسمبر 2026، 9:28 م (EET). الوكيل اللي كتب الملف ده انتهت صلاحيته 11:20 م، فكل اللي تحت هو الحالة الحقيقية على main وقتها.

## قواعد الإنتاج (من الأب/ main — إلزامية، صفر استثناءات)
1. **ممنوع تسجيل الدخول لحساب GitHub الشخصي أو إنشاء توكنات.** لو محتاج push، بلّغ الأب (main) وهو هيجيب التوكن.
2. **ممنوع أي سكريبت بيمسح أو يعدّل بيانات على الإنتاج من غير dry-run الأول** يطبع إيه اللي هيتمسح/يتعدّل بالظبط، والنتيجة بتتراجع قبل التنفيذ الفعلي. الـdry-run بياخد ثانية، مفيش أعذار سرعة.
3. **أي ترجمة لنصوص جاية من السيرفر تتحل في الـAPI نفسه** (زي `nameEn/descEn` في كتالوج الأدوات) **أو بخريطة ترجمة وقت القراءة في الـAPI** (زي أسماء الباقات والقوالب) **أو بمترجم نظام في الويب** (زي `systemTextLabel` في `lib/format.ts` للقوالب المولّدة: شراء — X · قسط N من M · شحن محفظة). **مش هاردكود** ومش نسخ نص عربي جوه كومبوننت.
4. **الأسعار وأسماء الكورسات والطلاب والمدرسين والأكاديميات والنصوص اللي المدرس كتبها بنفسه = بيانات.** متترجمهاش ومتلمسهاش.
5. مفاتيح الدفع live **مقفولة** والوضع الافتراضي test. مفيش حاجة بتتحسب «مدفوع» إلا بتأكيد موقّع (HMAC) من بوابة دفع.
6. متلمسش أكاديمية `demo233353` ولا تصفّر باسوردات.

## البنية والنشر
- **الويب**: https://omarabdelaziz2.github.io/manhaj-web/ — Next.js static export. كل push على main في `OmarAbdElAziz2/manhaj-web` بيشغّل `.github/workflows/build-docs.yml` → `docs/` → GitHub Pages. **مفيش كوتة** على ده.
- **الـAPI**: https://manhaj-eta.vercel.app — `OmarAbdElAziz2/manhaj-api` على Vercel (projectId `prj_xX8yDuUJNCDhf9om06eLYktN9F9Y`، teamId `team_j5uxeK3ApF2ibaYdrhOK1tg1`).
- **نشر الـAPI**: dispatch لـ`deploy-api.yml` على ref main، أو push على main. **حصة Hobby = 100 deployment في اليوم**، بتترجع 00:00 UTC = **2:00 ص بتوقيت القاهرة**. لما تخلص، خطوة `Deploy prebuilt` بتفشل بالكود `api-deployments-free-per-day` (اتأكدنا من اللوج). البيلد نفسه بينجح، فالرفض بيحصل عند إنشاء الـdeployment ومش بيظهر deployment فاشل في القايمة.
- **الحكم على النشر** من `GET https://api.vercel.com/v6/deployments?projectId=…&teamId=…` (لازم `READY` وعلى نفس sha) و`GET /api/v1/health`، **مش** من لون الـrun.
- الـweb `/version.json` بيقول الـsha المنشور — أي تقرير لازم يذكر الـsha اللي اللقطة اتاخدت عليه.

### نمط الـpush (الريموت محمي — متغيّرش الريموت)
```
cd /tmp/manhaj-web            # أو /tmp/manhaj-api
git add -A web-src && git commit -m "..."
T=$(cat /workspace/manhaj-secrets/gh_token)
git fetch "https://x:$T@github.com/OmarAbdElAziz2/manhaj-web.git" main
git reset --hard FETCH_HEAD          # فيه commit بوت «docs: auto build» بييجي بعد كل push
git cherry-pick <sha-الكوميت-بتاعك>
git push "https://x:$T@github.com/OmarAbdElAziz2/manhaj-web.git" HEAD:main
```

## التوكنات والأسرار (`/workspace/manhaj-secrets/`)
- `gh_token` — توكن بسكوب `repo` (مش بيعدّل `.github/workflows`).
- `vercel_token`, `project.json` (projectId/orgId), `deploy_hook_url`, `adminkey.txt`.
- الـvault فيه عنصر «GitHub — Manhaj deploy token» (repo + workflow). `tools vault write-file` بيرجّع `sandbox_not_allowed` ومحتاج موافقة صاحب الحساب على `approval_url`.
- حسابات الاختبار: مدرس `qavisual@test.dev`/`pass1234` · طلاب `qastu1..3@test.dev`/`pass1234` · ولي أمر `parent2@test.dev`/`pass1234` · أدمن `admin@manhaj.app`/`Admin!2345`.

## نظام الترجمة (i18n) — إزاي بيشتغل
- المزوّد: `lib/i18n/provider.tsx` — بيحفظ اللغة في `localStorage["mh_locale"]`، بيضبط `document.documentElement.lang/dir`، **وبيضبط `document.title` بلغة الواجهة على كل الصفحات**.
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
- `systemTextLabel(text, locale)` — بيترجم **الجمل والقوالب اللي مولّدها السيرفر**: `شراء — X` · `اشتراك X — شهري/سنوي` · `شراء أداة — X` · `قسط N من M` · `رصيد إحالة X` · `شحن محفظة/المحفظة` · `مرتجع شحن` · أنواع الدفتر (بيع/عمولة/تحويل/مرتجع/تسوية) · `مستخدم` → User. أي اسم مش معروف بيرجع زي ما هو.
- `currencyLabel()` / `moneyLabel()` — العملة حسب اللغة (`ج.م` ↔ `EGP`). **متكتبش رمز العملة بإيدك** في أي كومبوننت.
- `percent()` — `٪` في AR و`%` في EN.
- `durationLabel()` — وحدات الوقت حسب اللغة.
- `priceLabel(course, locale)` في `lib/course.ts` — سعر الكورس (الجنيه بيتحول EGP في EN).
- خرائط الحالة: `PAYMENT_STATUS_LABEL` + `PAYMENT_STATUS_LABEL_EN`، `LEDGER_TYPE_LABEL` + `LEDGER_TYPE_LABEL_EN`، `ENROLLMENT_STATUS_LABEL` … الصفحات بتختار حسب اللغة.
- `num()`/`arDate()`/`arDateTime()` بتقرا اللغة من `currentLocale()` جوه الملف نفسه.

### خرايط وقت القراءة في الـAPI (مش تعديل داتابيز)
- `lib/features.ts`: `planNameEn(p)` — الباقة المجانية→Free plan · المحترف→Professional plan · الأساسية→Basic plan · المركز→Centre plan · المؤسسية→Enterprise plan، وأي اسم مش في الخريطة يقع على العربي.
- `lib/certificates.ts`: `templateNameEn(name, style)` — أشكال الشهادات (كلاسيكي/مودرن/أطفال/ذهبي/بسيط/قرآن) + عناوين القوالب (شهادة إتمام/حضور/تفوق/شكر/مشاركة/جديدة).
- `lib/tools.ts`: كتالوج الأدوات بيرجّع `nameEn/descEn` من `TOOL_META`.
- `lib/api-parent.ts` + `lib/parent-report.ts`: التنبيهات بترجع `textEn`، والمقارنة `labelEn`، والتوصيات `recommendationsEn`.
- `lib/api-payments.ts`: `modeLabelEn` لإعدادات الدفع. `lib/memory.ts`: `userNameEn` لسجل التغييرات.

## الحالة الحالية للترجمة
**وضع EN إنجليزي بالكامل** في: الداشبورد كلها (students · money · site · builder · exams · assignments · meetings · contests · settings · questions · access-codes · subscription · parents · mastery · themes · team · course · exam · certificates · tools وكل أدواتها · memory)، ولوحة الأدمن كلها (بما فيها السايدبار والعنوان)، و/parent و/me، ومسار الطالب (/learn · lesson · exam · ask · assignments · meetings · mastery)، والصفحات العامة (الرئيسية · /plans · /start · /contests · /s storefront · /course · /pay · /verify · /meet · /docs · 404 · /status · /teacher).

**البيانات المتعمّدة اللي بتفضل عربي في وضع EN** (سلوك مقصود، متلمسهاش): أسماء الطلاب والمدرسين والأكاديميات، عناوين الكورسات والدروس، الأسعار كأرقام، النصوص اللي المدرس كتبها في موقعه، وأي اسم قالب/باقة/أداة مش موجود في خرايط الترجمة.

**تصحيح مهم:** بلوك الجلسات في `/dashboard/settings` كان متسجل هنا إنه «خلص» وده كان **غلط** — الـQA قاسه على بيلد أقدم في الأول. اللي كان لسه عربي فيه: «نشطة» في الكارت وفي كل صف، جملة «حسابك بيسمح بـ N جلسات متزامنة…»، جملة «لو جهاز طالب ضاع أو حسابه اتسرّب…»، وزر «أنهِ كل الجلسات» + رسائل الصفحة (حفظ الإعدادات/الهوية/اللوجو كبير/الجلسة اتلغت). **اتصلح كله في `e87a5d99`.** الدرس: متثقش في «خلص» مسجّل قبل كده؛ الملف بيتقرا ويتراجع سطر سطر.

**اللي فاضل** (كان لسه مفتوح وقت التسليم): نشر الـAPI للكوميتين `b12df69` و`b22616e` بعد 2 ص (وكيل مجدول اسمه agent-01MAFKJYS569X70MC475EQ516G بيعملها)، وأي بند يطلعه مسح الـQA.

## آخر تعديلات وظيفية (22 ديسمبر، 10:15 م — بعد إقفال الترجمة)
- **`PATCH /profile` و`PUT /profile` اتعملوا** (API `b3f1792`، مش منشورين بعد): `updateMyProfile` في `lib/api-core.ts` — بيعدّل الاسم/الموبايل، وبيغيّر الباسورد بشرط الباسورد الحالي (`verifyPassword` + `hashPassword`)، وبيحدّث سجل الطالب (الاسم/الصف/الموبايل) عشان التقارير. المسار في `app/api/v1/[...path]/route.ts`.
- **نسبة تقدم الطالب بتتحسب تاني لما دروس الكورس تتغير**: ملف جديد `lib/progress.ts` فيه `recalcCourseProgress(course)` — بتتنادى بعد `addNode`/`deleteNode`/`duplicate` في `lib/api-builder.ts` وبعد إضافة درس من `/courses/:id/lessons` في `lib/api-core.ts`. قبل كده النسبة كانت مخزّنة وبتتحسب وقت إكمال الدرس بس، فطالب كان 2 من 3 ولسه شايف 100%.
- **حالة «مدفوع» في جداول الفواتير** بقت تمر على `PAYMENT_STATUS_LABEL_EN` في /me و/dashboard/money و/plans (ويب `670477d4`).

**ملاحظة نشر:** كل تعديلات الـAPI من `b12df69` لـ`b3f1792` **على main ومش منشورة** بسبب حصة Vercel. أي بند في الـAPI (زي `PATCH /profile`) مش هيتأكد لايف قبل النشر بعد 2 ص.

## البنود الوظيفية اللي اتصلحت النهاردة (22 ديسمبر، بعد إقفال الترجمة)
اتأكدت بدليل من الـQA/الاختبار الحقيقي:
- **إكمال الدرس بيسجّل التقدم وبيصدر شهادة** — `POST /watch` بـ`completed:true` بيرجّع `progressPct` و`certificatesIssued: 1`.
- **الشهادات والفواتير ظاهرة في /me** (كانت بتضيع بسبب مسار الـoverview).
- **`DELETE /certificates/:id`** بيرجّع 405 مع تلميح للمسار الصح بدل ما يقول 200 ويسيب الشهادة.
- **`POST /courses/:id/lessons`** بيرجّع 405 مع تلميح لـ`/builder` بدل الـno-op الصامت.
- **`/builder` بـ`{chapters, units, lessons}`** بيوجّه للـop الصح (`addNode`) و`addNode` شغال.
- **حفظ الإعدادات** بقى فيه رسالة تأكيد ظاهرة.
- **`/course`** بيعرض دروس الكورس للطالب المشترك (كان «0 درس»).
- **«مدفوع» → «Paid»** في تلات جداول فواتير (/me · /dashboard/money · /plans).
- **`PATCH/PUT /profile`** اتعملوا (`b3f1792`، مستنيين نشر).
- **`lib/progress.ts`** بيعيد حساب نسبة التقدم لما دروس الكورس تتغير (`b3f1792`، مستنيين نشر).

## اللي لسه مفتوح
1. **نشر الـAPI**: الكوميتات `b12df69` · `b22616e` · `b3f1792` على main ومش منشورة بسبب حصة Vercel (بترجع 2 ص بتوقيت القاهرة). وكيل مجدول بيعمل النشر بعد 2 ص.
2. أي بند يطلع من تحقق يوم 23.
3. البنود الوظيفية القديمة اللي تحت (حماية الميثودز · تحقق الـIDs · `GET /assignments/:id/submissions` 403 للمدرس) لسه محتاجة مراجعة.

## قايمة أعطال/شغل معروف لسه مفتوح (مش ترجمة)
- حماية الميثودز في `attendance/decks/cohorts/grades` من جوه الـhandler.
- التحقق العام من الـIDs في كل المسارات.
- `GET /assignments/:id/submissions` بيرجع 403 للمدرس صاحب الواجب.

## دروس مستفادة (بتوفر وقت)
1. سكربت باتش بيرجع MISS؟ **الملف مكتتبش خالص** — لأن السكربت بيعمل `sys.exit(1)` قبل الكتابة. دايماً اقرا سطر MISS ده بدل ما تفترض إن الشغل عدّى (حصلت مع /contests والصفحة فضلت عربي).
2. `{L("…","…")}` جوه backtick بيتطبع كنص خام للمستخدم. لو محتاج L جوه template literal اكتب `${L(...)}`.
3. تقرير الـQA ممكن يكون على بيلد أقدم — قارن الـsha من `/version.json` قبل ما «تصلّح» حاجة شغالة.
4. حقول زى `nameEn` لازم تتأكد إن الـAPI بيرجّعها فعلًا (نداء لايف)، مش بس إنها متعرّفة في الكود.
5. البيلد بيعدّي حتى لو فيه أخطاء TS في مسارات تانية (`app/directory`) — الحكم من `npm run build` exit code + `npx tsc --noEmit` مفلتر على الملف اللي عدّلته.
