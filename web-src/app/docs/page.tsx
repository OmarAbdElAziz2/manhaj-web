"use client";

import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Card } from "@/components/ui";

const API = "https://manhaj-eta.vercel.app";

type Block = { id: string; title: string; items: { h: string; p: string; link?: { href: string; label: string } }[] };

const SECTIONS: Block[] = [
  {
    id: "start",
    title: "١. البداية والأدوار",
    items: [
      { h: "الدخول من الباب الصح", p: "الموقع الرئيسي (منهاج) = باب المدرسين وأصحاب المنصات. موقع أي أكاديمية على /s/اسم-الأكاديمية = باب طلبتها وأولياء أمورهم. الجلسة الواحدة بدور واحد: لو حاولت تفتح صفحة دور تاني، النظام بيرفض ويقولك الخروج الأول — وده مطبّق على السيرفر كمان، مش على الشاشة بس.", link: { href: "/auth/", label: "باب المدرسين" } },
      { h: "الأدوار الخمسة", p: "مدرس/صاحب منصة، طالب، ولي أمر، أدمن منصة، وزائر. كل دور له صفحاته وواجهته، والزائر يشوف الدليل والمواقع المنشورة بس." },
      { h: "أنواع المزوّدين", p: "مدرس، صانع كورسات، سنتر أو أكاديمية، مدرب مهارات، مدرس لغة، محاضر جامعي، مدرب شهادات. بتختار نوعك وقت التسجيل، وبيظهر في دليل المنصة." },
    ],
  },
  {
    id: "signup",
    title: "٢. تسجيل مدرس جديد (٥ خطوات)",
    items: [
      { h: "١) الحساب", p: "الاسم، الموبايل، الإيميل، الباسورد، ونوع المزوّد. الإيميل هو مفتاح الدخول." },
      { h: "٢) الباقة", p: "الباقة المجانية — من غير كارت ومن غير أي تحصيل. الباقات المدفوعة ظاهرة كـ«قريبًا» ومش قابلة للاختيار، عشان مفيش حاجة وهمية." },
      { h: "٣) بيانات الأكاديمية", p: "الاسم، الرابط (slug)، المدينة، المواد (قائمة متعددة) والمراحل (ابتدائي ١-٦، إعدادي ١-٣، ثانوي ١-٣، جامعي، كبار)." },
      { h: "٤) القالب", p: "ستة قوالب: نور، ليل، مدرسة، مركز، سوق، أقلام. الاختلاف في اللون والخط وشكل الواجهة، والتخطيط واحد — فتغيير القالب بعدين مش بيضيّع محتواك." },
      { h: "٥) البراند والمراجعة", p: "لون البراند ولون التمييز والشعار، وبعدها الحساب بيتعمل والقالب بيتطبق والموقع بيتنشر على طول لو الباقة مفعّلة.", link: { href: "/start/", label: "ابدأ التسجيل" } },
    ],
  },
  {
    id: "site",
    title: "٣. محرر الموقع",
    items: [
      { h: "الأقسام", p: "عشرة أنواع أقسام: الواجهة، أرقام تثق فيها، التصنيفات، الكورسات، عن المدرس، آراء الطلاب، أسئلة متكررة، مقالات، دعوة للتسجيل، نشرة بريدية. تضيف وتشيل وترتّب (فوق/تحت) وتخفي وتظهر، وتعدّل نصوص وصور كل قسم." },
      { h: "الهوية", p: "لون البراند ولون التمييز والشعار ونص اللوجو وصورة الواجهة — بتتطبق على الموقع المنشور بضغطة." },
      { h: "SEO", p: "عنوان الصفحة، الوصف، صورة المشاركة، والرابط الأساسي. الموقع بيطلع بـSSR على السيرفر: title و description و OG و canonical و structured data (Organization + Course + Breadcrumb) وخريطة موقع sitemap.xml و robots.txt." },
      { h: "النشر والتراجع", p: "بتشتغل على مسودة، والطلاب بيشوفوا آخر نسخة منشورة بس. زرار «نشر التعديلات» يثبّت النسخة، و«تراجع لآخر نسخة منشورة» يرجّعك. مؤشر بيقولك فيه تعديلات مش منشورة.", link: { href: "/dashboard/site/", label: "محرر الموقع" } },
    ],
  },
  {
    id: "builder",
    title: "٤. باني الكورسات",
    items: [
      { h: "الهيكل", p: "كورس ← أبواب (chapters) ← وحدات (units) ← دروس (lessons). تضيف وترتّب وتنقل وتكرّر وتحذف من الشجرة، وكل تعديل بيتحفظ تلقائيًا." },
      { h: "أنواع الدروس", p: "فيديو، PDF، نص، واختبار. لكل درس مدة، معاينة مجانية، حالة نشر، وقاعدة إتمام." },
      { h: "السعر والعروض", p: "السعر والعملة، خصم بنسبة، كوبونات، حد أقصى للطلاب، تاريخ بداية ونهاية، شهادة عند الإتمام، ظهور الكورس (عام/برابط)، والتسريب التدريجي (drip) لكل وحدة." },
      { h: "النشر", p: "الكورس مش بيظهر للطلاب غير لما تنشره — والنشر نفسه محتاج باقة مفعّلة، نفس شرط نشر الموقع.", link: { href: "/dashboard/builder/", label: "باني الكورسات" } },
    ],
  },
  {
    id: "codes",
    title: "٥. أكواد الدخول",
    items: [
      { h: "إيه هي", p: "كود بتعمله بنفسك، بيخلّي الطالب يدخل على كورس أو كورسات أو كل الكورسات من غير تسجيل. النظام بيعمل حساب الطالب من الكود على طول." },
      { h: "التحكم", p: "تحدد الكود بيفتح إيه، ومدة صلاحيته، وحد أقصى لعدد الاستخدامات، واسم أو ملاحظة. الكود عشوائي وغير قابل للتخمين، وبيتقفل في أي وقت." },
      { h: "المشاركة", p: "لينك جاهز للنسخ يودّي الطالب على صفحة الكود في موقعك مباشرة.", link: { href: "/dashboard/access-codes/", label: "أكواد الدخول" } },
    ],
  },
  {
    id: "teach",
    title: "٦. التدريس والمتابعة",
    items: [
      { h: "اسأل المعلم", p: "الطالب يسأل سؤال على درس، والمدرس يجاوب أو يستبعد من لوحة «أسئلة الطلاب»." },
      { h: "الواجبات", p: "المدرس يعمل واجب على كورس، الطالب يسلّم، والمدرس يصحّح ويكتب درجة وملاحظة." },
      { h: "الحصص المباشرة", p: "المدرس يعمل حصة بوقت ولينك، والطالب يدخل من «حصصي». الغرفة داخل المنصة (Jitsi مدمج) — بدون حساب خارجي، والمزوّد قابل للتغيير من مكان واحد." },
      { h: "الامتحانات", p: "امتحانات على مستوى الدرس أو الكورس، بتصحيح آلي، ونشر النتيجة للطالب." },
    ],
  },
  {
    id: "parent",
    title: "٧. بوابة ولي الأمر",
    items: [
      { h: "الدخول", p: "ولي الأمر بيدخل من نفس باب الطلبة (موقع الأكاديمية)، بكود دعوة بيطلعه الطالب من مساحته. ولي الأمر بيشوف ابنه/بنتها بس — مفيش أي طالب تاني." },
      { h: "اللي بيشوفه", p: "التقدّم في كل كورس، الدرجات، الواجبات، الحضور، الامتحانات الجاية، حالة المدفوعات، الشهادات، وملاحظات المدرس، وتقرير أسبوعي جاهز للطباعة." },
      { h: "تنبيهات", p: "تنبيه هبوط الدرجات ونسبة الحضور، مع ملخص أسبوعي.", link: { href: "/parent/", label: "بوابة ولي الأمر" } },
    ],
  },
  {
    id: "gate",
    title: "٨. الباقة وبوابة النشر",
    items: [
      { h: "الشرط", p: "مفيش نشر بدون باقة مفعّلة — لا للموقع ولا للكورسات. السيرفر بيرفض النشر بكود SUBSCRIPTION_REQUIRED، مش الشاشة بس." },
      { h: "العدّاد", p: "العدّاد من أول يوم. تنبيه قبل ١٠ أيام من الانتهاء في لوحة التحكم وفي صفحة الباقة." },
      { h: "بعد الانتهاء", p: "الموقع بيتحوّل أوفلاين والكورسات بتقف، والبيانات كلها محفوظة. الأرشفة مش حذف: تفعّل الباقة تاني وكل حاجة ترجع زي ما هي.", link: { href: "/dashboard/subscription/", label: "الباقة" } },
    ],
  },
  {
    id: "admin",
    title: "٩. أدمن المنصة",
    items: [
      { h: "مركز التحكم", p: "إحصائيات المنصة، الطلاب والمدرسين، الإيرادات، وتعديل حالة أي مستأجر (نشط/موقوف/مؤرشف) أو أي مستخدم." },
      { h: "الإشراف", p: "الأدمن بيشوف كل الأكاديميات وكورساتها، ويقدر يوقف أو يأرشف، ويرجّع الحساب.", link: { href: "/admin/", label: "مركز التحكم" } },
    ],
  },
  {
    id: "public",
    title: "١٠. الموقع العام والدليل",
    items: [
      { h: "دليل الأكاديميات", p: "كل المزوّدين المنشورين في مكان واحد، بفلترة بالنوع والمرحلة والمادة والبحث بالاسم أو المدينة. كل كارت بيودّي على موقع الأكاديمية.", link: { href: `${API}/directory`, label: "الدليل" } },
      { h: "موقع الأكاديمية", p: "صفحة عامة على /s/اسم-الأكاديمية بـSSR كامل، فيها الكورسات وصفحة كل كورس، وشهادة ومشاركة على السوشيال.", link: { href: `${API}/s/demo233353`, label: "مثال حي" } },
    ],
  },
  {
    id: "api",
    title: "١١. الـAPI",
    items: [
      { h: "الأساس", p: `${API}/api/v1 — كل النداءات بترجع {ok, ...} أو {ok:false, error, hint}. التوثيق بـ Bearer token من الدخول.` },
      { h: "أهم المسارات", p: "auth/signup · auth/login · auth/logout · auth/session · tenant · provider · site · site/publish · site/unpublish · subscription · subscription/activate · subscription/cancel · courses · courses/:id/builder · students · exams · exams/:id/publish · tutor/my · tutor/answer · assignments · meetings · meetings/:id/join · access-codes · access/redeem · parents/invite · parents/dashboard · parents/weekly · parents/note · directory · admin/students · admin/teachers · admin/revenue · admin/tenant · admin/user" },
      { h: "الأمان", p: "كل مسار بيتحقق من الدور ومن المستأجر: المدرس مش بيشوف بيانات أكاديمية تانية، والطالب مش بيشوف كورس مش مشترك فيه غير المعاينة المجانية." },
    ],
  },
  {
    id: "deploy",
    title: "١٢. التشغيل والنشر",
    items: [
      { h: "الواجهة", p: "Next.js (تصدير ثابت) على GitHub Pages — لوحات التحكم، المحرر، الباني، الدخول. الرابط: https://omarabdelaziz2.github.io/manhaj-web/" },
      { h: "السيرفر والمواقع", p: "Next.js + MongoDB على Vercel — الـAPI وصفحات الأكاديميات العامة بـSSR (لازم SSR عشان SEO وخريطة الموقع)." },
      { h: "البيانات", p: "MongoDB بمستأجرين معزولين: Tenant · User · Student · Course · Enrollment · Exam · Attempt · Question · Assignment · Meeting · AccessCode · Parent · ParentLink." },
    ],
  },
];

