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
  "auth.signup": "اعمل الحساب",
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
  "auth.loginTitle": "دخول المدرسين",
  "auth.signupTitle": "افتح أكاديميتك",
  "auth.loginSub": "دخول المدرس/صاحب الأكاديمية على لوحة التحكم.",
  "auth.signupSub": "أنشئ أكاديميتك في دقيقة: اسمك، اسم الأكاديمية، وإيميل وباسورد.",
  "auth.tabLogin": "دخول مدرس",
  "auth.tabSignup": "حساب مدرس جديد",
  "auth.blockedRole": "الجلسة الحالية دورها",
  "auth.blockedBody": "مش ممكن تفتح صفحة دور تاني بنفس الجلسة — اخرج الأول.",
  "auth.logoutCurrent": "خروج من الجلسة الحالية",
  "auth.expired": "الجلسة خلصت. سجّل الدخول تاني وهترجع لنفس الصفحة اللي كنت فيها.",
  "auth.name": "اسمك",
  "auth.namePh": "مستر محمد",
  "auth.academyName": "اسم الأكاديمية",
  "auth.academyNameHint": "ده اللي الطلاب هيشوفوه",
  "auth.academyNamePh": "أكاديمية النور",
  "auth.slug": "اسم اللينك",
  "auth.slugHint": "حروف إنجليزي وأرقام وشرطات — ده اللي هيبقى في لينك صفحتك",
  "auth.email": "الإيميل",
  "auth.phone": "الموبايل (اختياري)",
  "auth.password": "الباسورد",
  "auth.passwordHint": "٦ حروف على الأقل",
  "auth.tenantCode": "اسم أكاديميتك في اللينك",
  "auth.tenantCodeHintLogin": "مطلوب لو إيميلك متسجل في أكتر من أكاديمية",
  "auth.tenantCodeHintSignup": "بيتولد تلقائيًا لو سيبته فاضي",
  "auth.busy": "لحظة…",
  "auth.submitLogin": "دخول",
  "auth.submitSignup": "افتح الأكاديمية",
  "auth.studentQ": "طالب؟",
  "auth.studentNote": "ادخل من لينك أكاديميتك (زي",
  "auth.studentNote2": ") — الدخول والتسجيل هناك للطلاب بس.",
  "auth.platformAdmin": "دخول إدارة المنصة",
  "auth.parentPortal": "بوابة ولي الأمر",
  "auth.home": "الرئيسية",
  "auth.roleTeacher": "مدرس",
  "auth.roleStudent": "طالب",
  "auth.roleAdmin": "سوبر أدمن",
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
