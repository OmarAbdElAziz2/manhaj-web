"use client";

import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Card } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

const API = "https://manhaj-eta.vercel.app";

type Block = { id: string; title: string; items: { h: string; p: string; link?: { href: string; label: string } }[] };

function sections(locale: string): Block[] {
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  return [
    {
      id: "start",
      title: L("١. البداية والأدوار", "1. Getting started and roles"),
      items: [
        {
          h: L("الدخول من الباب الصح", "Signing in at the right door"),
          p: L(
            "الموقع الرئيسي (منهاج) = باب المدرسين وأصحاب المنصات. موقع أي أكاديمية على /s/اسم-الأكاديمية = باب طلبتها وأولياء أمورهم. الجلسة الواحدة بدور واحد: لو حاولت تفتح صفحة دور تاني، النظام بيرفض ويقولك الخروج الأول — وده مطبّق على السيرفر كمان، مش على الشاشة بس.",
            "The main site (Manhaj) is the door for teachers and platform owners. An academy's site at /s/academy-name is the door for its students and their parents. One session carries one role: if you try to open another role's page, the system refuses and tells you to sign out first, and that is enforced on the server too, not only on screen."
          ),
          link: { href: "/auth/", label: L("باب المدرسين", "Teachers' door") },
        },
        {
          h: L("الأدوار الخمسة", "The five roles"),
          p: L(
            "مدرس/صاحب منصة، طالب، ولي أمر، أدمن منصة، وزائر. كل دور له صفحاته وواجهته، والزائر يشوف الدليل والمواقع المنشورة بس.",
            "Teacher or platform owner, student, parent, platform admin, and visitor. Each role has its own pages and interface, and a visitor sees only the guide and published sites."
          ),
        },
        {
          h: L("أنواع المزوّدين", "Provider types"),
          p: L(
            "مدرس، صانع كورسات، سنتر أو أكاديمية، مدرب مهارات، مدرس لغة، محاضر جامعي، مدرب شهادات. بتختار نوعك وقت التسجيل، وبيظهر في دليل المنصة.",
            "Teacher, course creator, centre or academy, skills coach, language teacher, university lecturer, certificates trainer. You pick your type at signup and it shows in the platform directory."
          ),
        },
      ],
    },
    {
      id: "signup",
      title: L("٢. تسجيل مدرس جديد (٥ خطوات)", "2. Teacher signup (5 steps)"),
      items: [
        {
          h: L("١) الحساب", "1) The account"),
          p: L(
            "الاسم، الموبايل، الإيميل، الباسورد، ونوع المزوّد. الإيميل هو مفتاح الدخول.",
            "Name, mobile, email, password and provider type. Email is the sign-in key."
          ),
        },
        {
          h: L("٢) الباقة", "2) The plan"),
          p: L(
            "الباقة المجانية — من غير كارت ومن غير أي تحصيل. الباقات المدفوعة ظاهرة كـ«قريبًا» ومش قابلة للاختيار، عشان مفيش حاجة وهمية.",
            "The free plan: no card and no charges. Paid plans show as «coming soon» and can't be picked, so nothing is fake."
          ),
        },
        {
          h: L("٣) بيانات الأكاديمية", "3) Academy details"),
          p: L(
            "الاسم، الرابط (slug)، المدينة، المواد (قائمة متعددة) والمراحل (ابتدائي ١-٦، إعدادي ١-٣، ثانوي ١-٣، جامعي، كبار).",
            "Name, link (slug), city, subjects (multi-select) and stages (primary 1-6, preparatory 1-3, secondary 1-3, university, adults)."
          ),
        },
        {
          h: L("٤) القالب", "4) The template"),
          p: L(
            "ستة قوالب: نور، ليل، مدرسة، مركز، سوق، أقلام. الاختلاف في اللون والخط وشكل الواجهة، والتخطيط واحد — فتغيير القالب بعدين مش بيضيّع محتواك.",
            "Six templates: Noor, Layl, School, Centre, Market, Aqlam. They differ in colour, font and shell shape while the layout stays the same, so changing template later doesn't lose your content."
          ),
        },
        {
          h: L("٥) البراند والمراجعة", "5) Brand and review"),
          p: L(
            "لون البراند ولون التمييز والشعار، وبعدها الحساب بيتعمل والقالب بيتطبق والموقع بيتنشر على طول لو الباقة مفعّلة.",
            "Brand colour, accent colour and logo. Then the account is created, the template applied and the site published right away if the plan is active."
          ),
          link: { href: "/start/", label: L("ابدأ التسجيل", "Start signing up") },
        },
      ],
    },
    {
      id: "site",
      title: L("٣. محرر الموقع", "3. The site editor"),
      items: [
        {
          h: L("الأقسام", "Sections"),
          p: L(
            "عشرة أنواع أقسام: الواجهة، أرقام تثق فيها، التصنيفات، الكورسات، عن المدرس، آراء الطلاب، أسئلة متكررة، مقالات، دعوة للتسجيل، نشرة بريدية. تضيف وتشيل وترتّب (فوق/تحت) وتخفي وتظهر، وتعدّل نصوص وصور كل قسم.",
            "Ten section types: hero, numbers you trust, categories, courses, about the teacher, student reviews, FAQ, articles, signup call to action, newsletter. Add, remove, reorder (up/down), hide and show, and edit each section's text and images."
          ),
        },
        {
          h: L("الهوية", "Identity"),
          p: L(
            "لون البراند ولون التمييز والشعار ونص اللوجو وصورة الواجهة — بتتطبق على الموقع المنشور بضغطة.",
            "Brand colour, accent colour, logo, logo text and hero image, applied to the published site in one click."
          ),
        },
        {
          h: L("SEO", "SEO"),
          p: L(
            "عنوان الصفحة، الوصف، صورة المشاركة، والرابط الأساسي. الموقع بيطلع بـSSR على السيرفر: title و description و OG و canonical و structured data (Organization + Course + Breadcrumb) وخريطة موقع sitemap.xml و robots.txt.",
            "Page title, description, share image and canonical link. The site renders with SSR on the server: title, description, OG, canonical, structured data (Organization + Course + Breadcrumb), plus sitemap.xml and robots.txt."
          ),
        },
        {
          h: L("النشر والتراجع", "Publishing and rollback"),
          p: L(
            "بتشتغل على مسودة، والطلاب بيشوفوا آخر نسخة منشورة بس. زرار «نشر التعديلات» يثبّت النسخة، و«تراجع لآخر نسخة منشورة» يرجّعك. مؤشر بيقولك فيه تعديلات مش منشورة.",
            "You work on a draft and students see only the last published version. «Publish changes» pins the version and «Revert to last published» takes you back. An indicator tells you when there are unpublished changes."
          ),
          link: { href: "/dashboard/site/", label: L("محرر الموقع", "Site editor") },
        },
      ],
    },
    {
      id: "builder",
      title: L("٤. باني الكورسات", "4. The course builder"),
      items: [
        {
          h: L("الهيكل", "Structure"),
          p: L(
            "كورس ← أبواب (chapters) ← وحدات (units) ← دروس (lessons). تضيف وترتّب وتنقل وتكرّر وتحذف من الشجرة، وكل تعديل بيتحفظ تلقائيًا.",
            "Course, then chapters, then units, then lessons. Add, reorder, move, duplicate and delete from the tree, and every change saves automatically."
          ),
        },
        {
          h: L("أنواع الدروس", "Lesson types"),
          p: L(
            "فيديو، PDF، نص، واختبار. لكل درس مدة، معاينة مجانية، حالة نشر، وقاعدة إتمام.",
            "Video, PDF, text and quiz. Each lesson has a duration, a free preview, a publish state and a completion rule."
          ),
        },
        {
          h: L("السعر والعروض", "Price and offers"),
          p: L(
            "السعر والعملة، خصم بنسبة، كوبونات، حد أقصى للطلاب، تاريخ بداية ونهاية، شهادة عند الإتمام، ظهور الكورس (عام/برابط)، والتسريب التدريجي (drip) لكل وحدة.",
            "Price and currency, percentage discount, coupons, a student cap, start and end dates, a certificate on completion, course visibility (public or link-only), and drip release per unit."
          ),
        },
        {
          h: L("النشر", "Publishing"),
          p: L(
            "الكورس مش بيظهر للطلاب غير لما تنشره — والنشر نفسه محتاج باقة مفعّلة، نفس شرط نشر الموقع.",
            "A course doesn't show to students until you publish it, and publishing itself needs an active plan, the same condition as publishing the site."
          ),
          link: { href: "/dashboard/builder/", label: L("باني الكورسات", "Course builder") },
        },
      ],
    },
    {
      id: "codes",
      title: L("٥. أكواد الدخول", "5. Access codes"),
      items: [
        {
          h: L("إيه هي", "What they are"),
          p: L(
            "كود بتعمله بنفسك، بيخلّي الطالب يدخل على كورس أو كورسات أو كل الكورسات من غير تسجيل. النظام بيعمل حساب الطالب من الكود على طول.",
            "A code you create yourself that lets a student into one course, several courses or all courses without signing up. The system creates the student's account from the code right away."
          ),
        },
        {
          h: L("التحكم", "Control"),
          p: L(
            "تحدد الكود بيفتح إيه، ومدة صلاحيته، وحد أقصى لعدد الاستخدامات، واسم أو ملاحظة. الكود عشوائي وغير قابل للتخمين، وبيتقفل في أي وقت.",
            "You set what the code opens, how long it stays valid, a maximum number of uses, and a name or note. The code is random and unguessable, and can be switched off at any time."
          ),
        },
        {
          h: L("المشاركة", "Sharing"),
          p: L(
            "لينك جاهز للنسخ يودّي الطالب على صفحة الكود في موقعك مباشرة.",
            "A ready-to-copy link takes the student straight to the code page on your site."
          ),
          link: { href: "/dashboard/access-codes/", label: L("أكواد الدخول", "Access codes") },
        },
      ],
    },
    {
      id: "teach",
      title: L("٦. التدريس والمتابعة", "6. Teaching and follow-up"),
      items: [
        {
          h: L("اسأل المعلم", "Ask the teacher"),
          p: L(
            "الطالب يسأل سؤال على درس، والمدرس يجاوب أو يستبعد من لوحة «أسئلة الطلاب».",
            "A student asks a question on a lesson, and the teacher answers it or dismisses it from the «Student questions» board."
          ),
        },
        {
          h: L("الواجبات", "Assignments"),
          p: L(
            "المدرس يعمل واجب على كورس، الطالب يسلّم، والمدرس يصحّح ويكتب درجة وملاحظة.",
            "The teacher creates an assignment on a course, the student submits, and the teacher grades it with a mark and a note."
          ),
        },
        {
          h: L("الحصص المباشرة", "Live classes"),
          p: L(
            "المدرس يعمل حصة بوقت ولينك، والطالب يدخل من «حصصي». الغرفة داخل المنصة (Jitsi مدمج) — بدون حساب خارجي، والمزوّد قابل للتغيير من مكان واحد.",
            "The teacher creates a class with a time and a link, and the student joins from «My classes». The room is inside the platform (Jitsi built in), with no external account, and the provider can be changed in one place."
          ),
        },
        {
          h: L("الامتحانات", "Exams"),
          p: L(
            "امتحانات على مستوى الدرس أو الكورس، بتصحيح آلي، ونشر النتيجة للطالب.",
            "Exams at lesson or course level, auto-graded, with the result published to the student."
          ),
        },
      ],
    },
    {
      id: "parent",
      title: L("٧. بوابة ولي الأمر", "7. The parent portal"),
      items: [
        {
          h: L("الدخول", "Signing in"),
          p: L(
            "ولي الأمر بيدخل من نفس باب الطلبة (موقع الأكاديمية)، بكود دعوة بيطلعه الطالب من مساحته. ولي الأمر بيشوف ابنه/بنتها بس — مفيش أي طالب تاني.",
            "A parent signs in through the same students' door (the academy's site) with an invite code the student generates from their own space. A parent sees only their own child, never another student."
          ),
        },
        {
          h: L("اللي بيشوفه", "What they see"),
          p: L(
            "التقدّم في كل كورس، الدرجات، الواجبات، الحضور، الامتحانات الجاية، حالة المدفوعات، الشهادات، وملاحظات المدرس، وتقرير أسبوعي جاهز للطباعة.",
            "Progress in each course, marks, assignments, attendance, upcoming exams, payment status, certificates, teacher notes, and a weekly report ready to print."
          ),
        },
        {
          h: L("تنبيهات", "Alerts"),
          p: L(
            "تنبيه هبوط الدرجات ونسبة الحضور، مع ملخص أسبوعي.",
            "Alerts for falling marks and attendance, with a weekly summary."
          ),
          link: { href: "/parent/", label: L("بوابة ولي الأمر", "Parent portal") },
        },
      ],
    },
    {
      id: "gate",
      title: L("٨. الباقة وبوابة النشر", "8. Plan and the publishing gate"),
      items: [
        {
          h: L("الشرط", "The condition"),
          p: L(
            "مفيش نشر بدون باقة مفعّلة — لا للموقع ولا للكورسات. السيرفر بيرفض النشر بكود SUBSCRIPTION_REQUIRED، مش الشاشة بس.",
            "No publishing without an active plan, for the site or the courses. The server refuses with SUBSCRIPTION_REQUIRED, not just the screen."
          ),
        },
        {
          h: L("العدّاد", "The countdown"),
          p: L(
            "العدّاد من أول يوم. تنبيه قبل ١٠ أيام من الانتهاء في لوحة التحكم وفي صفحة الباقة.",
            "The countdown starts on day one, with a warning 10 days before it ends in the dashboard and on the plan page."
          ),
        },
        {
          h: L("بعد الانتهاء", "After it ends"),
          p: L(
            "الموقع بيتحوّل أوفلاين والكورسات بتقف، والبيانات كلها محفوظة. الأرشفة مش حذف: تفعّل الباقة تاني وكل حاجة ترجع زي ما هي.",
            "The site goes offline and the courses stop, with all the data kept. Archiving isn't deleting: activate a plan again and everything comes back as it was."
          ),
          link: { href: "/dashboard/subscription/", label: L("الباقة", "Plan") },
        },
      ],
    },
    {
      id: "admin",
      title: L("٩. أدمن المنصة", "9. Platform admin"),
      items: [
        {
          h: L("مركز التحكم", "Control centre"),
          p: L(
            "إحصائيات المنصة، الطلاب والمدرسين، الإيرادات، وتعديل حالة أي مستأجر (نشط/موقوف/مؤرشف) أو أي مستخدم.",
            "Platform stats, students and teachers, revenue, and changing the state of any tenant (active, suspended, archived) or any user."
          ),
        },
        {
          h: L("الإشراف", "Oversight"),
          p: L(
            "الأدمن بيشوف كل الأكاديميات وكورساتها، ويقدر يوقف أو يأرشف، ويرجّع الحساب.",
            "The admin sees every academy and its courses, and can suspend, archive or restore an account."
          ),
          link: { href: "/admin/", label: L("مركز التحكم", "Control centre") },
        },
      ],
    },
    {
      id: "public",
      title: L("١٠. الموقع العام والدليل", "10. Public site and directory"),
      items: [
        {
          h: L("دليل الأكاديميات", "Academy directory"),
          p: L(
            "كل المزوّدين المنشورين في مكان واحد، بفلترة بالنوع والمرحلة والمادة والبحث بالاسم أو المدينة. كل كارت بيودّي على موقع الأكاديمية.",
            "Every published provider in one place, filterable by type, stage and subject, with search by name or city. Each card leads to the academy's site."
          ),
          link: { href: `${API}/directory`, label: L("الدليل", "Directory") },
        },
        {
          h: L("موقع الأكاديمية", "Academy site"),
          p: L(
            "صفحة عامة على /s/اسم-الأكاديمية بـSSR كامل، فيها الكورسات وصفحة كل كورس، وشهادة ومشاركة على السوشيال.",
            "A public page at /s/academy-name with full SSR, holding the courses and a page for each course, plus a certificate and social sharing."
          ),
          link: { href: `${API}/s/demo233353`, label: L("مثال حي", "Live example") },
        },
      ],
    },
    {
      id: "api",
      title: L("١١. الـAPI", "11. The API"),
      items: [
        {
          h: L("الأساس", "The base"),
          p: L(
            `${API}/api/v1 — كل النداءات بترجع {ok, ...} أو {ok:false, error, hint}. التوثيق بـ Bearer token من الدخول.`,
            `${API}/api/v1 — every call returns {ok, ...} or {ok:false, error, hint}. Authenticate with the Bearer token from sign-in.`
          ),
        },
        {
          h: L("أهم المسارات", "Main routes"),
          p: "auth/signup · auth/login · auth/logout · auth/session · tenant · provider · site · site/publish · site/unpublish · subscription · subscription/activate · subscription/cancel · courses · courses/:id/builder · students · exams · exams/:id/publish · tutor/my · tutor/answer · assignments · meetings · meetings/:id/join · access-codes · access/redeem · parents/invite · parents/dashboard · parents/weekly · parents/note · directory · admin/students · admin/teachers · admin/revenue · admin/tenant · admin/user",
        },
        {
          h: L("الأمان", "Security"),
          p: L(
            "كل مسار بيتحقق من الدور ومن المستأجر: المدرس مش بيشوف بيانات أكاديمية تانية، والطالب مش بيشوف كورس مش مشترك فيه غير المعاينة المجانية.",
            "Every route checks the role and the tenant: a teacher can't see another academy's data, and a student can't see a course they aren't enrolled in beyond the free preview."
          ),
        },
      ],
    },
    {
      id: "deploy",
      title: L("١٢. التشغيل والنشر", "12. Running and deploying"),
      items: [
        {
          h: L("الواجهة", "The web app"),
          p: L(
            "Next.js (تصدير ثابت) على GitHub Pages — لوحات التحكم، المحرر، الباني، الدخول. الرابط: https://omarabdelaziz2.github.io/manhaj-web/",
            "Next.js (static export) on GitHub Pages: the dashboards, editor, builder and sign-in. Link: https://omarabdelaziz2.github.io/manhaj-web/"
          ),
        },
        {
          h: L("السيرفر والمواقع", "The server and the sites"),
          p: L(
            "Next.js + MongoDB على Vercel — الـAPI وصفحات الأكاديميات العامة بـSSR (لازم SSR عشان SEO وخريطة الموقع).",
            "Next.js + MongoDB on Vercel: the API and the public academy pages with SSR (SSR is required for SEO and the sitemap)."
          ),
        },
        {
          h: L("البيانات", "Data"),
          p: L(
            "MongoDB بمستأجرين معزولين: Tenant · User · Student · Course · Enrollment · Exam · Attempt · Question · Assignment · Meeting · AccessCode · Parent · ParentLink.",
            "MongoDB with isolated tenants: Tenant · User · Student · Course · Enrollment · Exam · Attempt · Question · Assignment · Meeting · AccessCode · Parent · ParentLink."
          ),
        },
      ],
    },
  ];
}

