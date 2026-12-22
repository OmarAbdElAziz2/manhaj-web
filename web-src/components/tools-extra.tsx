"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Field, Input, Notice, Select } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";

type Any = any;

/** ترجمة محلية مختصرة + خريطة رسائل محرّك الحساب */
const ERR_EN: Record<string, string> = {
  "دالة غير معروفة": "Unknown function",
  "رمز غير معروف": "Unknown symbol",
  "تعبير غير مكتمل": "Incomplete expression",
  "تعبير غير صالح": "Invalid expression",
  "خطأ": "Error",
};

function useLT() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  return { locale, L };
}

/* ============ محرّك حساب آمن للتعبيرات الرياضية ============ */
export function evalExpr(src: string, x = 0): number {
  let i = 0;
  const s = src.replace(/\s+/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
  const peek = () => s[i];
  const eat = (c: string) => { if (s[i] === c) { i++; return true; } return false; };
  function parseExpr(): number {
    let v = parseTerm();
    for (;;) {
      if (eat("+")) v += parseTerm();
      else if (eat("-")) v -= parseTerm();
      else return v;
    }
  }
  function parseTerm(): number {
    let v = parseUnary();
    for (;;) {
      if (eat("*")) v *= parseUnary();
      else if (eat("/")) v /= parseUnary();
      else return v;
    }
  }
  function parseUnary(): number {
    if (eat("-")) return -parseUnary();
    if (eat("+")) return parseUnary();
    return parsePower();
  }
  function parsePower(): number {
    const base = parseAtom();
    if (eat("^")) return Math.pow(base, parseUnary());
    return base;
  }
  function parseAtom(): number {
    if (eat("(")) { const v = parseExpr(); eat(")"); return v; }
    const start = i;
    while (i < s.length && /[0-9.]/.test(s[i])) i++;
    if (i > start) return parseFloat(s.slice(start, i));
    if (/[a-zA-Z]/.test(peek() || "")) {
      let name = "";
      while (i < s.length && /[a-zA-Z]/.test(s[i])) name += s[i++];
      if (eat("(")) {
        const arg = parseExpr(); eat(")");
        const fn: Record<string, (v: number) => number> = {
          sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt, abs: Math.abs,
          log: Math.log10, ln: Math.log, exp: Math.exp,
          asin: Math.asin, acos: Math.acos, atan: Math.atan,
        };
        const f = fn[name.toLowerCase()];
        if (!f) throw new Error("دالة غير معروفة");
        return f(arg);
      }
      const lname = name.toLowerCase();
      if (lname === "x") return x;
      if (lname === "pi") return Math.PI;
      if (lname === "e") return Math.E;
      throw new Error("رمز غير معروف");
    }
    throw new Error("تعبير غير مكتمل");
  }
  const v = parseExpr();
  if (i < s.length) throw new Error("تعبير غير صالح");
  return v;
}

const fmt = (v: number) => {
  if (!isFinite(v)) return "—";
  const r = Math.round(v * 1e6) / 1e6;
  return String(r);
};

/* ============ أدوات ============ */

export function PointsTool({ students }: { students: Any[] }) {
  const { L } = useLT();
  const [rows, setRows] = useState<{ studentId: string; name: string; points: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [reason, setReason] = useState(L("مشاركة", "Participation"));

  const load = useCallback(async () => {
    try {
      const res = await api<Any>("/behavior-points");
      setRows(res.totals || []);
      setErr("");
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const award = async (studentId: string, points: number) => {
    setBusy(true);
    try {
      await api("/behavior-points", { method: "POST", body: { studentId, points, reason } });
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="small muted">{L("بجيب نقاط الطلاب…", "Loading the students' points…")}</p>;

  return (
    <div className="stack-sm">
      <p className="small muted" style={{ marginTop: 0 }}>{L("النقط بتتخزن على السيرفر، فبتظهر من أي جهاز وبتتحسب في ترتيب الطلاب.", "Points are stored on the server, so they show on any device and count towards the student ranking.")}</p>
      {err && <p className="small" style={{ color: "#b3261e" }}>{err}</p>}
      <Input placeholder={L("سبب النقطة (مشاركة، واجب…)", "Reason for the point (participation, homework…)")} value={reason} onChange={(e) => setReason(e.target.value)} />
      <div style={{ display: "grid", gap: ".35rem" }}>
        {rows.length === 0 && <p className="small muted">{L("مفيش طلاب لسه.", "No students yet.")}</p>}
        {rows.map((r, idx) => (
          <div key={r.studentId} className="row-between" style={{ background: "var(--surface-2)", borderRadius: 10, padding: ".45rem .6rem" }}>
            <span className="small">{idx + 1}. {r.name}</span>
            <span className="row" style={{ gap: ".3rem", alignItems: "center" }}>
              <b className="tabular">{r.points}</b>
              <Button size="sm" disabled={busy} onClick={() => award(r.studentId, 1)}>+1</Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => award(r.studentId, -1)}>−1</Button>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EquationsTool() {
  const { L } = useLT();
  const [src, setSrc] = useState("x^2 + 1/2 = 5");
  const pretty = useMemo(() => {
    const sup: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
    return src
      .replace(/\^(\-?\d+)/g, (_m, d: string) => (d.startsWith("-") ? "⁻" : "") + [...d.replace("-", "")].map((c) => sup[c] || c).join(""))
      .replace(/sqrt\(([^)]*)\)/g, "√($1)")
      .replace(/pi/g, "π")
      .replace(/\*/g, "×");
  }, [src]);
  return (
    <div className="stack-sm">
      <p className="small muted" style={{ marginTop: 0 }}>{L("اكتب المعادلة بالشكل العادي (x^2، 1/2، sqrt(2)) وهتطلع جاهزة للنسخ أو للعرض على الشاشة.", "Type the equation in plain form (x^2, 1/2, sqrt(2)) and it comes out ready to copy or show on screen.")}</p>
      <Input value={src} onChange={(e) => setSrc(e.target.value)} dir="ltr" />
      <div style={{ fontSize: "1.8rem", textAlign: "center", padding: "1rem", background: "var(--surface-2)", borderRadius: 12, direction: "ltr", fontFamily: "serif" }}>{pretty || "—"}</div>
      <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
        {["x^2", "sqrt(", "1/2", "π", "≤", "≥", "×", "÷"].map((t) => (
          <Button key={t} size="sm" variant="ghost" onClick={() => setSrc((v) => v + t)}>{t}</Button>
        ))}
        <Button size="sm" onClick={() => { navigator.clipboard?.writeText(pretty); }}>{L("انسخ", "Copy")}</Button>
      </div>
    </div>
  );
}

export function GrapherTool() {
  const { L } = useLT();
  const [expr, setExpr] = useState("sin(x)");
  const [range, setRange] = useState(10);
  const [err, setErr] = useState("");
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const w = (cv.width = cv.clientWidth * 2), h = (cv.height = 360);
    const ctx = cv.getContext("2d"); if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, sc = w / (range * 2);
    ctx.strokeStyle = "#d0d5dd"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
    ctx.strokeStyle = "#0e5c4a"; ctx.lineWidth = 4; ctx.beginPath();
    let started = false;
    for (let px = 0; px <= w; px += 2) {
      const x = (px - cx) / sc;
      let y = NaN;
      try { y = evalExpr(expr, x); } catch { }
      const py = cy - y * sc;
      if (!isFinite(py) || Math.abs(py) > 1e6) { started = false; continue; }
      if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
    }
    ctx.stroke();
    try { evalExpr(expr, 1); setErr(""); } catch (e: Any) { const m = e?.message || "تعبير غير صالح"; setErr(L(m, ERR_EN[m] || "Invalid expression")); }
  }, [expr, range]);
  return (
    <div className="stack-sm">
      <p className="small muted" style={{ marginTop: 0 }}>{L("اكتب الدالة (sin, cos, sqrt, log, ln, abs, pi) وشوف الرسم فورًا.", "Type the function (sin, cos, sqrt, log, ln, abs, pi) and see the plot instantly.")}</p>
      <div className="row" style={{ gap: ".4rem" }}>
        <Input value={expr} onChange={(e) => setExpr(e.target.value)} dir="ltr" placeholder="x^2 - 3" />
        <Select value={String(range)} onChange={(e) => setRange(Number(e.target.value))}>
          <option value="5">{L("مدى ٥", "Range 5")}</option><option value="10">{L("مدى ١٠", "Range 10")}</option><option value="20">{L("مدى ٢٠", "Range 20")}</option>
        </Select>
      </div>
      {err && <Notice>{err}</Notice>}
      <canvas ref={ref} style={{ width: "100%", height: 360, background: "#fff", borderRadius: 12, border: "1px solid var(--line)" }} />
    </div>
  );
}

export function CalculatorTool() {
  const { L } = useLT();
  const [src, setSrc] = useState("");
  const [hist, setHist] = useState<{ e: string; v: string }[]>([]);
  const push = (t: string) => setSrc((v) => v + t);
  const run = () => {
    try {
      const v = fmt(evalExpr(src));
      setHist((h) => [{ e: src, v }, ...h].slice(0, 12));
      setSrc(v);
    } catch (e: Any) { const m = e?.message || "خطأ"; setSrc(""); setHist((h) => [{ e: src, v: L(m, ERR_EN[m] || "Error") }, ...h].slice(0, 12)); }
  };
  const keys = ["7", "8", "9", "/", "4", "5", "6", "*", "1", "2", "3", "-", "0", ".", "(", ")", "^", "+", "sqrt(", "pi"];
  return (
    <div className="stack-sm">
      <Input value={src} onChange={(e) => setSrc(e.target.value)} dir="ltr" placeholder="2+2*3" style={{ fontSize: "1.2rem", textAlign: "left" }} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: ".3rem" }}>
        {keys.map((k) => <Button key={k} size="sm" variant="ghost" onClick={() => push(k)}>{k === "*" ? "×" : k === "/" ? "÷" : k}</Button>)}
        <Button size="sm" onClick={run}>‏=</Button>
        <Button size="sm" variant="ghost" onClick={() => setSrc("")}>C</Button>
      </div>
      {hist.length > 0 && (
        <div className="stack-sm" style={{ marginTop: ".4rem" }}>
          <span className="small muted">{L("آخر العمليات", "Recent calculations")}</span>
          {hist.map((h, i) => <div key={i} className="small tabular" dir="ltr" style={{ textAlign: "left" }}>{h.e} = {h.v}</div>)}
        </div>
      )}
    </div>
  );
}

export function ProblemsTool() {
  const { L } = useLT();
  const [kind, setKind] = useState("mul");
  const [i, setI] = useState(0);
  const [show, setShow] = useState(false);
  const make = (k: string, seed: number) => {
    const r = (n: number) => ((seed * 9301 + 49297) % 233280) % n;
    if (k === "mul") { const a = r(9) + 2, b = r(9) + 2; return { q: `${a} × ${b} = ?`, a: String(a * b) }; }
    if (k === "frac") { const a = r(5) + 1, b = r(5) + 2, c = r(5) + 1, d = r(5) + 2; return { q: `${a}/${b} + ${c}/${d} = ?`, a: fmt(a / b + c / d) }; }
    if (k === "pct") { const a = (r(18) + 2) * 5, b = (r(8) + 1) * 10; return { q: L(`${b}% من ${a} = ؟`, `${b}% of ${a} = ?`), a: fmt((a * b) / 100) }; }
    const a = r(9) + 2, b = r(9) + 2, c = r(5) + 1; return { q: `${a} + ${b} × ${c} = ?`, a: String(a + b * c) };
  };
  const p = useMemo(() => make(kind, i + 1), [kind, i]);
  return (
    <div className="stack-sm">
      <Select value={kind} onChange={(e) => { setKind(e.target.value); setShow(false); }}>
        <option value="mul">{L("جدول الضرب", "Times tables")}</option><option value="frac">{L("جمع كسور", "Adding fractions")}</option>
        <option value="pct">{L("نسبة مئوية", "Percentages")}</option><option value="mix">{L("ترتيب العمليات", "Order of operations")}</option>
      </Select>
      <div style={{ fontSize: "2rem", textAlign: "center", padding: "1.2rem", background: "var(--surface-2)", borderRadius: 12 }}>{p.q}</div>
      <div className="row" style={{ gap: ".4rem", justifyContent: "center" }}>
        <Button onClick={() => setShow((v) => !v)}>{show ? L("اخفي الإجابة", "Hide the answer") : L("اعرض الإجابة", "Show the answer")}</Button>
        <Button variant="ghost" onClick={() => { setI((v) => v + 1); setShow(false); }}>{L("مسألة جديدة", "New problem")}</Button>
      </div>
      {show && <div className="small" style={{ textAlign: "center", color: "#0e5c4a", fontWeight: 700 }}>{L("الإجابة:", "Answer:")} {p.a}</div>}
    </div>
  );
}

const ELEMENTS = [
  { n: 1, s: "H", ar: "هيدروجين", m: 1.008 }, { n: 2, s: "He", ar: "هيليوم", m: 4.003 },
  { n: 3, s: "Li", ar: "ليثيوم", m: 6.94 }, { n: 4, s: "Be", ar: "بيريليوم", m: 9.012 },
  { n: 5, s: "B", ar: "بورون", m: 10.81 }, { n: 6, s: "C", ar: "كربون", m: 12.011 },
  { n: 7, s: "N", ar: "نيتروجين", m: 14.007 }, { n: 8, s: "O", ar: "أكسجين", m: 15.999 },
  { n: 9, s: "F", ar: "فلور", m: 18.998 }, { n: 10, s: "Ne", ar: "نيون", m: 20.18 },
  { n: 11, s: "Na", ar: "صوديوم", m: 22.99 }, { n: 12, s: "Mg", ar: "ماغنسيوم", m: 24.305 },
  { n: 13, s: "Al", ar: "ألومنيوم", m: 26.982 }, { n: 14, s: "Si", ar: "سيليكون", m: 28.085 },
  { n: 15, s: "P", ar: "فوسفور", m: 30.974 }, { n: 16, s: "S", ar: "كبريت", m: 32.06 },
  { n: 17, s: "Cl", ar: "كلور", m: 35.45 }, { n: 18, s: "Ar", ar: "أرجون", m: 39.948 },
  { n: 19, s: "K", ar: "بوتاسيوم", m: 39.098 }, { n: 20, s: "Ca", ar: "كالسيوم", m: 40.078 },
  { n: 24, s: "Cr", ar: "كروم", m: 51.996 }, { n: 25, s: "Mn", ar: "منجنيز", m: 54.938 },
  { n: 26, s: "Fe", ar: "حديد", m: 55.845 }, { n: 29, s: "Cu", ar: "نحاس", m: 63.546 },
  { n: 30, s: "Zn", ar: "زنك", m: 65.38 }, { n: 35, s: "Br", ar: "بروم", m: 79.904 },
  { n: 47, s: "Ag", ar: "فضة", m: 107.87 }, { n: 50, s: "Sn", ar: "قصدير", m: 118.71 },
  { n: 53, s: "I", ar: "يود", m: 126.9 }, { n: 56, s: "Ba", ar: "باريوم", m: 137.33 },
  { n: 79, s: "Au", ar: "ذهب", m: 196.97 }, { n: 80, s: "Hg", ar: "زئبق", m: 200.59 },
  { n: 82, s: "Pb", ar: "رصاص", m: 207.2 }, { n: 92, s: "U", ar: "يورانيوم", m: 238.03 },
];

export function PeriodicTool() {
  const { L } = useLT();
  const [q, setQ] = useState("");
  const list = ELEMENTS.filter((e) => !q || e.s.toLowerCase().includes(q.toLowerCase()) || e.ar.includes(q));
  return (
    <div className="stack-sm">
      <p className="small muted" style={{ marginTop: 0 }}>{L("أهم العناصر اللي بتتكرر في المنهج: الرمز، الاسم بالعربي، والعدد الذري والكتلة.", "The elements that recur most in the syllabus: symbol, name, atomic number and mass.")}</p>
      <Input placeholder={L("دوّر بالرمز أو الاسم", "Search by symbol or name")} value={q} onChange={(e) => setQ(e.target.value)} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", gap: ".35rem" }}>
        {list.map((e) => (
          <div key={e.n} style={{ background: "var(--surface-2)", borderRadius: 10, padding: ".45rem .5rem" }}>
            <div className="row-between"><b dir="ltr">{e.s}</b><span className="tiny muted">{e.n}</span></div>
            <div className="small">{e.ar}</div>
            <div className="tiny muted tabular" dir="ltr">{e.m}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

const UNIT_EN: Record<string, string> = {
  "طول": "Length", "كتلة": "Mass", "مساحة": "Area", "حجم": "Volume", "سرعة": "Speed", "طاقة": "Energy", "ضغط": "Pressure",
  "متر": "Metre", "كيلومتر": "Kilometre", "سنتيمتر": "Centimetre", "ملليمتر": "Millimetre", "ميل": "Mile", "قدم": "Foot", "بوصة": "Inch",
  "كيلوجرام": "Kilogram", "جرام": "Gram", "طن": "Tonne", "رطل": "Pound", "أونصة": "Ounce",
  "متر مربع": "Square metre", "كيلومتر مربع": "Square kilometre", "هكتار": "Hectare", "فدان": "Feddan", "قدم مربع": "Square foot",
  "لتر": "Litre", "مليلتر": "Millilitre", "متر مكعب": "Cubic metre", "جالون": "Gallon",
  "متر/ثانية": "Metre/second", "كم/ساعة": "Km/hour", "عقدة": "Knot", "ميل/ساعة": "Mile/hour",
  "جول": "Joule", "كيلوجول": "Kilojoule", "كالوري": "Calorie", "كيلوواط ساعة": "Kilowatt hour",
  "باسكال": "Pascal", "كيلوباسكال": "Kilopascal", "بار": "Bar", "ضغط جوي": "Atmosphere", "مم زئبق": "mmHg",
};

const UNITS: Record<string, Record<string, number>> = {
  "طول": { متر: 1, كيلومتر: 1000, سنتيمتر: 0.01, ملليمتر: 0.001, ميل: 1609.344, قدم: 0.3048, بوصة: 0.0254 },
  "كتلة": { كيلوجرام: 1, جرام: 0.001, طن: 1000, رطل: 0.45359237, أونصة: 0.0283495 },
  "مساحة": { "متر مربع": 1, "كيلومتر مربع": 1e6, هكتار: 10000, فدان: 4200.83, "قدم مربع": 0.092903 },
  "حجم": { لتر: 1, مليلتر: 0.001, "متر مكعب": 1000, جالون: 3.78541 },
  "سرعة": { "متر/ثانية": 1, "كم/ساعة": 0.277778, عقدة: 0.514444, "ميل/ساعة": 0.44704 },
  "طاقة": { جول: 1, كيلوجول: 1000, "كالوري": 4.184, "كيلوواط ساعة": 3.6e6 },
  "ضغط": { باسكال: 1, كيلوباسكال: 1000, بار: 100000, "ضغط جوي": 101325, "مم زئبق": 133.322 },
};

export function UnitsTool() {
  const { L } = useLT();
  const cats = Object.keys(UNITS);
  const [cat, setCat] = useState(cats[0]);
  const [from, setFrom] = useState(Object.keys(UNITS[cats[0]])[0]);
  const [to, setTo] = useState(Object.keys(UNITS[cats[0]])[1]);
  const [val, setVal] = useState("1");
  const keys = Object.keys(UNITS[cat]);
  useEffect(() => { setFrom(Object.keys(UNITS[cat])[0]); setTo(Object.keys(UNITS[cat])[1]); }, [cat]);
  const out = (Number(val) || 0) * (UNITS[cat][from] || 1) / (UNITS[cat][to] || 1);
  return (
    <div className="stack-sm">
      <Select value={cat} onChange={(e) => setCat(e.target.value)}>{cats.map((c) => <option key={c} value={c}>{L(c, UNIT_EN[c] || c)}</option>)}</Select>
      <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
        <Input type="number" value={val} onChange={(e) => setVal(e.target.value)} style={{ maxWidth: 110 }} />
        <Select value={from} onChange={(e) => setFrom(e.target.value)}>{keys.map((k) => <option key={k} value={k}>{L(k, UNIT_EN[k] || k)}</option>)}</Select>
        <span className="small muted">→</span>
        <Select value={to} onChange={(e) => setTo(e.target.value)}>{keys.map((k) => <option key={k} value={k}>{L(k, UNIT_EN[k] || k)}</option>)}</Select>
      </div>
      <div style={{ fontSize: "1.6rem", textAlign: "center", padding: "1rem", background: "var(--surface-2)", borderRadius: 12 }}>
        <b className="tabular">{fmt(out)}</b> <span className="small muted">{L(to, UNIT_EN[to] || to)}</span>
      </div>
    </div>
  );
}

export function ExperimentTool() {
  const { L } = useLT();
  const [v, setV] = useState(6);
  const [r, setR] = useState(3);
  const i = v / r;
  const p = v * i;
  return (
    <div className="stack-sm">
      <p className="small muted" style={{ marginTop: 0 }}>{L("تجربة قانون أوم: غيّر الجهد والمقاومة وشوف شدة التيار والقدرة، ولمعة المصباح بتتغير معاهم.", "Ohm's law experiment: change the voltage and resistance and watch the current, the power and how brightly the lamp glows.")}</p>
      <div className="row" style={{ gap: ".6rem", flexWrap: "wrap" }}>
        <Field label={L(`الجهد V = ${v} فولت`, `Voltage V = ${v} V`)}><input type="range" min={1} max={24} value={v} onChange={(e) => setV(Number(e.target.value))} style={{ width: "100%" }} /></Field>
        <Field label={L(`المقاومة R = ${r} أوم`, `Resistance R = ${r} Ω`)}><input type="range" min={1} max={20} value={r} onChange={(e) => setR(Number(e.target.value))} style={{ width: "100%" }} /></Field>
      </div>
      <div style={{ textAlign: "center", padding: "1rem" }}>
        <div style={{ width: 90, height: 90, margin: "0 auto", borderRadius: "50%", background: `radial-gradient(circle, rgba(255,214,0,${Math.min(1, p / 40)}) 0%, rgba(255,214,0,${Math.min(0.5, p / 80)}) 60%, transparent 70%)`, border: "2px solid var(--line)" }} />
        <div className="tabular" style={{ marginTop: ".6rem", fontSize: "1.2rem" }}>{L(`I = ${fmt(i)} أمبير · P = ${fmt(p)} وات`, `I = ${fmt(i)} A · P = ${fmt(p)} W`)}</div>
      </div>
      <p className="tiny muted" style={{ margin: 0 }}>{L("I = V ÷ R و P = V × I.", "I = V ÷ R and P = V × I.")}</p>
    </div>
  );
}

export function SpeakTool() {
  const { L } = useLT();
  const [text, setText] = useState("Derivative");
  const [rate, setRate] = useState(0.9);
  const [lang, setLang] = useState("en-US");
  const [ok, setOk] = useState(true);
  const speak = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) { setOk(false); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang; u.rate = rate;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  };
  return (
    <div className="stack-sm">
      <p className="small muted" style={{ marginTop: 0 }}>{L("اكتب الكلمة أو الجملة واسمع النطق، وغيّر السرعة عشان الطالب يلحق.", "Type the word or sentence, hear it pronounced, and change the speed so students can follow.")}</p>
      {!ok && <Notice>{L("المتصفح ده مش بيدعم النطق — جرّب من متصفح تاني.", "This browser doesn't support speech — try another one.")}</Notice>}
      <Input value={text} onChange={(e) => setText(e.target.value)} />
      <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
        <Select value={lang} onChange={(e) => setLang(e.target.value)}>
          <option value="en-US">{L("إنجليزي", "English")}</option><option value="fr-FR">{L("فرنسي", "French")}</option>
          <option value="de-DE">{L("ألماني", "German")}</option><option value="ar-EG">{L("عربي", "Arabic")}</option>
        </Select>
        <Select value={String(rate)} onChange={(e) => setRate(Number(e.target.value))}>
          <option value="0.6">{L("بطيء جدًا", "Very slow")}</option><option value="0.9">{L("عادي", "Normal")}</option><option value="1.2">{L("سريع", "Fast")}</option>
        </Select>
        <Button onClick={speak}>{L("اسمع", "Listen")}</Button>
      </div>
    </div>
  );
}

export function VocabTool() {
  const { L } = useLT();
  const key = "mh_vocab_v1";
  const [rows, setRows] = useState<{ en: string; ar: string }[]>([]);
  const [en, setEn] = useState("");
  const [ar, setAr] = useState("");
  const [mode, setMode] = useState<"list" | "quiz">("list");
  const [qi, setQi] = useState(0);
  const [flip, setFlip] = useState(false);
  useEffect(() => { try { setRows(JSON.parse(localStorage.getItem(key) || "[]")); } catch {} }, []);
  const save = (n: { en: string; ar: string }[]) => { setRows(n); try { localStorage.setItem(key, JSON.stringify(n)); } catch {} };
  return (
    <div className="stack-sm">
      <div className="row" style={{ gap: ".3rem" }}>
        <Button size="sm" variant={mode === "list" ? undefined : "ghost"} onClick={() => setMode("list")}>{L("القائمة", "List")}</Button>
        <Button size="sm" variant={mode === "quiz" ? undefined : "ghost"} onClick={() => { setMode("quiz"); setQi(0); setFlip(false); }}>{L("مراجعة", "Review")}</Button>
      </div>
      {mode === "list" ? (
        <>
          <div className="row" style={{ gap: ".3rem" }}>
            <Input placeholder="English" value={en} onChange={(e) => setEn(e.target.value)} dir="ltr" />
            <Input placeholder={L("العربي", "Arabic")} value={ar} onChange={(e) => setAr(e.target.value)} />
            <Button onClick={() => { if (!en.trim() || !ar.trim()) return; save([...rows, { en: en.trim(), ar: ar.trim() }]); setEn(""); setAr(""); }}>{L("ضيف", "Add")}</Button>
          </div>
          {rows.length === 0 ? <p className="small muted">{L("مفيش كلمات لسه — ضيف أول كلمة.", "No words yet — add the first one.")}</p> : rows.map((r, i) => (
            <div key={i} className="row-between" style={{ background: "var(--surface-2)", borderRadius: 10, padding: ".4rem .6rem" }}>
              <span className="small" dir="ltr">{r.en} — {r.ar}</span>
              <Button size="sm" variant="ghost" onClick={() => save(rows.filter((_, j) => j !== i))}>{L("احذف", "Delete")}</Button>
            </div>
          ))}
        </>
      ) : rows.length === 0 ? <p className="small muted">{L("ضيف كلمات الأول.", "Add some words first.")}</p> : (
        <div style={{ textAlign: "center" }}>
          <div onClick={() => setFlip((v) => !v)} style={{ cursor: "pointer", padding: "2rem 1rem", background: "var(--surface-2)", borderRadius: 14, fontSize: "1.6rem", minHeight: 130, display: "grid", placeItems: "center" }}>
            {flip ? rows[qi % rows.length].ar : rows[qi % rows.length].en}
          </div>
          <p className="tiny muted">{L("اضغط على البطاقة عشان تشوف الترجمة.", "Tap the card to see the translation.")}</p>
          <div className="row" style={{ gap: ".4rem", justifyContent: "center" }}>
            <Button variant="ghost" onClick={() => { setQi((v) => (v + rows.length - 1) % rows.length); setFlip(false); }}>{L("السابق", "Previous")}</Button>
            <Button onClick={() => { setQi((v) => (v + 1) % rows.length); setFlip(false); }}>{L("التالي", "Next")}</Button>
          </div>
          <p className="small muted">{qi + 1} / {rows.length}</p>
        </div>
      )}
    </div>
  );
}

const IRREGULAR: Record<string, [string, string, string]> = {
  go: ["went", "gone", "goes"], be: ["was/were", "been", "is"], have: ["had", "had", "has"], do: ["did", "done", "does"],
  say: ["said", "said", "says"], get: ["got", "got", "gets"], make: ["made", "made", "makes"], know: ["knew", "known", "knows"],
  think: ["thought", "thought", "thinks"], take: ["took", "taken", "takes"], see: ["saw", "seen", "sees"], come: ["came", "come", "comes"],
  give: ["gave", "given", "gives"], find: ["found", "found", "finds"], tell: ["told", "told", "tells"], become: ["became", "become", "becomes"],
  leave: ["left", "left", "leaves"], feel: ["felt", "felt", "feels"], put: ["put", "put", "puts"], bring: ["brought", "brought", "brings"],
  begin: ["began", "begun", "begins"], keep: ["kept", "kept", "keeps"], hold: ["held", "held", "holds"], write: ["wrote", "written", "writes"],
  stand: ["stood", "stood", "stands"], hear: ["heard", "heard", "hears"], let: ["let", "let", "lets"], mean: ["meant", "meant", "means"],
  set: ["set", "set", "sets"], meet: ["met", "met", "meets"], run: ["ran", "run", "runs"], pay: ["paid", "paid", "pays"],
  sit: ["sat", "sat", "sits"], speak: ["spoke", "spoken", "speaks"], lie: ["lay", "lain", "lies"], lead: ["led", "led", "leads"],
  read: ["read", "read", "reads"], grow: ["grew", "grown", "grows"], lose: ["lost", "lost", "loses"], fall: ["fell", "fallen", "falls"],
  send: ["sent", "sent", "sends"], build: ["built", "built", "builds"], understand: ["understood", "understood", "understands"],
  draw: ["drew", "drawn", "draws"], break: ["broke", "broken", "breaks"], spend: ["spent", "spent", "spends"], cut: ["cut", "cut", "cuts"],
  rise: ["rose", "risen", "rises"], drive: ["drove", "driven", "drives"], buy: ["bought", "bought", "buys"], wear: ["wore", "worn", "wears"],
  choose: ["chose", "chosen", "chooses"], eat: ["ate", "eaten", "eats"], drink: ["drank", "drunk", "drinks"], swim: ["swam", "swum", "swims"],
  sing: ["sang", "sung", "sings"], teach: ["taught", "taught", "teaches"], catch: ["caught", "caught", "catches"], fly: ["flew", "flown", "flies"],
};

export function ConjugateTool() {
  const { L } = useLT();
  const [verb, setVerb] = useState("go");
  const v = verb.trim().toLowerCase();
  const irr = IRREGULAR[v];
  const regular = (base: string) => {
    if (!base) return null;
    const cons = /[^aeiou][aeiou][bdgklmnprt]$/.test(base);
    const p2 = base.endsWith("e") ? base + "d" : base.endsWith("y") ? base.slice(0, -1) + "ied" : cons ? base + base.slice(-1) + "ed" : base + "ed";
    const p3 = base.endsWith("e") ? base.slice(0, -1) + "ing" : cons ? base + base.slice(-1) + "ing" : base + "ing";
    const s = /(s|sh|ch|x|o)$/.test(base) ? base + "es" : base.endsWith("y") ? base.slice(0, -1) + "ies" : base + "s";
    return [p2, p3, s];
  };
  const r = irr || regular(v);
  return (
    <div className="stack-sm">
      <p className="small muted" style={{ marginTop: 0 }}>{L("اكتب الفعل بالإنجليزي وشوف تصريفه في الماضي والتام والمضارع مع الضمير He/She.", "Type the English verb and see its past, perfect and present forms with He/She.")}</p>
      <Input value={verb} onChange={(e) => setVerb(e.target.value)} dir="ltr" placeholder="write" />
      {r ? (
        <div style={{ display: "grid", gap: ".3rem" }}>
          {[[L("الماضي البسيط (V2)", "Simple past (V2)"), r[0]], [L("التام (V3)", "Perfect (V3)"), r[1]], [L("مع He/She (V-s)", "With He/She (V-s)"), r[2]]].map(([k, val]) => (
            <div key={k} className="row-between" style={{ background: "var(--surface-2)", borderRadius: 10, padding: ".45rem .6rem" }}>
              <span className="small">{k}</span><b dir="ltr">{val}</b>
            </div>
          ))}
          <p className="tiny muted">{irr ? L("فعل شاذ — التصريف محفوظ.", "Irregular verb — the forms are stored.") : L("فعل قياسي — التصريف بالقاعدة.", "Regular verb — formed by the rule.")}</p>
        </div>
      ) : <p className="small muted">{L("اكتب فعل الأول.", "Type a verb first.")}</p>}
    </div>
  );
}

const HARAKAT = ["َ", "ً", "ُ", "ٌ", "ِ", "ٍ", "ْ", "ّ", "ٓ", "ٰ"];

export function TashkeelTool() {
  const { L } = useLT();
  const [text, setText] = useState(L("محمد يكتب الدرس", "محمد يكتب الدرس"));
  const [pos, setPos] = useState(0);
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const insert = (h: string) => {
    const p = ref.current?.selectionStart ?? text.length;
    const next = text.slice(0, p) + h + text.slice(p);
    setText(next);
    setPos(p + h.length);
    requestAnimationFrame(() => { ref.current?.focus(); ref.current?.setSelectionRange(p + h.length, p + h.length); });
  };
  return (
    <div className="stack-sm">
      <p className="small muted" style={{ marginTop: 0 }}>{L("اكتب النص، حدّد مكان الحرف، واضغط الحركة — النص بيتشكّل زي ما انت عايز بالظبط.", "Type the text, place the cursor, and tap the mark — the text takes exactly the diacritics you want.")}</p>
      <textarea ref={ref} value={text} onChange={(e) => setText(e.target.value)} rows={4} style={{ width: "100%", padding: ".6rem", borderRadius: 10, border: "1px solid var(--line)", fontFamily: "inherit", fontSize: "1.1rem" }} />
      <div className="row" style={{ gap: ".3rem", flexWrap: "wrap" }}>
        {HARAKAT.map((h) => <Button key={h} size="sm" onClick={() => insert(h)} style={{ minWidth: 44, fontSize: "1.1rem" }}>{h}</Button>)}
      </div>
      <Button size="sm" variant="ghost" onClick={() => navigator.clipboard?.writeText(text)}>{L("انسخ النص", "Copy the text")}</Button>
      <span className="tiny muted">{L("الموضع:", "Position:")} {pos}</span>
    </div>
  );
}

const IRAB_RULES = [
  { t: "الفاعل", s: "مرفوع — وعلامة رفعه الضمة (أو الواو في جمع المذكر السالم، أو الألف في المثنى)." },
  { t: "المفعول به", s: "منصوب — وعلامة نصبه الفتحة (أو الياء في المثنى والجمع، أو الكسرة في جمع المؤنث السالم)." },
  { t: "المبتدأ", s: "مرفوع — وعلامة رفعه الضمة، والخبر مرفوع زيه." },
  { t: "اسم إنّ", s: "منصوب — وعلامة نصبه الفتحة." },
  { t: "خبر كان", s: "منصوب — وعلامة نصبه الفتحة." },
  { t: "المضاف إليه", s: "مجرور — وعلامة جره الكسرة (أو الياء في المثنى والجمع)." },
  { t: "النعت", s: "بيتبع المنعوت في الإعراب: رفعًا ونصبًا وجرًا." },
  { t: "الحال", s: "منصوب — وعلامة نصبه الفتحة." },
];

export function IrabTool() {
  const { L } = useLT();
  const [q, setQ] = useState("");
  const list = IRAB_RULES.filter((r) => !q || r.t.includes(q));
  return (
    <div className="stack-sm">
      <p className="small muted" style={{ marginTop: 0 }}>{L("مرجع سريع لعلامات الإعراب: اكتب اسم الموقع (فاعل، مفعول به، مبتدأ…) وشوف الحكم وعلامته.", "A quick reference for Arabic case endings: type the grammatical role and see its ruling and marker.")}</p>
      <Input placeholder={L("فاعل، مفعول به، مبتدأ…", "Subject, object, topic…")} value={q} onChange={(e) => setQ(e.target.value)} />
      {list.map((r) => (
        <div key={r.t} style={{ background: "var(--surface-2)", borderRadius: 10, padding: ".5rem .65rem" }}>
          <b className="small">{r.t}</b>
          <div className="small muted">{r.s}</div>
        </div>
      ))}
    </div>
  );
}

export function TimelineTool() {
  const { L } = useLT();
  const key = "mh_timeline_v1";
  const [rows, setRows] = useState<{ d: string; t: string }[]>([]);
  const [d, setD] = useState("");
  const [t, setT] = useState("");
  useEffect(() => { try { setRows(JSON.parse(localStorage.getItem(key) || "[]")); } catch {} }, []);
  const save = (n: { d: string; t: string }[]) => {
    const sorted = [...n].sort((a, b) => (a.d < b.d ? -1 : 1));
    setRows(sorted); try { localStorage.setItem(key, JSON.stringify(sorted)); } catch {}
  };
  return (
    <div className="stack-sm">
      <p className="small muted" style={{ marginTop: 0 }}>{L("خط زمني للدرس: ضيف الحدث وتاريخه، وبيترتب لوحده ويطلع جاهز للعرض.", "A lesson timeline: add the event and its date, and it sorts itself and comes out ready to present.")}</p>
      <div className="row" style={{ gap: ".3rem" }}>
        <Input type="text" placeholder={L("التاريخ (مثال: 1798)", "Date (e.g. 1798)")} value={d} onChange={(e) => setD(e.target.value)} style={{ maxWidth: 130 }} />
        <Input placeholder={L("الحدث", "Event")} value={t} onChange={(e) => setT(e.target.value)} />
        <Button onClick={() => { if (!d.trim() || !t.trim()) return; save([...rows, { d: d.trim(), t: t.trim() }]); setD(""); setT(""); }}>{L("ضيف", "Add")}</Button>
      </div>
      <div style={{ borderInlineStart: "3px solid var(--line)", paddingInlineStart: ".8rem", display: "grid", gap: ".5rem" }}>
        {rows.length === 0 && <p className="small muted">{L("مفيش أحداث لسه.", "No events yet.")}</p>}
        {rows.map((r, i) => (
          <div key={i} className="row-between">
            <span className="small"><b>{r.d}</b> — {r.t}</span>
            <Button size="sm" variant="ghost" onClick={() => save(rows.filter((_, j) => j !== i))}>{L("احذف", "Delete")}</Button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function QuranPlanTool() {
  const { L } = useLT();
  const [juz, setJuz] = useState(1);
  const [days, setDays] = useState(30);
  const [start, setStart] = useState(new Date().toISOString().slice(0, 10));
  const pages = juz * 20;
  const perDay = Math.max(1, Math.ceil(pages / Math.max(1, days)));
  const plan = useMemo(() => {
    const out: { day: number; date: string; from: number; to: number }[] = [];
    let page = 1;
    for (let d = 0; d < days && page <= pages; d++) {
      const from = page, to = Math.min(pages, page + perDay - 1);
      const dt = new Date(start); dt.setDate(dt.getDate() + d);
      out.push({ day: d + 1, date: dt.toISOString().slice(0, 10), from, to });
      page = to + 1;
    }
    return out;
  }, [pages, days, perDay, start]);
  return (
    <div className="stack-sm">
      <p className="small muted" style={{ marginTop: 0 }}>{L("خطة تحفيظ: حدّد عدد الأجزاء والمدة، والخطة بتتوزّع على الأيام بالصفحات.", "A memorisation plan: set the number of parts and the duration, and the plan spreads across the days by page.")}</p>
      <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
        <Field label={L("أجزاء", "Parts (juz)")}><Input type="number" min={1} max={30} value={juz} onChange={(e) => setJuz(Math.min(30, Math.max(1, Number(e.target.value) || 1)))} style={{ maxWidth: 90 }} /></Field>
        <Field label={L("أيام", "Days")}><Input type="number" min={1} max={365} value={days} onChange={(e) => setDays(Math.max(1, Number(e.target.value) || 1))} style={{ maxWidth: 90 }} /></Field>
        <Field label={L("البداية", "Start")}><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
      </div>
      <div className="small">{L("المجموع", "Total")} {pages} {L("صفحة — يعني", "pages, about")} {perDay} {L("صفحة في اليوم تقريبًا.", "pages a day.")}</div>
      <div style={{ maxHeight: 320, overflow: "auto", display: "grid", gap: ".25rem" }}>
        {plan.map((p) => (
          <div key={p.day} className="row-between small" style={{ background: "var(--surface-2)", borderRadius: 8, padding: ".35rem .55rem" }}>
            <span>{L("يوم", "Day")} {p.day} · {p.date}</span>
            <span className="tabular">{L("صفحة", "Page")} {p.from}–{p.to}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
