# manhaj-web — منهاج (Next.js 14 static export)

منصة تعليمية متعددة الأكاديميات: كل مدرس له أكاديميته وطلابه ودخوله المنفصل.

- **الموقع:** https://omarabdelaziz2.github.io/manhaj-web/
- **الـAPI:** https://manhaj-eta.vercel.app (ريبو `manhaj-api`)
- **الدليل الكامل:** `DOCS.md` في نفس الريبو — كل صفحة، كل دور، الداتا موديل، الـAPI، والنشر.

## الجديد في هذا البناء

- **باني كورسات كامل** (`/dashboard/builder`): أبواب/وحدات/دروس، سحب وإفلات، نسخ، حذف، أنواع دروس (فيديو/ملف/شرح/اختبار)، إعدادات كورس كاملة (سعر، خصم، سعة، مواعيد، شهادة، ظهور)، حفظ تلقائي.
- **اسأل المعلم** (`/learn/ask` للطالب، `/dashboard/questions` للمدرس).
- **الواجبات** (`/dashboard/assignments` + `/learn/assignments`).
- **الحصص المباشرة** (`/dashboard/meetings` + `/learn/meetings` + `/meet`) — غرفة فيديو مدمجة بلا حساب خارجي.
- **بانل المدرس** (`/dashboard`) بإحصائيات ومبيعات.
- **مركز تحكم السوبر أدمن** (`/admin`).
- **متجر الأكاديمية** (`/s/?t=<slug>`) وصفحة كورس كاملة (`/course/?id=…`).

## التطوير

```bash
cd web-src
npm ci
NEXT_PUBLIC_API_BASE=https://manhaj-eta.vercel.app \
NEXT_PUBLIC_BASE_PATH=/manhaj-web \
NEXT_PUBLIC_MEETING_DOMAIN=meet.jit.si \
npx next build
rm -rf ../docs && cp -r out ../docs && touch ../docs/.nojekyll
```

## النشر

GitHub Pages — Settings → Pages → Deploy from a branch → `main` / `/docs`.
