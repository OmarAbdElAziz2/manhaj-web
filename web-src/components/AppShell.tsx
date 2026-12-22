"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { ConnBar } from "@/components/ConnBar";
import { useT } from "@/lib/i18n/provider";
import { subscribeFeatureBlock, type FeatureBlock } from "@/lib/api";
import { api, go } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";
import { Logo, Loading } from "./ui";


const GROUP_KEYS: Record<string, string> = {
  "الرئيسية": "group.main", "التعليم": "group.teaching", "الطلاب": "group.students",
  "المال": "group.money", "الموقع": "group.site", "مساحة الطالب": "group.studentarea", "ولي الأمر": "group.parent", "منهاج": "group.manhaj", "المنصة": "group.platform", "الفريق": "group.team",
};

type NavItem = { href: string; label: string; labelEn?: string; icon: string; exact?: boolean; key?: string };
type NavGroup = { group?: string; groupEn?: string; items: NavItem[] };

/** كل صفحة مربوطة بميزة — لو الميزة مقفولة في الباقة، اللينك بيختفي */
const FEATURE_BY_HREF: Record<string, string> = {
  "/dashboard/courses": "courses",
  "/dashboard/builder": "builder",
  "/dashboard/exams": "exams",
  "/dashboard/students": "manage",
  "/dashboard/parents": "parents",
  "/dashboard/assignments": "assignments",
  "/dashboard/questions": "questions",
  "/dashboard/meetings": "meetings",
  "/dashboard/access-codes": "access_codes",
  "/dashboard/team": "team",
  "/dashboard/money": "coupons",
  "/dashboard/contests": "contests",
  "/dashboard/site": "site",
  "/dashboard/certificates": "certificates",
};

const ICONS: Record<string, React.ReactNode> = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" /><path d="M4 19V5.5" /></>,
  exam: <><path d="M6 3h9l4 4v14H6z" /><path d="M9 12h7M9 16h5M9 8h4" /></>,
  users: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><path d="M16 5.5a3 3 0 0 1 0 5.8M18 20c0-2.3-.7-4-2-5" /></>,
  money: <><rect x="2.5" y="6" width="19" height="13" rx="2.5" /><circle cx="12" cy="12.5" r="2.6" /><path d="M6 9.5v6M18 9.5v6" /></>,
  trophy: <><path d="M8 4h8v5a4 4 0 0 1-8 0z" /><path d="M8 6H5a3 3 0 0 0 3 3M16 6h3a3 3 0 0 1-3 3M12 13v4M8.5 20h7M10 17h4" /></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.5 1-2.2 2.5-2.2H18a3.5 3.5 0 0 0 3.5-3.5C21.5 7.4 17.4 3 12 3z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10.5" cy="7" r="1" /><circle cx="15" cy="8" r="1" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.06-.4.1-.8.1-1.2z" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.5 3.8 5.6 3.8 9S14.5 18.5 12 21c-2.5-2.5-3.8-5.6-3.8-9S9.5 5.5 12 3z" /></>,
  shield: <><path d="M12 3 4.5 6v6c0 4.3 3 7.6 7.5 9 4.5-1.4 7.5-4.7 7.5-9V6z" /><path d="m9 12 2.2 2.2L15.5 10" /></>,
  logout: <><path d="M10 4H5v16h5" /><path d="M14 8l4 4-4 4M18 12H9" /></>,
  store: <><path d="M4 9.5 5.5 4h13L20 9.5" /><path d="M4 9.5h16V20H4z" /><path d="M9 20v-5.5h6V20" /></>,
  child: <><circle cx="12" cy="7" r="3" /><path d="M6 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /></>,
  chat: <><path d="M21 12a8 8 0 0 1-8 8H7l-4 3v-6a8 8 0 0 1 8-8h2a8 8 0 0 1 8 3z" /><path d="M8.5 11h7M8.5 15h4" /></>,
  video: <><rect x="2.5" y="6" width="13" height="12" rx="2.5" /><path d="M15.5 11l6-3.5v9l-6-3.5" /></>,
  clip: <><path d="M9 3h6l1 3H8z" /><rect x="4" y="6" width="16" height="15" rx="2.5" /><path d="M8.5 11h7M8.5 15h5" /></>,
};

export function Icon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name] || ICONS.home}
    </svg>
  );
}

