const RAW_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:4000";
export const API_BASE = RAW_BASE.replace(/\/+$/, "");

/** المسار الأساسي للنشر (GitHub Pages بيفصل الموقع تحت /manhaj-web) */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** انتقال كامل لمسار داخل التطبيق مع مراعاة المسار الأساسي */
export function go(path: string) {
  window.location.href = `${BASE_PATH}${path.startsWith("/") ? path : `/${path}`}`;
}

const STORAGE_KEY = "mh_auth";

export type StoredAuth = {
  token: string;
  userId?: string;
  tenantId?: string | null;
  role?: string;
  name?: string;
  tenantName?: string;
  tenantSlug?: string;
};

export class ApiError extends Error {
  code: string;
  status: number;
  fields?: Record<string, string>;
  data: any;
  constructor(code: string, status: number, data?: any, fields?: Record<string, string>) {
    super(code);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.data = data;
    this.fields = fields;
  }
}

export function getStoredAuth(): StoredAuth | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.token ? parsed : null;
  } catch {
    return null;
  }
}

export function setStoredAuth(value: StoredAuth | null) {
  if (typeof window === "undefined") return;
  if (!value) window.localStorage.removeItem(STORAGE_KEY);
  else window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
}

export function getToken(): string | null {
  return getStoredAuth()?.token ?? null;
}


/* ===== كاش القراءات: نفس البيانات تظهر فورًا لو رجعنا لنفس الصفحة ===== */
const CACHE_PREFIX = "mhc:";
/** طلبات GET الشغالة دلوقتي — لمنع تكرار نفس الطلب من أكتر من مكوّن */
const INFLIGHT = new Map<string, Promise<any>>();
const CACHE_TTL_MS = 30_000;
/** قراءات شبه ثابتة: صلاحية أطول + تحديث في الخلفية (stale-while-revalidate) */
const STABLE_TTL_MS = 5 * 60_000;
const STABLE_PATHS = ["/features", "/plans", "/certificate-templates", "/subscription", "/directory"];
const ttlFor = (url: string) => (STABLE_PATHS.some((p) => url.includes("/api/v1" + p)) ? STABLE_TTL_MS : CACHE_TTL_MS);

function cacheGet(url: string): any | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(CACHE_PREFIX + url);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - parsed.at > ttlFor(url)) return null;
    return parsed.data;
  } catch { return null; }
}

function cacheSet(url: string, data: any) {
  if (typeof window === "undefined") return;
  try { window.sessionStorage.setItem(CACHE_PREFIX + url, JSON.stringify({ at: Date.now(), data })); } catch {}
}

/** أي كتابة بتلغي الكاش — عشان ماتشوفش بيانات قديمة بعد تعديل */
export function clearApiCache() {
  if (typeof window === "undefined") return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) keys.push(k);
    }
    keys.forEach((k) => window.sessionStorage.removeItem(k));
  } catch {}
}

export type ApiOptions = {
  method?: string;
  body?: any;
  token?: string | null;
  query?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  noCache?: boolean;
};

/** Calls /api/v1/<path> with JSON body and bearer token; throws ApiError on failure. */
export async function api<T = any>(path: string, opts: ApiOptions = {}): Promise<T> {
  const { method = "GET", body, query, signal } = opts;
  const cacheable = method === "GET" && !opts.noCache;
  const token = opts.token === undefined ? getToken() : opts.token;
  let url = `${API_BASE}/api/v1${path.startsWith("/") ? path : `/${path}`}`;
  if (query) {
    const qs = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });
    const s = qs.toString();
    if (s) url += (url.includes("?") ? "&" : "?") + s;
  }
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (token) headers.authorization = `Bearer ${token}`;
  if (cacheable) {
    const hit = cacheGet(url);
    if (hit) return hit as T;
  }
  // منع تكرار نفس الطلب: لو نفس الـGET شغال دلوقتي، نرجّع نفس الـPromise
  if (method === "GET") {
    const inflight = INFLIGHT.get(url);
    if (inflight) return inflight as Promise<T>;
  }
  const run = (async () => {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (e: any) {
    if (e?.name === "AbortError") throw e;
    throw new ApiError("NETWORK_ERROR", 0, { detail: "مقدرناش نوصل للسيرفر" });
  }
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (res.status === 401 && typeof window !== "undefined") {
    // «الجلسة خلصت» معناها إن كان فيه جلسة فعلًا. الزائر اللي مالوش جلسة على صفحة عامة
    // مايتطردش لصفحة الدخول برسالة كاذبة — الصفحة العامة بتكمل عادي.
    const hadToken = !!token;
    if (hadToken) { try { window.localStorage.removeItem(STORAGE_KEY); } catch {} }
    const here = window.location.pathname + window.location.search;
    const rel = here.replace(BASE_PATH, "") || "/";
    // صفحات بتتفتح لزائر من غير جلسة (المتجر، صفحة الكورس، الباقات، الدخول…)
    const PUBLIC_PREFIXES = ["/s", "/course", "/plans", "/auth", "/admin", "/verify", "/directory", "/providers", "/contests", "/status", "/docs", "/start"];
    const onPublic = rel === "/" || PUBLIC_PREFIXES.some((p) => rel === p || rel.startsWith(p + "/") || rel.startsWith(p + "?"));
    if (hadToken && !onPublic) {
      window.location.href = `${BASE_PATH}/auth/?expired=1&next=${encodeURIComponent(rel)}`;
    } else if (hadToken && rel.startsWith("/admin") && !rel.startsWith("/admin/?")) {
      // جلسة الإدارة خلصت: بوابة الإدارة هي اللي تعرض الدخول، مش فورم المدرسين
      window.location.href = `${BASE_PATH}/admin/?expired=1&next=${encodeURIComponent(rel)}`;
    }
    throw new ApiError("UNAUTHENTICATED", 401, data);
  }
  if (!res.ok || data?.ok === false) {
    const code = data?.error || `HTTP_${res.status}`;
    // ميزة مقفولة: بنسجلها عشان الهيكل يعرض بانر «ترقّي الباقة» فوق أي صفحة
    if (code === "FEATURE_DISABLED" && typeof window !== "undefined") {
      notifyFeatureBlock({
        featureName: data?.featureName || data?.feature || "",
        plansText: data?.plansText || "",
        upgradeUrl: data?.upgradeUrl || "/plans/",
      });
    }
    throw new ApiError(code, res.status, data, data?.fields);
  }
  if (!cacheable) clearApiCache();
  else cacheSet(url, data);
  return data as T;
  })();

  if (method !== "GET") return run;
  INFLIGHT.set(url, run);
  try {
    return await run;
  } finally {
    INFLIGHT.delete(url);
  }
}