export default function DocsPage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const SECTIONS = sections(locale);
  return (
    <div className="pub-shell">
      <PublicHeader links={[{ href: "/start/", label: L("ابدأ مجانًا", "Start free") }, { href: `${API}/directory`, label: L("دليل الأكاديميات", "Academy directory") }]} cta={{ href: "/auth/", label: L("دخول", "Sign in") }} />
      <main className="pub-main">
        <div className="page-head">
          <div>
            <h1>{L("دليل منهاج الكامل", "The full Manhaj guide")}</h1>
            <p>{L("كل جزء في المنصة: الأدوار، التسجيل، محرر الموقع، باني الكورسات، أكواد الدخول، المتابعة، بوابة ولي الأمر، الباقة، الأدمن، والـAPI.", "Every part of the platform: roles, signup, the site editor, the course builder, access codes, follow-up, the parent portal, the plan, admin, and the API.")}</p>
          </div>
          <Badge tone="brand">{L("نسخة ١", "Version 1")}</Badge>
        </div>

        <div className="grid-2" style={{ alignItems: "start" }}>
          <Card>
            <h2 className="card-title">{L("المحتويات", "Contents")}</h2>
            <ol className="stack-sm" style={{ marginTop: ".5rem", paddingInlineStart: "1.1rem" }}>
              {SECTIONS.map((s) => (
                <li key={s.id}><a href={`#${s.id}`} className="small">{s.title}</a></li>
              ))}
            </ol>
          </Card>
          <Card>
            <h2 className="card-title">{L("روابط سريعة", "Quick links")}</h2>
            <div className="stack-sm" style={{ marginTop: ".5rem" }}>
              <Link href="/start/" className="small">{L("تسجيل مدرس جديد", "New teacher signup")}</Link>
              <Link href="/dashboard/" className="small">{L("لوحة تحكم المدرس", "Teacher dashboard")}</Link>
              <Link href="/dashboard/site/" className="small">{L("محرر الموقع", "Site editor")}</Link>
              <Link href="/dashboard/builder/" className="small">{L("باني الكورسات", "Course builder")}</Link>
              <Link href="/dashboard/access-codes/" className="small">{L("أكواد الدخول", "Access codes")}</Link>
              <Link href="/dashboard/subscription/" className="small">{L("الباقة والاشتراك", "Plan and subscription")}</Link>
              <Link href="/parent/" className="small">{L("بوابة ولي الأمر", "Parent portal")}</Link>
              <Link href="/admin/" className="small">{L("مركز تحكم المنصة", "Platform control centre")}</Link>
              <a href={`${API}/directory`} className="small">{L("دليل الأكاديميات", "Academy directory")}</a>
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
