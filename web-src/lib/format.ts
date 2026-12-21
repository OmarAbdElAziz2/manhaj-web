export function money(n: any): string {
  const v = Number(n || 0);
  return new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 }).format(v);
}

export function num(n: any): string {
  return new Intl.NumberFormat("ar-EG").format(Number(n || 0));
}

export function arDate(value: any): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("ar-EG", { year: "numeric", month: "short", day: "numeric" }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function arDateTime(value: any): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" }).format(d);
  } catch {
    return d.toISOString();
  }
}

export function minutesLabel(sec: any): string {
  const s = Number(sec || 0);
  if (s < 60) return `${Math.round(s)} ث`;
  return `${Math.round(s / 60)} دقيقة`;
}

export const ROLE_LABEL: Record<string, string> = {
  teacher: "مدرس",
  student: "طالب",
  parent: "ولي أمر",
  platform_admin: "أدمن المنصة",
};

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  fawry: "فوري",
  vodafone: "فودافون كاش",
  instapay: "إنستاباي",
  card: "بطاقة",
  voucher: "كوبون",
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: "معلق",
  paid: "مدفوع",
  failed: "فشل",
  refunded: "مرتجع",
};

export const THEMES = [
  { id: "noor", name: "نور", desc: "ورق دافئ وأخضر هادئ — الافتراضي للمدرسين", colors: ["#fbf8f3", "#0e5c4a", "#c8912f"] },
  { id: "ufuq", name: "أفق", desc: "داكن بلمسة ليمونية — مناسب للمراجعات الليلية", colors: ["#12130f", "#c8d64a", "#f4f1e8"] },
  { id: "mursa", name: "مرسى", desc: "أزرق بحري ومرجاني — مناسب للسناتر", colors: ["#f3f7fa", "#0b4f6c", "#f26d5b"] },
  { id: "sahra", name: "صحراء", desc: "رملي تحريري — طباعة عريضة وحواف حادة", colors: ["#f7f0e1", "#8a5a2b", "#d9a441"] },
  { id: "layl", name: "ليل", desc: "أسود وذهبي — للباقات المميزة", colors: ["#0b0b0c", "#d4af37", "#f5f0e6"] },
  { id: "ward", name: "ورد", desc: "وردي هادئ — مناسب للمرحلة الإعدادية", colors: ["#fdf3f5", "#b04a63", "#e7a6b4"] },
  { id: "nil", name: "نيل", desc: "أخضر مائي وفيروزي — خفيف وسريع", colors: ["#f1faf7", "#0f766e", "#2dd4bf"] },
  { id: "qasr", name: "قصر", desc: "بنفسجي ملكي — للمحتوى المميز", colors: ["#f7f2fc", "#5b2c83", "#b98be0"] },
  { id: "hadid", name: "حديد", desc: "رمادي صناعي — جاد ومحايد", colors: ["#f4f4f5", "#3f3f46", "#a1a1aa"] },
  { id: "bahr", name: "بحر", desc: "سماوي فاتح — ودود للمرحلة الابتدائية", colors: ["#f0f9ff", "#0369a1", "#7dd3fc"] },
];

export const PLANS = [
  { id: "trial", name: "تجربة", price: 0, period: "مجانًا", students: "حتى ٥٠ طالب", features: ["١٤ يوم تجربة", "قالبين", "كوبونات", "بدون بطاقة"], limits: { students: 50, courses: 3, storageGb: 5 } },
  { id: "basic", name: "أساسي", price: 299, period: "شهري", students: "حتى ٣٠٠ طالب", features: ["دومين فرعي", "٥ قوالب", "رفع ٢٠ جيجا", "امتحانات وتصحيح آلي"], limits: { students: 300, courses: 10, storageGb: 20 } },
  { id: "pro", name: "احترافي", price: 599, period: "شهري", students: "حتى ٢٠٠٠ طالب", features: ["دومين مخصص + SSL", "القوالب العشرة", "مولّد امتحانات", "تقارير واتساب"], limits: { students: 2000, courses: 60, storageGb: 100 }, current: true },
  { id: "centre", name: "مركز", price: 1299, period: "شهري", students: "طلاب غير محدودين", features: ["عدة مدرسين", "فروع وقاعات", "مدير حساب", "تكامل بوابة دفع"], commission: 2, limits: { students: 100000, courses: 999, storageGb: 500 } },
  { id: "annual", name: "سنوي", price: 4990, period: "سنوي", students: "حتى ٢٠٠٠ طالب", features: ["خصم ٣٠٪ عن الشهري", "القوالب العشرة", "دومين مخصص", "أولوية دعم"], limits: { students: 2000, courses: 60, storageGb: 100 } },
  { id: "per-student", name: "بالطالب", price: 3, period: "شهري لكل طالب", students: "٣ ج.م لكل طالب", features: ["تدفع على قد طلابك", "بدون حد أدنى", "القوالب العشرة", "إلغاء في أي وقت"], limits: { students: 100000, courses: 999, storageGb: 500 } },
];

export const SITE_DEFAULT_CONTENT = {
  headline: "أكاديمية الفيزياء",
  subheadline: "١٤ سنة في تدريس الفيزياء للثانوية العامة. شرح من الصفر، وحل مسائل لحد ما الدرجة تبقى مضمونة.",
  ctaText: "ابدأ من أول درس",
  coursesTitle: "الكورسات المتاحة",
  aboutTitle: "عن المدرس",
  aboutText: "١٤ سنة في تدريس الفيزياء للثانوية العامة. شرح من الصفر، وحل مسائل لحد ما الدرجة تبقى مضمونة. الشرح بيبدأ من الأساسيات، وكل درس بيقفله امتحان قصير عشان تتأكد إنك فهمت قبل ما تكمل.",
  contactTitle: "تواصل",
  contactText: "سجّل، اختار الكورس، وابدأ أول درس في دقايق.",
};
