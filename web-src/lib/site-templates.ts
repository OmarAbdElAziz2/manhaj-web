export type SiteTemplate = { id: string; name: string; hint: string; hero: string; font: string; colors: string[] };

/** نفس قوالب السيرفر (lib/site.ts) — الاختلاف في اللون والخط وشكل الواجهة بس، والتخطيط واحد */
export const SITE_TEMPLATES: SiteTemplate[] = [
  { id: "nour", name: "نور", hint: "أخضر هادي وورق كريمي — للدروس والدعم", hero: "واجهة مقسومة: كلام يمين وصورة شمال", font: "Cairo", colors: ["#fbf8f3", "#0e5c4a", "#c8912f"] },
  { id: "layl", name: "ليل", hint: "غامق فخم بذهبي — للمحتوى المدفوع والباقات", hero: "صورة كاملة والكلام فوقها", font: "Tajawal", colors: ["#0d1020", "#7c6cff", "#f0c05a"] },
  { id: "madrasa", name: "مدرسة", hint: "رسمي بنبيتي — للمدارس والمراكز الكبيرة", hero: "واجهة مقسومة بحواف حادة", font: "Cairo", colors: ["#fdf8f4", "#8d1b2c", "#c9a227"] },
  { id: "markaz", name: "مركز", hint: "ألوان حيوية — للمراكز والسن الصغير", hero: "كلام في النص فوق لون مشبع", font: "Tajawal", colors: ["#fffdf6", "#5b3df5", "#ffc21a"] },
  { id: "souq", name: "سوق", hint: "أزرق عملي — للكتالوج والكورسات الكتير", hero: "واجهة مقسومة بجانب بيع", font: "Cairo", colors: ["#f6f8fc", "#1d4ed8", "#0ea5e9"] },
  { id: "aqlam", name: "أقلام", hint: "أبيض بسيط بلمسة تركواز — للكتابة واللغات", hero: "كلام في النص على أبيض", font: "Tajawal", colors: ["#ffffff", "#0f766e", "#f97316"] },
];

export const PROVIDER_TYPES = [
  { id: "teacher", label: "مدرس" },
  { id: "course_creator", label: "صانع كورسات" },
  { id: "centre", label: "سنتر أو أكاديمية" },
  { id: "skills", label: "مدرب مهارات" },
  { id: "language", label: "مدرس لغة" },
  { id: "university", label: "محاضر جامعي" },
  { id: "certification", label: "مدرب شهادات" },
];

export const STAGE_GROUPS: { label: string; items: string[] }[] = [
  { label: "ابتدائي", items: ["ابتدائي ١", "ابتدائي ٢", "ابتدائي ٣", "ابتدائي ٤", "ابتدائي ٥", "ابتدائي ٦"] },
  { label: "إعدادي", items: ["إعدادي ١", "إعدادي ٢", "إعدادي ٣"] },
  { label: "ثانوي", items: ["ثانوي ١", "ثانوي ٢", "ثانوي ٣"] },
  { label: "بعد الثانوي", items: ["جامعي", "كبار"] },
];

export const SUBJECT_LIST = ["رياضيات", "فيزياء", "كيمياء", "أحياء", "علوم", "لغة عربية", "لغة إنجليزية", "لغة فرنسية", "دراسات اجتماعية", "برمجة", "تصميم", "محاسبة", "تسويق", "تنمية بشرية", "تحضير شهادات"];