function navFor(role?: string, tenantSlug?: string): NavGroup[] {
  const storeHref = tenantSlug ? `/s/?t=${tenantSlug}` : "/plans";
  if (role === "teacher") {
    return [
      {
        group: "الرئيسية",
        items: [
          { href: "/dashboard", key: "nav.home", label: "نظرة عامة", icon: "home", exact: true },
        ],
      },
      {
        group: "التعليم",
        items: [
          { href: "/dashboard/courses", key: "nav.courses", label: "الكورسات", icon: "book" },
          { href: "/dashboard/builder", key: "nav.builder", label: "باني الكورسات", icon: "grid" },
          { href: "/dashboard/exams", key: "nav.exams", label: "الامتحانات", icon: "exam" },
          { href: "/dashboard/assignments", key: "nav.assignments", label: "الواجبات", icon: "clip" },
          { href: "/dashboard/meetings", key: "nav.meetings", label: "الحصص المباشرة", icon: "video" },
          { href: "/dashboard/contests", key: "nav.contests", label: "المسابقات", icon: "trophy" },
          { href: "/dashboard/certificates", key: "nav.certificates", label: "الشهادات", icon: "clip" },
          { href: "/dashboard/tools", key: "nav.tools", label: "مكتبة الأدوات", icon: "grid" },
        ],
      },
      {
        group: "الطلاب",
        items: [
          { href: "/dashboard/students", key: "nav.students", label: "الطلاب", icon: "users" },
          { href: "/dashboard/rescue", key: "nav.rescue", label: "الإنقاذ المبكر", icon: "shield" },
          { href: "/dashboard/mastery", key: "nav.mastery", label: "خريطة الإتقان", icon: "grid" },
          { href: "/dashboard/memory", key: "nav.memory", label: "ذاكرة الأكاديمية", icon: "clip" },
          { href: "/dashboard/parents", key: "nav.parents", label: "أولياء الأمور", icon: "child" },
          { href: "/dashboard/questions", key: "nav.questions", label: "أسئلة الطلاب", icon: "chat" },
          { href: "/dashboard/access-codes", key: "nav.codes", label: "أكواد الدخول", icon: "shield" },
          { href: "/dashboard/team", key: "nav.team", label: "فريق العمل", icon: "users" },
        ],
      },
      {
        group: "المال",
        items: [
          { href: "/dashboard/money", key: "nav.money", label: "المدفوعات والكوبونات", icon: "money" },
          { href: "/dashboard/subscription", key: "nav.plan", label: "الباقة والاشتراك", icon: "shield" },
        ],
      },
      {
        group: "الموقع",
        items: [
          { href: "/dashboard/site", key: "nav.site", label: "موقع الأكاديمية", icon: "globe" },
          { href: "/dashboard/themes", label: "القوالب", key: "nav.templates", icon: "palette" },
          { href: "/dashboard/settings", key: "nav.settings", label: "الإعدادات", icon: "settings" },
          { href: storeHref, label: "معاينة المتجر", key: "nav.store", icon: "store" },
        ],
      },
    ];
  }
  if (role === "student") {
    return [{
      group: "مساحة الطالب",
      items: [
        { href: "/learn", key: "nav.mySpace", label: "مساحتي", icon: "home", exact: true },
        { href: "/learn/ask", key: "nav.askTeacher", label: "اسأل المعلم", icon: "chat" },
        { href: "/learn/assignments", key: "nav.myAssignments", label: "واجباتي", icon: "clip" },
        { href: "/learn/meetings", key: "nav.myClasses", label: "حصصي", icon: "video" },
        { href: "/me", key: "nav.myAccount", label: "حسابي وكورساتي", icon: "book" },
        { href: "/contests", key: "nav.contests", label: "المسابقات", icon: "trophy" },
        { href: storeHref, key: "nav.academyStore", label: "متجر الأكاديمية", icon: "store" },
      ],
    }];
  }
  if (role === "parent") {
    return [{
      group: "ولي الأمر",
      items: [
        { href: "/parent", key: "nav.parentPortal", label: "بوابة ولي الأمر", icon: "home", exact: true },
        { href: "/me", key: "nav.children", label: "ملف الأبناء", icon: "child" },
        { href: "/contests", key: "nav.contests", label: "المسابقات", icon: "trophy" },
      ],
    }];
  }
  if (role === "platform_admin") {
    return [{
      group: "المنصة",
      groupEn: "Platform",
      items: [
        { href: "/admin", label: "مركز التحكم", labelEn: "Control centre", icon: "home", exact: true },
        { href: "/admin/stats", label: "إحصائيات المنصة", labelEn: "Platform statistics", icon: "grid" },
        { href: "/admin/teachers", label: "المدرسون والأكاديميات", labelEn: "Teachers and academies", icon: "users" },
        { href: "/admin/students", label: "كل الطلاب", labelEn: "All students", icon: "child" },
        { href: "/admin/tenants", label: "المستأجرين", labelEn: "Tenants", icon: "users" },
        { href: "/admin/billing", label: "الاشتراكات والفواتير", labelEn: "Subscriptions and invoices", icon: "money" },
        { href: "/admin/plans", label: "الباقات والميزات", labelEn: "Plans and features", icon: "grid" },
        { href: "/admin/features", label: "مصفوفة الميزات", labelEn: "Feature matrix", icon: "shield" },
        { href: "/admin/payments", label: "إعدادات الدفع", labelEn: "Payment settings", icon: "money" },
        { href: "/admin/plans", label: "الباقات والأسعار", labelEn: "Plans and prices", icon: "money" },
        { href: "/admin/tool-pricing", label: "أسعار الأدوات", labelEn: "Tool prices", icon: "trophy" },
        { href: "/status", label: "حالة المنصة", labelEn: "Platform status", icon: "shield" },
      ],
    }];
  }
  return [{
    group: "منهاج",
    groupEn: "Manhaj",
    items: [
      { href: "/", label: "الرئيسية", icon: "home", exact: true },
      { href: "/plans", label: "الباقات", icon: "shield" },
      { href: "/contests", label: "المسابقات", icon: "trophy" },
      { href: "/status", label: "حالة المنصة", icon: "globe" },
      { href: "/auth", label: "دخول", icon: "users" },
    ],
  }];
}