export type FeatureBlock = { featureName: string; plansText: string; upgradeUrl: string };
let featureBlock: FeatureBlock | null = null;
const featureListeners = new Set<(b: FeatureBlock | null) => void>();

export function notifyFeatureBlock(b: FeatureBlock | null) {
  featureBlock = b;
  featureListeners.forEach((fn) => fn(b));
}
export function subscribeFeatureBlock(fn: (b: FeatureBlock | null) => void) {
  featureListeners.add(fn);
  return () => { featureListeners.delete(fn); };
}
export function currentFeatureBlock() { return featureBlock; }

export function errorMessage(e: any): string {
  const code = e?.code || e?.error || "";
  const map: Record<string, string> = {
    NETWORK_ERROR: "مقدرناش نوصل للسيرفر. اتأكد من الاتصال.",
    INVALID_CREDENTIALS: "البريد أو الباسورد غلط.",
    UNAUTHENTICATED: "لازم تسجل الدخول الأول.",
    FORBIDDEN: "مش مسموح لك بالإجراء ده.",
    TENANT_NOT_FOUND: "الأكاديمية مش موجودة بالكود ده.",
    WRONG_TENANT: "الحساب ده مش تابع للأكاديمية دي.",
    INVALID_PARENT_CODE: "كود ولي الأمر مش صحيح.",
    VALIDATION_ERROR: "بيانات ناقصة أو غير صالحة.",
    RATE_LIMITED: "محاولات كتير — استنى شوية وجرّب تاني.",
    COURSE_NOT_FOUND: "الكورس مش موجود.",
    PAYWALL: "الدرس ده مقفول — لازم تشترك في الكورس الأول.",
    PAYMENT_REQUIRED: "محتاج اشتراك مفعّل.",
    NOT_FOUND: "الحاجة المطلوبة مش موجودة.",
    EXAM_NOT_AVAILABLE: "الامتحان مش متاح.",
    NO_ACTIVE_ATTEMPT: "مفيش محاولة امتحان مفتوحة.",
    COUPON_INVALID: "الكوبون مش صحيح.",
    COUPON_LIMIT_REACHED: "الكوبون خلص.",
    COUPON_EXPIRED: "الكوبون منتهي.",
    COUPON_WRONG_COURSE: "الكوبون ده لكورس تاني.",
    VOUCHER_INVALID_OR_USED: "الكود مش صحيح أو مستخدم قبل كده.",
    REFERRAL_INVALID: "كود الإحالة مش صحيح.",
    REFERRAL_ALREADY_USED: "استخدمت كود الإحالة قبل كده.",
    REFERRAL_LIMIT: "كود الإحالة وصل للحد الأقصى.",
    PLAN_LIMIT_COURSES: "وصلت لحد الكورسات في باقتك.",
    INSUFFICIENT_BALANCE: "الرصيد المتاح مش كفاية.",
    PROVIDER_NOT_CONFIGURED: "مزوّد الدفع مش مظبوط — كمّل المفاتيح من إعدادات الدفع، أو رجّع الوضع تجريبي.",
    IFRAME_ID_INVALID: "iframe ID لازم يكون أرقام بس.",
    INTEGRATION_ID_INVALID: "Integration ID لازم يكون أرقام بس.",
    MOCK_ONLY_IN_TEST_MODE: "الوضع التجريبي بس هو اللي بيستخدم mock — حوّل الوضع لـtest الأول.",
    ALL_PAID: "كل الأقساط مدفوعة.",
    ALREADY_DECIDED: "الطلب محسوم قبل كده.",
    CONTEST_NOT_FOUND: "المسابقة مش موجودة.",
    ALREADY_SUBMITTED: "سلّمت قبل كده.",
    CONTEST_NOT_STARTED: "المسابقة لسه مبدأتش.",
    CONTEST_ENDED: "المسابقة خلصت.",
    TIME_UP: "الوقت خلص.",
    NO_IMAGES: "مفيش صور مرفوعة.",
    NOT_ENROLLED: "الطالب مش مشترك في الكورس.",
    COURSE_NOT_COMPLETED: "الكورس لسه مكتملش.",
    TENANT_SLUG_REQUIRED: "اكتب كود الأكاديمية.",
    TENANT_REQUIRED: "اكتب كود الأكاديمية.",
    INVALID_INPUT: "البيانات ناقصة أو الباسورد أقل من ٦ حروف.",
    ADMIN_SETUP_REQUIRED: "إعداد الأدمن غير مفعّل على السيرفر.",
    FEATURE_DISABLED: "الميزة دي مش مفعّلة في باقتك. كلّم إدارة المنصة لو محتاجها.",
    ACCOUNT_SUSPENDED: "حسابك موقوف من إدارة المنصة — كلّمهم لتفعيله تاني.",
    TENANT_SUSPENDED: "أكاديميتك موقوفة من إدارة المنصة — كلّمهم لتفعيلها.",
    INVALID_BACKUP: "الملف مش نسخة احتياطية صحيحة من منهاج — تأكد إنه الملف اللي نزّلته من زر «نسخة احتياطية».",
    SLUG_TAKEN: "كود الأكاديمية مستخدم بالفعل — اختار كود تاني.",
    CONFIRM_REQUIRED: "لازم تكتب كود الأكاديمية للتأكيد.",
    TOOL_NOT_FOR_SALE: "الأداة دي مش متاحة للشراء المنفرد.",
    TOOL_NOT_FOUND: "الأداة مش موجودة.",
    TEMPLATE_NOT_FOUND: "قالب الشهادة مش موجود.",
    NO_STUDENTS: "اختار طالب أو كورس فيه طلاب.",
    IMPORT_FAILED: "الاستيراد فشل — الملف ناقص أو فيه تعارض في البيانات.",
    EMAIL_TAKEN: "الإيميل ده مستخدم لحساب تاني — استخدم إيميل مختلف.",
    AMBIGUOUS_EMAIL: "الإيميل ده متسجل في أكتر من أكاديمية — اكتب كود الأكاديمية.",
    TEAM_NO_PERM: "دورك في الفريق مش مسموح له بالجزء ده.",
    MEMBER_NOT_FOUND: "العضو مش موجود في أكاديميتك.",
    STUDENT_NOT_FOUND: "الطالب مش موجود في أكاديميتك.",
    COURSE_NOT_FOUND_OR_FOREIGN: "الكورس مش موجود في أكاديميتك.",
  };
  // أي رسالة عربية جاية من السيرفر (hint / message / detail) بتوصل للمستخدم زي ما هي
  const fromServer = [e?.data?.hint, e?.hint, e?.data?.message, e?.data?.detail]
    .find((v) => typeof v === "string" && /[\u0600-\u06FF]/.test(v));
  if (map[code]) return fromServer && (code === "FEATURE_DISABLED" || code === "ACCOUNT_SUSPENDED" || code === "TENANT_SUSPENDED" || code === "INVALID_BACKUP" || code === "CONFIRM_REQUIRED" || code === "EMAIL_TAKEN" || code === "AMBIGUOUS_EMAIL" || code === "SLUG_TAKEN" || code === "VALIDATION_ERROR" || code === "INVALID_INPUT") ? String(fromServer) : map[code];
  if (e?.fields && typeof e.fields === "object") {
    const first = Object.values(e.fields)[0];
    if (typeof first === "string") return first;
  }
  if (fromServer) return String(fromServer);
  return code ? `حصل خطأ: ${code}` : "حصل خطأ غير متوقع.";
}

export function fieldError(e: any, field: string): string | undefined {
  return e?.fields?.[field];
}

export function newIdempotencyKey(prefix = "ui"): string {
  const rnd = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().slice(0, 12)
    : Math.random().toString(36).slice(2, 12);
  return `${prefix}-${Date.now().toString(36)}-${rnd}`;
}

/**
 * قراءة مجمّعة: طلب واحد بيرجع كل بيانات الصفحة، ولو السيرفر مش داعمها بترجع للطلبات الفردية.
 */
export async function apiBundle<T extends Record<string, any>>(paths: string[], opts: { token?: string | null } = {}): Promise<Partial<T>> {
  try {
    const res = await api<any>(`/bundle?p=${paths.join(",")}`, { token: opts.token, noCache: true });
    if (res?.parts) return res.parts as Partial<T>;
  } catch {}
  const out: Record<string, any> = {};
  const settled = await Promise.allSettled(paths.map((p) => api<any>(`/${p}`, { token: opts.token })));
  settled.forEach((r, i) => { if (r.status === "fulfilled") out[paths[i]] = r.value; });
  return out as Partial<T>;
}
