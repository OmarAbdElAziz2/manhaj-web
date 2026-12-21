# منهاج — الدليل الكامل

الدليل المنشور داخل المنصة: https://omarabdelaziz2.github.io/manhaj-web/docs/

- **الواجهة (لوحات التحكم):** https://omarabdelaziz2.github.io/manhaj-web/ (Next.js تصدير ثابت على GitHub Pages)
- **السيرفر والمواقع العامة:** https://manhaj-eta.vercel.app (Next.js + MongoDB على Vercel، SSR للـSEO)
- **دليل الأكاديميات:** https://manhaj-eta.vercel.app/directory

## الأدوار
مدرس/صاحب منصة · طالب · ولي أمر · أدمن منصة · زائر. جلسة واحدة = دور واحد، والسيرفر بيرفض أي مسار مش من دورك.

## المسارات الأساسية
| الحاجة | المسار |
|---|---|
| تسجيل مدرس | /start/ |
| باب المدرسين | /auth/ |
| باب الطلبة لأكاديمية | /s/?t=<slug> |
| لوحة المدرس | /dashboard/ |
| محرر الموقع | /dashboard/site/ |
| باني الكورسات | /dashboard/builder/ |
| أكواد الدخول | /dashboard/access-codes/ |
| الحصص المباشرة | /dashboard/meetings/ · /meet/ |
| الباقة | /dashboard/subscription/ |
| بوابة ولي الأمر | /parent/ |
| مساحة الطالب | /learn/ |
| أدمن المنصة | /admin/ |
| الموقع العام لأكاديمية | /s/<slug> (SSR) |
| دليل الأكاديميات | /directory (SSR) |

## الـAPI
الأساس: `https://manhaj-eta.vercel.app/api/v1` — توثيق بـ`Authorization: Bearer <token>`.

`auth/*` · `tenant` · `provider` · `site` · `site/publish` · `site/unpublish` · `subscription` · `subscription/activate` · `subscription/cancel` · `courses` · `courses/:id/builder` · `students` · `exams` · `exams/:id/publish` · `tutor/*` · `assignments` · `meetings` · `meetings/:id/join` · `access-codes` · `access/redeem` · `parents/*` · `directory` · `admin/*`

## القواعد المحفوظة
- مفيش نشر بدون باقة مفعّلة (موقع أو كورس) — السيرفر بيرفض بـ`SUBSCRIPTION_REQUIRED`.
- الباقة المجانية بالكامل، بدون كارت. الانتهاء = أوفلاين + أرشفة، مش حذف.
- القوالب تختلف في اللون والخط والواجهة، والتخطيط واحد، فتغييرها مش بيضيّع المحتوى.
- أكواد الدخول: كود واحد يفتح كورس/كورسات/الكل، بصلاحية وحد استخدامات، وبيتقفل في أي وقت.