function mobileNavFor(role?: string, tenantSlug?: string): NavItem[] {
  const storeHref = tenantSlug ? `/s/?t=${tenantSlug}` : "/plans";
  if (role === "teacher") {
    return [
      { href: "/dashboard", label: "نظرة", labelEn: "Overview", icon: "home", exact: true },
      { href: "/dashboard/courses", key: "nav.courses", label: "الكورسات", icon: "book" },
      { href: "/dashboard/exams", key: "nav.exams", label: "الامتحانات", icon: "exam" },
      { href: "/dashboard/students", key: "nav.students", label: "الطلاب", icon: "users" },
      { href: "/dashboard/assignments", label: "واجبات", labelEn: "Homework", icon: "clip" },
      { href: "/dashboard/meetings", key: "nav.meetings", label: "حصص", labelEn: "Classes", icon: "video" },
      { href: "/dashboard/team", key: "nav.team", label: "الفريق", icon: "users" },
      { href: "/dashboard/site", key: "nav.site", label: "موقعي", icon: "globe" },
      { href: "/dashboard/subscription", label: "الباقة", labelEn: "Plan", icon: "shield" },
    ];
  }
  if (role === "student") {
    return [
      { href: "/learn", key: "nav.mySpace", label: "مساحتي", icon: "home", exact: true },
      { href: "/me", key: "nav.myAccount", label: "حسابي", icon: "book" },
      { href: "/learn/mastery", key: "nav.mastery", label: "خريطة إتقاني", icon: "grid" },
      { href: "/contests", key: "nav.contests", label: "المسابقات", icon: "trophy" },
      { href: storeHref, key: "nav.academyStore", label: "المتجر", icon: "store" },
    ];
  }
  if (role === "parent") {
    return [
      { href: "/parent", key: "nav.parentPortal", label: "بوابة ولي الأمر", icon: "home", exact: true },
      { href: "/me", key: "nav.children", label: "ملف الأبناء", icon: "child" },
      { href: "/contests", key: "nav.contests", label: "المسابقات", icon: "trophy" },
    ];
  }
  if (role === "platform_admin") {
    return [
      { href: "/admin", label: "المركز", icon: "home", exact: true },
      { href: "/admin/tenants", label: "المستأجرين", icon: "users" },
      { href: "/admin/billing", label: "الاشتراكات", icon: "money" },
      { href: "/admin/plans", label: "الباقات", icon: "grid" },
      { href: "/admin/features", label: "الميزات", icon: "shield" },
      { href: "/status", label: "الحالة", icon: "shield" },
    ];
  }
  return [
    { href: "/", label: "الرئيسية", icon: "home", exact: true },
    { href: "/plans", label: "الباقات", icon: "shield" },
    { href: "/contests", label: "المسابقات", icon: "trophy" },
    { href: "/auth", label: "دخول", icon: "users" },
  ];
}

