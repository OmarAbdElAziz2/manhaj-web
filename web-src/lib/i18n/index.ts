/**
 * أساس تعدد اللغات: قاموس واحد + دالة t + اتجاه الصفحة.
 * اللغة بتتحدد بالأولوية: تفضيل المستخدم → تفضيل الأكاديمية → لغة المنصة → عربي.
 */
export type Locale = "ar" | "en";
export const LOCALES: Locale[] = ["ar", "en"];
export const LOCALE_LABEL: Record<Locale, string> = { ar: "العربية", en: "English" };
export const isRTL = (l: Locale) => l === "ar";

export type Dict = Record<string, string>;

export const ar: Dict = {
  "common.loading": "بيحمّل…",
  "common.retry": "جرّب تاني",
  "common.save": "حفظ",
  "common.cancel": "إلغاء",
  "common.delete": "حذف",
  "common.edit": "تعديل",
  "common.search": "بحث",
  "common.close": "إغلاق",
  "common.yes": "أيوه",
  "common.no": "لأ",
  "common.next": "التالي",
  "common.back": "رجوع",
  "nav.home": "الرئيسية",
  "nav.courses": "الكورسات",
  "nav.exams": "الامتحانات",
  "nav.assignments": "الواجبات",
  "nav.students": "الطلاب",
  "nav.parents": "أولياء الأمور",
  "nav.tools": "مكتبة الأدوات",
  "nav.certificates": "الشهادات",
  "nav.money": "المدفوعات والكوبونات",
  "nav.settings": "الإعدادات",
  "nav.plan": "الباقة والاشتراك",
  "auth.login": "دخول",
  "auth.logout": "خروج",
  "auth.email": "الإيميل",
  "auth.password": "الباسورد",
  "auth.signup": "اعمل الحساب",
  "auth.expired": "الجلسة خلصت. سجّل الدخول تاني وهترجع لنفس الصفحة.",
  "auth.emailInvalid": "الإيميل مش صحيح — اكتب إيميل زي name@example.com.",
  "auth.emailTaken": "الإيميل ده مسجل بالفعل — جرّب تدخل بيه أو استخدم إيميل تاني.",
  "auth.passwordShort": "الباسورد لازم ٦ حروف على الأقل.",
  "role.teacher": "مدرس",
  "role.student": "طالب",
  "role.parent": "ولي أمر",
  "role.admin": "أدمن المنصة",
  "nav.builder": "باني الكورسات",
  "nav.meetings": "الحصص المباشرة",
  "nav.contests": "المسابقات",
  "nav.questions": "أسئلة الطلاب",
  "nav.codes": "أكواد الدخول",
  "nav.team": "فريق العمل",
  "nav.site": "موقع الأكاديمية",
  "nav.templates": "القوالب",
  "nav.store": "معاينة المتجر",
  "group.main": "الرئيسية",
  "group.teaching": "التعليم",
  "group.students": "الطلاب",
  "group.money": "المال",
  "group.site": "الموقع",
  "group.platform": "المنصة",
  "group.team": "الفريق",
  "group.studentarea": "مساحة الطالب",
  "group.parent": "ولي الأمر",
  "group.manhaj": "منهاج",
  "lang.switch": "اللغة",
  "lang.saved": "اتغيّرت اللغة",
};

export const en: Dict = {
  "common.loading": "Loading…",
  "common.retry": "Try again",
  "common.save": "Save",
  "common.cancel": "Cancel",
  "common.delete": "Delete",
  "common.edit": "Edit",
  "common.search": "Search",
  "common.close": "Close",
  "common.yes": "Yes",
  "common.no": "No",
  "common.next": "Next",
  "common.back": "Back",
  "nav.home": "Home",
  "nav.courses": "Courses",
  "nav.exams": "Exams",
  "nav.assignments": "Assignments",
  "nav.students": "Students",
  "nav.parents": "Parents",
  "nav.tools": "Tools",
  "nav.certificates": "Certificates",
  "nav.money": "Payments & coupons",
  "nav.settings": "Settings",
  "nav.plan": "Plan & subscription",
  "auth.login": "Sign in",
  "auth.logout": "Sign out",
  "auth.email": "Email",
  "auth.password": "Password",
  "auth.signup": "Create account",
  "auth.expired": "Your session ended. Sign in again and you'll be back where you were.",
  "auth.emailInvalid": "That email doesn't look right — use something like name@example.com.",
  "auth.emailTaken": "This email is already registered — sign in or use another one.",
  "auth.passwordShort": "Password must be at least 6 characters.",
  "role.teacher": "Teacher",
  "role.student": "Student",
  "role.parent": "Parent",
  "role.admin": "Platform admin",
  "nav.builder": "Course builder",
  "nav.meetings": "Live classes",
  "nav.contests": "Contests",
  "nav.questions": "Student questions",
  "nav.codes": "Access codes",
  "nav.team": "Team",
  "nav.site": "Academy site",
  "nav.templates": "Templates",
  "nav.store": "Store preview",
  "group.main": "Main",
  "group.teaching": "Teaching",
  "group.students": "Students",
  "group.money": "Money",
  "group.site": "Site",
  "group.platform": "Platform",
  "group.team": "Team",
  "group.studentarea": "Student area",
  "group.parent": "Parent",
  "group.manhaj": "Manhaj",
  "lang.switch": "Language",
  "lang.saved": "Language updated",
};

export const DICTS: Record<Locale, Dict> = { ar, en };

/** t بمفاتيح مسطّحة، ومع fallback للعربي لو المفتاح مش مترجم */
export function translate(locale: Locale, key: string, vars?: Record<string, string | number>) {
  const raw = DICTS[locale]?.[key] ?? ar[key] ?? key;
  if (!vars) return raw;
  return Object.entries(vars).reduce((out, [k, v]) => out.replace(new RegExp(`\\{${k}\\}`, "g"), String(v)), raw);
}

/** تنسيق حسب اللغة: أرقام وتواريخ */
export function fmtNum(locale: Locale, n: number) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-GB").format(n);
}
export function fmtDate(locale: Locale, d: Date | string) {
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium" }).format(date);
}