export default function DocsPage() {
  return (
    <div className="pub-shell">
      <PublicHeader links={[{ href: "/start/", label: "ابدأ مجانًا" }, { href: `${API}/directory`, label: "دليل الأكاديميات" }]} cta={{ href: "/auth/", label: "دخول" }} />
      <main className="pub-main">
        <div className="page-head">
          <div>
            <h1>دليل منهاج الكامل</h1>
            <p>كل جزء في المنصة: الأدوار، التسجيل، محرر الموقع، باني الكورسات، أكواد الدخول، المتابعة، بوابة ولي الأمر، الباقة، الأدمن، والـAPI.</p>
          </div>
          <Badge tone="brand">نسخة ١</Badge>
        </div>

        <div className="grid-2" style={{ alignItems: "start" }}>
          <Card>
            <h2 className="card-title">المحتويات</h2>
            <ol className="stack-sm" style={{ marginTop: ".5rem", paddingInlineStart: "1.1rem" }}>
              {SECTIONS.map((s) => (
                <li key={s.id}><a href={`#${s.id}`} className="small">{s.title}</a></li>
              ))}
            </ol>
          </Card>
          <Card>
            <h2 className="card-title">روابط سريعة</h2>
            <div className="stack-sm" style={{ marginTop: ".5rem" }}>
              <Link href="/start/" className="small">تسجيل مدرس جديد</Link>
              <Link href="/dashboard/" className="small">لوحة تحكم المدرس</Link>
              <Link href="/dashboard/site/" className="small">محرر الموقع</Link>
              <Link href="/dashboard/builder/" className="small">باني الكورسات</Link>
              <Link href="/dashboard/access-codes/" className="small">أكواد الدخول</Link>
              <Link href="/dashboard/subscription/" className="small">الباقة والاشتراك</Link>
              <Link href="/parent/" className="small">بوابة ولي الأمر</Link>
              <Link href="/admin/" className="small">مركز تحكم المنصة</Link>
              <a href={`${API}/directory`} className="small">دليل الأكاديميات</a>
            </div>
          </Card>
        </div>

        <div className="stack" style={{ marginTop: "1rem" }}>
          {SECTIONS.map((s) => (
            <Card key={s.id} id={s.id}>
              <h2 className="card-title">{s.title}</h2>
              <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                {s.items.map((it) => (
                  <div key={it.h} className="item-edit">
                    <strong className="small">{it.h}</strong>
                    <span className="small muted">{it.p}</span>
                    {it.link && <a href={it.link.href} className="tiny" style={{ color: "var(--brand)" }}>{it.link.label} ←</a>}
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