function isActive(pathname: string | null, item: NavItem): boolean {
  const p = (pathname || "/").replace(/\/+$/, "") || "/";
  const href = item.href.replace(/\/+$/, "") || "/";
  if (item.exact) return p === href;
  if (href === "/") return p === "/";
  return p === href || p.startsWith(href + "/");
}

/** شريط تنبيه الباقة: بيظهر للمدرس بس، وبيختفي لو كل حاجة تمام */
function SubscriptionStrip({ sub }: { sub: any }) {
  if (!sub || sub.status === "active" && !sub.warn) return null;
  const expired = sub.status === "expired" || sub.status === "archived";
  return (
    <div className={`sub-strip ${expired ? "sub-strip-bad" : ""}`}>
      <span>
        {expired
          ? `الباقة خلصت — الموقع أوفلاين${sub.archiveInDays != null ? `، والأرشفة بعد ${sub.archiveInDays} يوم` : ""}. بياناتك محفوظة.`
          : sub.status === "trial"
            ? "موقعك مش منشور: فعّل الباقة المجانية (من غير كارت) وانشر."
            : `فاضل ${sub.daysLeft} يوم على آخر الباقة.`}
      </span>
      <Link href="/dashboard/subscription/" className="btn btn-sm btn-primary">{expired || sub.status === "trial" ? "فعّل الباقة" : "التفاصيل"}</Link>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { auth, ready, logout, patchAuth } = useAuth();
  const [sub, setSub] = React.useState<any>(null);
  const { t, locale, setLocale } = useT();
  const roleLabel = (r: string) => (locale === "ar" ? (ROLE_LABEL[r] || r) : ({ teacher: "Teacher", student: "Student", parent: "Guardian", platform_admin: "Platform admin", team: "Team" } as any)[r] || r);
  const [featureBlock, setFeatureBlock] = useState<FeatureBlock | null>(null);
  useEffect(() => subscribeFeatureBlock(setFeatureBlock), []);
  React.useEffect(() => {
    try { document.title = locale === "ar" ? "منهاج — أكاديمية المدرس" : "Manhaj — Teacher academy"; } catch {}
  }, [locale]);
  const router = useRouter();
  const pathname = usePathname();
  const role = auth?.role;
  React.useEffect(() => {
    // تصحية الـAPI بدري عشان أول طلب حقيقي ميلاقيش cold start — بس بعد ما الطلبات الحقيقية تطلع الأول
    const warm = window.setTimeout(() => { api<any>("/health").catch(() => {}); }, 1800);
    // نبضة كل ٤ دقايق طول ما فيه تاب مفتوح: الـAPI ماينامش (بديل مجاني لـcron خارجي)
    const beat = () => { if (document.visibilityState === "visible") api<any>("/health").catch(() => {}); };
    const timer = window.setInterval(beat, 4 * 60 * 1000);
    document.addEventListener("visibilitychange", beat);
    return () => { window.clearTimeout(warm); window.clearInterval(timer); document.removeEventListener("visibilitychange", beat); };
  }, []);
  const [off, setOff] = React.useState<string[]>([]);
  // الحاجب ميحكمش قبل ما الميزات توصل — وإلا بيعرض «مش في باقتك» لمدرس مدفوع
  const [featLoaded, setFeatLoaded] = React.useState(false);
  const [offMeta, setOffMeta] = React.useState<Record<string, { name: string; plans: string[] }>>({});
  React.useEffect(() => {
    if (!ready || !auth || (role !== "teacher" && role !== "team")) return;
    // كاش للجلسة: مفيش داعي نعيد جلب الميزات والباقات في كل صفحة
    const CACHE = "manhaj.shell.features";
    const applyFeatures = (r: any) => {
      setFeatLoaded(true);
      const offRows = (r.features || []).filter((f: any) => !f.enabled);
      setOff(offRows.map((f: any) => String(f.id)));
      const meta: Record<string, { name: string; plans: string[] }> = {};
      offRows.forEach((f: any) => { meta[String(f.id)] = { name: f.name || String(f.id), plans: f.plans || [] }; });
      setOffMeta(meta);
    };
    let cached: any = null;
    try {
      const raw = sessionStorage.getItem(CACHE);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.at && Date.now() - parsed.at < 5 * 60 * 1000) cached = parsed;
      }
    } catch {}
    if (cached) {
      if (cached.features) applyFeatures(cached.features);
      if (cached.plans) setPlanNames(cached.plans);
      if (cached.sub) setSub(cached.sub);
    } else {
      // طلب واحد للهيكل كله: الميزات والباقات والأكاديمية والباقة في نفس الـcold start
      api<any>("/bundle?p=features,plans,tenant,subscription").catch(() => null)
        .then((b: any) => {
          const fr = b?.parts?.features || null;
          const pr = b?.parts?.plans || null;
          const tn = b?.parts?.tenant || null;
          const sb = b?.parts?.subscription?.subscription || null;
          const plans = pr ? Object.fromEntries((pr.plans || []).map((p: any) => [p.slug, p.name])) : null;
          if (fr) applyFeatures(fr);
          if (plans) setPlanNames(plans);
          if (sb) setSub(sb);
          if (tn?.tenant) patchAuth({ tenantName: tn.tenant.name || auth?.tenantName, tenantSlug: tn.tenant.slug || auth?.tenantSlug });
          try { sessionStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), features: fr || null, plans, sub: sb || null })); } catch {}
        })
        .catch(() => {});
    }
  }, [ready, auth, role]);
  const [planNames, setPlanNames] = React.useState<Record<string, string>>({});
  const keep = (items: NavItem[]) => items.filter((i) => {
    const f = FEATURE_BY_HREF[i.href];
    return !f || !off.includes(f);
  });
  const groups = navFor(role, auth?.tenantSlug).map((g) => ({ ...g, items: keep(g.items) })).filter((g) => g.items.length > 0);
  const mobile = mobileNavFor(role, auth?.tenantSlug).filter((i) => keep([i]).length > 0);
  const [closed, setClosed] = React.useState<string[]>([]);
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem("mh_nav_closed");
      if (raw) setClosed(JSON.parse(raw));
    } catch {}
  }, []);
  const toggleGroup = (name: string) => {
    setClosed((prev) => {
      const next = prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name];
      try { localStorage.setItem("mh_nav_closed", JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const offHref = Object.entries(FEATURE_BY_HREF).find(([href, f]) => (pathname || "").startsWith(href) && off.includes(f));
  const tenantName = auth?.tenantName || auth?.tenantSlug || (role === "platform_admin" ? (locale === "ar" ? "منهاج · تحكم المنصّة" : "Manhaj · Platform admin") : role ? (locale === "ar" ? "أكاديميتي" : "My academy") : "Manhaj");

  const onLogout = () => {
    // بنقفل الجلسة محليًا فورًا وبعدين ننتقل نقلة كاملة —
    // كده الخروج مش بيتعلق لو السيرفر اتأخر أو الصفحة كانت في نص تحميل
    logout().catch(() => {});
    go("/auth/");
  };

  return (
    <div className="app-shell">
      <ConnBar />
      <aside className="sidebar">
        <div className="side-brand">
          <Logo />
        </div>
        <nav className="side-nav">
          {groups.map((g, i) => {
            const isClosed = !!g.group && closed.includes(g.group);
            return (
              <React.Fragment key={i}>
                {g.group && (
                  <button type="button" className={`nav-title nav-toggle ${isClosed ? "closed" : ""}`} onClick={() => toggleGroup(g.group!)} aria-expanded={!isClosed}>
                    <span>{GROUP_KEYS[g.group] ? t(GROUP_KEYS[g.group]) : (locale !== "ar" && (g as any).groupEn ? (g as any).groupEn : g.group)}</span>
                    <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </button>
                )}
                {!isClosed && g.items.map((item) => (
                  <Link key={item.href} href={item.href} className={`nav-item ${isActive(pathname, item) ? "active" : ""}`} title={t(item.key || item.label)}>
                    <Icon name={item.icon} />
                    <span>{item.key ? t(item.key) : (locale === "ar" ? item.label : (item.labelEn || item.label))}</span>
                  </Link>
                ))}
              </React.Fragment>
            );
          })}
        </nav>
        <div className="side-footer">
          {ready && auth ? (
            <div className="stack-sm">
              <div className="row" style={{ gap: ".55rem" }}>
                <span className="avatar">{auth.name ? auth.name.charAt(0) : (ROLE_LABEL[role || ""] || "م").charAt(0)}</span>
                <div style={{ minWidth: 0 }}>
                  <div className="small bold" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{auth.name || tenantName}</div>
                  <div className="tiny muted">{roleLabel(role || "")}</div>
                </div>
              </div>
              <div className="row" style={{ gap: ".35rem" }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setLocale(locale === "ar" ? "en" : "ar")}
                  title={t("lang.switch")}
                >
                  <><Icon name="globe" /> {locale === "ar" ? "العربية" : "English"}</>
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={onLogout}>
                  <Icon name="logout" /> {t("auth.logout")}
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                className="btn btn-ghost btn-sm btn-block"
                onClick={() => setLocale(locale === "ar" ? "en" : "ar")}
                title={t("lang.switch")}
              >
                <><Icon name="globe" /> {locale === "ar" ? "العربية" : "English"}</>
              </button>
              <Link href="/auth/" className="btn btn-primary btn-sm btn-block">{t("auth.login")}</Link>
            </>
          )}
        </div>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <div className="topbar-brand">
            <Logo small />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="topbar-tenant">{tenantName}</div>
            <div className="topbar-sub">
              {auth ? `${roleLabel(role || "")} · ${auth.tenantSlug || (locale === "ar" ? "منصة منهاج" : "Manhaj")}` : (locale === "ar" ? "منصة منهاج" : "Manhaj")}
            </div>
          </div>
          <div className="row" style={{ gap: ".4rem" }}>
            {auth ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={onLogout}>{locale === "ar" ? "خروج" : "Sign out"}</button>
            ) : (
              <Link href="/auth/" className="btn btn-primary btn-sm">دخول</Link>
            )}
          </div>
        </header>
        <main className="page-body fade-in">
          {role === "teacher" && <SubscriptionStrip sub={sub} />}
          {offHref && !featLoaded ? (
            <div className="card" style={{ maxWidth: 620, margin: "2rem auto", padding: "1.4rem" }}>
              <div className="skeleton" style={{ height: 18, width: "60%", marginBottom: ".7rem", borderRadius: 8, background: "var(--surface-2)" }} />
              <div className="skeleton" style={{ height: 12, width: "85%", borderRadius: 8, background: "var(--surface-2)" }} />
            </div>
          ) : offHref ? (
            <div className="card" style={{ maxWidth: 620, margin: "2rem auto", textAlign: "center" }}>
              <h2 style={{ marginTop: 0 }}>
                {(() => {
                  const meta = offMeta[String(offHref?.[1] || "")];
                  const name = featureBlock?.featureName || meta?.name;
                  return name ? `«${name}» مش في باقتك الحالية` : "الميزة دي مش مفعّلة في باقتك";
                })()}
              </h2>
              <p className="muted" style={{ marginBottom: "1rem" }}>
                {(() => {
                  const meta = offMeta[String(offHref?.[1] || "")];
                  const names = (meta?.plans || []).map((p) => planNames[p] || (p === "trial" ? "الباقة التجريبية" : p)).filter(Boolean);
                  if (names.length) return `متاحة في: ${names.join("، ")}. تقدر ترقّي الباقة وتفتحها فورًا.`;
                  if (featureBlock?.plansText) return `متاحة في: ${featureBlock.plansText}. تقدر ترقّي الباقة وتفتحها فورًا.`;
                  return "الصفحة اللي بتحاول تفتحها مربوطة بميزة مش ضمن الباقة الحالية لأكاديميتك.";
                })()}
              </p>
              <div className="row" style={{ gap: ".5rem", justifyContent: "center" }}>
                <Link href="/plans/" className="btn btn-primary">ترقّي الباقة</Link>
                <Link href="/dashboard/subscription/" className="btn btn-ghost">الباقة والاشتراك</Link>
                <Link href="/dashboard/" className="btn btn-ghost">رجوع للوحة</Link>
              </div>
            </div>
          ) : children}
        </main>
        <nav className="mobile-nav" aria-label={locale === "ar" ? "تنقل رئيسي" : "Main navigation"}>
          {mobile.map((item) => (
            <Link key={item.href} href={item.href} className={isActive(pathname, item) ? "active" : ""}>
              <Icon name={item.icon} />
              <span>{t(item.key || item.label)}</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
