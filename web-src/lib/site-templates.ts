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

/** التسميات الإنجليزية للعرض بس — القيم اللي بتتخزن على السيرفر تفضل عربية زي ما هي */
export const SITE_LABEL_EN: Record<string, string> = {
  "نور": "Nour", "ليل": "Layl", "مدرسة": "School", "مركز": "Centre", "سوق": "Market", "أقلام": "Aqlam",
  "أخضر هادي وورق كريمي — للدروس والدعم": "Calm green and cream paper — for lessons and support",
  "غامق فخم بذهبي — للمحتوى المدفوع والباقات": "Rich dark with gold — for paid content and plans",
  "رسمي بنبيتي — للمدارس والمراكز الكبيرة": "Formal burgundy — for schools and large centres",
  "ألوان حيوية — للمراكز والسن الصغير": "Vivid colours — for centres and younger ages",
  "أزرق عملي — للكتالوج والكورسات الكتير": "Practical blue — for catalogues and many courses",
  "أبيض بسيط بلمسة تركواز — للكتابة واللغات": "Simple white with a teal touch — for writing and languages",
  "واجهة مقسومة: كلام يمين وصورة شمال": "Split hero: text right, image left",
  "صورة كاملة والكلام فوقها": "Full image with the text over it",
  "واجهة مقسومة بحواف حادة": "Split hero with sharp edges",
  "كلام في النص فوق لون مشبع": "Centred text on a saturated colour",
  "واجهة مقسومة بجانب بيع": "Split hero with a sales column",
  "كلام في النص على أبيض": "Centred text on white",
  "مدرس": "Teacher", "صانع كورسات": "Course creator", "سنتر أو أكاديمية": "Centre or academy",
  "مدرب مهارات": "Skills coach", "مدرس لغة": "Language teacher", "محاضر جامعي": "University lecturer",
  "مدرب شهادات": "Certificates trainer",
  "ابتدائي": "Primary", "إعدادي": "Preparatory", "ثانوي": "Secondary", "بعد الثانوي": "Post-secondary",
  "ابتدائي ١": "Primary 1", "ابتدائي ٢": "Primary 2", "ابتدائي ٣": "Primary 3", "ابتدائي ٤": "Primary 4",
  "ابتدائي ٥": "Primary 5", "ابتدائي ٦": "Primary 6",
  "إعدادي ١": "Preparatory 1", "إعدادي ٢": "Preparatory 2", "إعدادي ٣": "Preparatory 3",
  "ثانوي ١": "Secondary 1", "ثانوي ٢": "Secondary 2", "ثانوي ٣": "Secondary 3",
  "جامعي": "University", "كبار": "Adults",
  "رياضيات": "Maths", "فيزياء": "Physics", "كيمياء": "Chemistry", "أحياء": "Biology", "علوم": "Science",
  "لغة عربية": "Arabic", "لغة إنجليزية": "English", "لغة فرنسية": "French", "دراسات اجتماعية": "Social studies",
  "برمجة": "Programming", "تصميم": "Design", "محاسبة": "Accounting", "تسويق": "Marketing",
  "تنمية بشرية": "Personal development", "تحضير شهادات": "Certificate preparation",
};

export function siteLabelEn(ar: string): string {
  return SITE_LABEL_EN[ar] || ar;
}
