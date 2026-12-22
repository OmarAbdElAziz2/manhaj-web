/** أنواع ومساعدات الكورس — مشتركة بين الباني وصفحة الكورس ولوحة المدرس */

export type LessonKind = "video" | "pdf" | "text" | "quiz";

export type Lesson = {
  _id: string;
  title: string;
  order: number;
  unitId: string;
  kind: LessonKind;
  durationSec: number;
  published: boolean;
  free?: boolean;
  videoKey?: string;
  content?: string;
  summary?: string;
  completionRule?: string;
  checkpoints?: any[];
  allowDownload?: boolean;
  audioUrl?: string;
};

export type Unit = {
  _id: string;
  title: string;
  order: number;
  chapterId: string;
  drip?: string;
  unlockAt?: string | null;
};

export type Chapter = { _id: string; title: string; order: number };

export type Course = {
  _id: string;
  title: string;
  subtitle?: string;
  description?: string;
  grade?: string;
  subject?: string;
  price?: number;
  currency?: string;
  published?: boolean;
  discountPercent?: number;
  cap?: number;
  startsAt?: string | null;
  endsAt?: string | null;
  certificate?: boolean;
  visibility?: "public" | "link";
  cover?: string;
  level?: string;
  language?: string;
  outcomes?: string[];
  faq?: { q: string; a: string }[];
  dripMode?: string;
  instructor?: { name?: string; bio?: string; avatar?: string };
  chapters: Chapter[];
  units: Unit[];
  lessons: Lesson[];
  createdAt?: string;
  updatedAt?: string;
};

export const KIND_LABEL: Record<string, string> = {
  video: "فيديو",
  pdf: "ملف PDF",
  text: "شرح مكتوب",
  quiz: "اختبار",
};

export const KIND_ICON: Record<string, string> = { video: "▶", pdf: "📄", text: "✎", quiz: "✓" };

export const CURRENCIES: { code: string; label: string }[] = [
  { code: "EGP", label: "جنيه مصري" },
  { code: "SAR", label: "ريال سعودي" },
  { code: "AED", label: "درهم إماراتي" },
  { code: "USD", label: "دولار" },
  { code: "KWD", label: "دينار كويتي" },
];

export const CURRENCY_SYMBOL: Record<string, string> = {
  EGP: "ج.م",
  SAR: "ر.س",
  AED: "د.إ",
  USD: "$",
  KWD: "د.ك",
};

export const COMPLETION_RULES: { id: string; label: string }[] = [
  { id: "watch90", label: "يتفرّج على ٩٠٪ من الفيديو" },
  { id: "watch100", label: "يتفرّج على الفيديو كامل" },
  { id: "scroll", label: "يفتح الشرح المكتوب للنهاية" },
  { id: "manual", label: "المدرس بيعلّم إنه خلص" },
];

export const DRIP_MODES: { id: string; label: string; hint: string }[] = [
  { id: "open", label: "كل الدروس مفتوحة", hint: "الطالب يمشي بالترتيب اللي يحبه" },
  { id: "sequential", label: "بالترتيب", hint: "مايفتحش درس غير لما يخلص اللي قبله" },
  { id: "scheduled", label: "بمواعيد", hint: "كل وحدة بتفتح في تاريخ محدد" },
];

export function sortByOrder<T extends { order?: number }>(list: T[]): T[] {
  return [...(list || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
}

export function lessonsOf(course: Course, unitId: string): Lesson[] {
  return sortByOrder((course.lessons || []).filter((l) => String(l.unitId) === String(unitId)));
}

export function unitsOf(course: Course, chapterId: string): Unit[] {
  return sortByOrder((course.units || []).filter((u) => String(u.chapterId) === String(chapterId)));
}

export function courseStats(course: Course) {
  const lessons = course.lessons || [];
  const published = lessons.filter((l) => l.published);
  const totalSec = lessons.reduce((n, l) => n + (l.durationSec || 0), 0);
  return {
    chapters: (course.chapters || []).length,
    units: (course.units || []).length,
    lessons: lessons.length,
    publishedLessons: published.length,
    freeLessons: lessons.filter((l) => l.free).length,
    totalSec,
    hours: Math.round((totalSec / 3600) * 10) / 10,
    completionPct: lessons.length ? Math.round((published.length / lessons.length) * 100) : 0,
  };
}

export function finalPrice(course: Course): number {
  const price = Number(course.price || 0);
  const off = Math.max(0, Math.min(100, Number(course.discountPercent || 0)));
  return Math.round((price - (price * off) / 100) * 100) / 100;
}

/** الترجمة الإنجليزية لنصوص الكورس المشتركة — المفتاح هو النص العربي نفسه */
export const LABEL_EN: Record<string, string> = {
  "فيديو": "Video", "ملف PDF": "PDF file", "شرح مكتوب": "Written explanation", "اختبار": "Quiz",
  "جنيه مصري": "Egyptian pound", "ريال سعودي": "Saudi riyal", "درهم إماراتي": "UAE dirham",
  "دولار": "US dollar", "دينار كويتي": "Kuwaiti dinar",
  "يتفرّج على ٩٠٪ من الفيديو": "Watches 90% of the video", "يتفرّج على الفيديو كامل": "Watches the whole video",
  "يفتح الشرح المكتوب للنهاية": "Opens the written explanation to the end", "المدرس بيعلّم إنه خلص": "The teacher marks it complete",
  "كل الدروس مفتوحة": "All lessons open", "الطالب يمشي بالترتيب اللي يحبه": "Students go in whatever order they like",
  "بالترتيب": "In order", "مايفتحش درس غير لما يخلص اللي قبله": "A lesson opens only after the previous one is done",
  "بمواعيد": "On a schedule", "كل وحدة بتفتح في تاريخ محدد": "Each unit opens on a set date",
  "مجاني": "Free", "كورس جديد": "New course",
};

export function labelEn(ar: string): string {
  return LABEL_EN[ar] || ar;
}

export function priceLabel(course: Course, locale = "ar"): string {
  const p = finalPrice(course);
  if (p <= 0) return locale === "ar" ? "مجاني" : "Free";
  const cur = course.currency || "EGP";
  const sym = cur === "EGP" ? (locale === "ar" ? "ج.م" : "EGP") : (CURRENCY_SYMBOL[cur] || cur);
  return `${new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-GB", { maximumFractionDigits: 2 }).format(p)} ${sym}`;
}

export function lessonDuration(sec?: number): string {
  const s = Number(sec || 0);
  if (!s) return "—";
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${new Intl.NumberFormat("ar-EG").format(m)}:${String(r).padStart(2, "0")}`;
}

/** يقرأ "١٢:٣٠" أو "12:30" أو "750" ويرجّع ثواني */
export function parseDuration(value: string): number {
  const clean = (value || "").replace(/[^\d:]/g, "");
  if (!clean) return 0;
  if (clean.includes(":")) {
    const [m, s] = clean.split(":");
    return (Number(m) || 0) * 60 + (Number(s) || 0);
  }
  return Number(clean) || 0;
}

export function toDurationInput(sec?: number): string {
  const s = Number(sec || 0);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

export const emptyCourse = (): Course => ({
  _id: "",
  title: "كورس جديد",
  chapters: [],
  units: [],
  lessons: [],
  price: 0,
  currency: "EGP",
  discountPercent: 0,
  cap: 0,
  published: false,
  certificate: false,
  visibility: "public",
  dripMode: "open",
  outcomes: [],
  faq: [],
});
