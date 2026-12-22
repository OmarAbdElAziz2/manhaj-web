"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import Link from "next/link";
import { api, apiBundle, errorMessage, go, BASE_PATH } from "@/lib/api";
import { moneyLabel, num } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select, Stat } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";
import { CalculatorTool, ConjugateTool, EquationsTool, ExperimentTool, GrapherTool, IrabTool, PeriodicTool, PointsTool, ProblemsTool, QuranPlanTool, SpeakTool, TashkeelTool, TimelineTool, UnitsTool, VocabTool } from "@/components/tools-extra";

type Any = any;

/** ترجمة محلية مختصرة: النص العربي أولًا وإلا الإنجليزي */
function useLT() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  return { locale, L };
}

const PACK_LABEL: Record<string, { ar: string; en: string }> = {
  general: { ar: "حزمة عامة", en: "General pack" }, math: { ar: "رياضيات", en: "Maths" }, science: { ar: "علوم", en: "Science" },
  languages: { ar: "لغات", en: "Languages" }, arabic: { ar: "لغة عربية", en: "Arabic" },
  social: { ar: "دراسات وتاريخ", en: "Social studies and history" }, quran: { ar: "قرآن وعلوم دينية", en: "Quran and religious studies" },
};

export default function ToolsPage() {
  const { ready, authed } = useRequireAuth(["teacher"]);
  const { locale, L } = useLT();
  const [data, setData] = useState<Any>(null);
  const [students, setStudents] = useState<Any[]>([]);
  const [courses, setCourses] = useState<Any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Any>(null);
  const [msg, setMsg] = useState("");
  const [active, setActive] = useState("tool_timer");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      // الأدوات من الـbundle، لكن الطلاب والكورسات من مسار الطلاب مباشرة:
      // نسخة الـbundle بترجع الطلاب من غير قايمة الكورسات، فالأدوات كانت بتشوف صفر كورسات.
      const parts = await apiBundle<{ tools: Any }>(["tools"]);
      setData(parts.tools || {});
      const st: Any = await api<any>("/students?per=100").catch(() => ({}));
      setStudents(st?.students || []);
      setCourses(st?.courses || []);
    } catch (e) { setError(e); } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (ready && authed) load(); }, [ready, authed, load]);

  const buy = async (toolId: string) => {
    setBusy(toolId); setMsg("");
    try {
      const key = `tool:${toolId}:${Date.now()}`;
      const res = await api<any>(`/tools/${toolId}/buy`, { method: "POST", body: { idempotencyKey: key } });
      const id = res?.intent?._id || res?.intent?.id;
      if (res?.checkoutUrl && /^https?:\/\//.test(String(res.checkoutUrl))) { window.location.href = res.checkoutUrl; return; }
      if (id) { window.location.href = `${BASE_PATH}/pay/?i=${id}`; return; }
      setMsg(L("اتعمل طلب الشراء — كمّله من صفحة الدفع.", "The purchase request was created — finish it on the payment page."));
      await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const tools: Any[] = data?.tools || [];
  const enabled = tools.filter((t) => t.enabled);
  const locked = tools.filter((t) => !t.enabled);
  const current = tools.find((t) => t.id === active);

  const byPack = useMemo(() => {
    const groups: Record<string, Any[]> = {};
    for (const t of tools) (groups[t.pack] = groups[t.pack] || []).push(t);
    return groups;
  }, [tools]);

  if (!ready || !authed) return <Loading />;
  if (loading) return <Loading text={L("بجيب مكتبة الأدوات…", "Loading the tools library…")} />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  return (
    <div className="stack">
      <PageHeader title={L("مكتبة الأدوات", "Tools library")} subtitle={L("أدوات بتشتغل على طلابك وكورساتك — من غير أي برنامج خارجي", "Tools that work on your students and courses, with no outside software")} actions={<Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>} />

      {msg && <Notice>{msg}</Notice>}

      <div className="stat-grid">
        <Stat label={L("أدوات مفتوحة", "Open tools")} value={num(enabled.length)} hint={L("في باقتك أو اشتريتها", "in your plan or bought")} accent />
        <Stat label={L("مقفولة", "Locked")} value={num(locked.length)} hint={L("تقدر تفتحها بسعرها", "you can open them at their price")} />
        <Stat label={L("حزم", "Packs")} value={num((data?.packs || []).length)} hint={L("حسب تخصص أكاديميتك", "by your academy's specialisation")} />
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card>
          <h3 style={{ marginTop: 0 }}>{L("الأدوات", "Tools")}</h3>
          {(data?.packs || []).map((p: Any) => (
            <div key={p.id} style={{ marginBottom: ".7rem" }}>
              <div className="row-between">
                <strong className="small">{PACK_LABEL[p.id] ? L(PACK_LABEL[p.id].ar, PACK_LABEL[p.id].en) : L(p.name, p.nameEn || p.name)}</strong>
                {!p.mine && <Badge tone="warn">{L("مش تخصصك", "Not your specialisation")}</Badge>}
              </div>
              <div className="stack" style={{ gap: ".25rem", marginTop: ".3rem" }}>
                {(byPack[p.id] || []).map((t: Any) => (
                  <button key={t.id} type="button" onClick={() => setActive(t.id)}
                    className={`nav-item ${active === t.id ? "active" : ""}`}
                    style={{ opacity: t.enabled ? 1 : 0.75, textAlign: "start", border: 0, cursor: "pointer", width: "100%" }}>
                    <span style={{ flex: 1 }}>
                      <span className="small bold">{L(t.name, t.nameEn || t.name)}</span>
                      <span className="tiny muted" style={{ display: "block" }}>{L(t.desc, t.descEn || t.desc)}</span>
                    </span>
                    {t.enabled
                      ? <Badge tone="ok">{L("مفتوحة", "Open")}</Badge>
                      : t.price
                        ? <Badge tone="brand">{moneyLabel(t.price)}</Badge>
                        : <Badge tone="warn">{L("مقفولة", "Locked")}</Badge>}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </Card>

        <Card>
          {!current ? <EmptyState title={L("اختار أداة", "Pick a tool")} /> : !current.enabled ? (
            <div className="stack-sm">
              <h3 style={{ marginTop: 0 }}>{L(current.name, current.nameEn || current.name)}</h3>
              <p className="small muted">{L(current.desc, current.descEn || current.desc)}</p>
              {current.price ? (
                <>
                  <p className="small">{L("الأداة دي مقفولة في باقتك. تقدر تفتحها لوحدها بالدفع:", "This tool is locked on your plan. You can open it on its own by paying:")}</p>
                  <div className="row" style={{ gap: ".4rem" }}>
                    <Badge tone="brand">{moneyLabel(current.price)}</Badge>
                    <Badge>{current.days ? L(`${num(current.days)} يوم`, `${num(current.days)} days`) : L("مفتوحة للأبد", "Open forever")}</Badge>
                  </div>
                  {current.canBuy ? (
                    <Button onClick={() => buy(current.id)} disabled={busy === current.id}>
                      {busy === current.id ? L("بيجهّز الدفع…", "Preparing the payment…") : L(`اشتري الأداة (${moneyLabel(current.price)})`, `Buy the tool (${moneyLabel(current.price)})`)}
                    </Button>
                  ) : (
                    <div className="stack-sm">
                      <p className="small muted">{L("الأداة دي داخلة في باقة أعلى — تقدر تفتحها بالترقية.", "This tool is part of a higher plan, so upgrading opens it.")}</p>
                      <Link className="btn btn-primary" href="/plans/">{L("ترقّي الباقة", "Upgrade the plan")}</Link>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p className="small">{L("الأداة دي مش متاحة للشراء المنفرد في باقتك الحالية.", "This tool isn't sold individually on your current plan.")}</p>
                  <Link className="btn btn-ghost" href="/plans/">{L("شوف الباقات", "See the plans")}</Link>
                </>
              )}
            </div>
          ) : (
            <div>
              <div className="row-between" style={{ marginBottom: ".6rem" }}>
                <h3 style={{ margin: 0 }}>{L(current.name, current.nameEn || current.name)}</h3>
                {current.source === "purchase" && current.purchase?.expiresAt && (
                  <Badge tone="ok">{L("مفعّلة لحد", "Active until")} {new Date(current.purchase.expiresAt).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-GB")}</Badge>
                )}
              </div>
              <ToolBody id={current.id} students={students} courses={courses} />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function ToolBody({ id, students, courses }: { id: string; students: Any[]; courses: Any[] }) {
  const { L } = useLT();
  if (id === "tool_timer") return <TimerTool />;
  if (id === "tool_wheel") return <WheelTool students={students} courses={courses} />;
  if (id === "tool_groups") return <GroupsTool students={students} />;
  if (id === "tool_attendance") return <AttendanceTool students={students} courses={courses} />;
  if (id === "tool_gradecalc") return <GradeCalcTool />;
  if (id === "tool_qr") return <QrTool courses={courses} />;
  if (id === "tool_mindmap") return <MindMapTool />;
  if (id === "tool_roadmap") return <RoadmapTool courses={courses} />;
  if (id === "tool_cards") return <CardsTool courses={courses} />;
  if (id === "tool_charts") return <ChartsTool students={students} />;
  if (id === "tool_questions") return <QuestionsTool />;
  if (id === "tool_board") return <BoardTool />;
  if (id === "tool_points") return <PointsTool students={students} />;
  if (id === "tool_equations") return <EquationsTool />;
  if (id === "tool_grapher") return <GrapherTool />;
  if (id === "tool_calculator") return <CalculatorTool />;
  if (id === "tool_problems") return <ProblemsTool />;
  if (id === "tool_periodic") return <PeriodicTool />;
  if (id === "tool_units") return <UnitsTool />;
  if (id === "tool_experiment") return <ExperimentTool />;
  if (id === "tool_speak") return <SpeakTool />;
  if (id === "tool_vocab") return <VocabTool />;
  if (id === "tool_conjugate") return <ConjugateTool />;
  if (id === "tool_tashkeel") return <TashkeelTool />;
  if (id === "tool_irab") return <IrabTool />;
  if (id === "tool_timeline") return <TimelineTool />;
  if (id === "tool_quran") return <QuranPlanTool />;
  if (id === "tool_certs") return (
    <div className="stack-sm">
      <p className="small muted" style={{ marginTop: 0 }}>{L("استوديو الشهادات: اختار القالب، عدّل المتغيرات، واصدر لكل طالب أو تلقائي مع إتمام الكورس.", "Certificate studio: pick the template, edit the variables, and issue to each student or automatically on course completion.")}</p>
      <Button onClick={() => go("/dashboard/certificates")}>{L("افتح استوديو الشهادات", "Open the certificate studio")}</Button>
    </div>
  );
  return (
    <div className="stack-sm">
      <p className="small muted" style={{ marginTop: 0 }}>{L("الأداة دي جاهزة في الكتالوج وواجهتها بتتبني في الخطوة الجاية.", "This tool is in the catalogue and its interface is being built next.")}</p>
    </div>
  );
}

function TimerTool() {
  const { L } = useLT();
  const [min, setMin] = useState(10);
  const [left, setLeft] = useState(600);
  const [run, setRun] = useState(false);
  const ref = useRef<Any>(null);

  useEffect(() => {
    if (!run) return;
    ref.current = setInterval(() => {
      setLeft((v) => {
        if (v <= 1) {
          clearInterval(ref.current);
          setRun(false);
          try {
            const ctx = new (window.AudioContext || (window as Any).webkitAudioContext)();
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.connect(g); g.connect(ctx.destination);
            o.frequency.value = 880; g.gain.value = 0.2;
            o.start(); setTimeout(() => { o.stop(); ctx.close(); }, 700);
          } catch {}
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(ref.current);
  }, [run]);

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  return (
    <div className="stack-sm">
      <div style={{ fontSize: "3.4rem", fontWeight: 800, textAlign: "center", letterSpacing: 2, fontVariantNumeric: "tabular-nums" }}>{mm}:{ss}</div>
      <div className="row" style={{ gap: ".4rem", justifyContent: "center", flexWrap: "wrap" }}>
        <Input type="number" value={min} onChange={(e) => { const v = Number(e.target.value) || 1; setMin(v); setLeft(v * 60); setRun(false); }} style={{ maxWidth: 90 }} />
        <span className="small muted">{L("دقيقة", "minutes")}</span>
        <Button onClick={() => setRun((v) => !v)}>{run ? L("إيقاف مؤقت", "Pause") : L("ابدأ", "Start")}</Button>
        <Button variant="ghost" onClick={() => { setRun(false); setLeft(min * 60); }}>{L("إعادة", "Reset")}</Button>
      </div>
      <div className="row" style={{ gap: ".3rem", justifyContent: "center", flexWrap: "wrap" }}>
        {[5, 10, 15, 20, 30, 45].map((m) => (
          <Button key={m} size="sm" variant="ghost" onClick={() => { setMin(m); setLeft(m * 60); setRun(false); }}>{m} {L("د", "min")}</Button>
        ))}
      </div>
      <p className="tiny muted" style={{ textAlign: "center", margin: 0 }}>{L("صوت تنبيه بيشتغل لما الوقت يخلص.", "An alert sounds when the time is up.")}</p>
    </div>
  );
}

function WheelTool({ students, courses }: { students: Any[]; courses: Any[] }) {
  const { L } = useLT();
  const [course, setCourse] = useState("");
  const [picked, setPicked] = useState("");
  const [spinning, setSpinning] = useState(false);
  const pool = course ? students.filter((s) => (s.courses || 0) > 0) : students;

  const spin = () => {
    if (!pool.length) return;
    setSpinning(true);
    let i = 0;
    const t = setInterval(() => {
      setPicked(pool[Math.floor(Math.random() * pool.length)]?.name || "");
      if (++i > 14) { clearInterval(t); setSpinning(false); }
    }, 90);
  };

  return (
    <div className="stack-sm">
      <Field label={L("الكورس (اختياري)", "Course (optional)")}>
        <Select value={course} onChange={(e) => setCourse(e.target.value)}>
          <option value="">{L("كل الطلاب", "All students")}</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </Select>
      </Field>
      <div style={{ minHeight: 90, display: "grid", placeItems: "center", border: "2px dashed var(--line)", borderRadius: 14, fontSize: "1.4rem", fontWeight: 800 }}>
        {picked || "—"}
      </div>
      <div className="row" style={{ gap: ".4rem" }}>
        <Button onClick={spin} disabled={spinning || !pool.length}>{spinning ? L("بيسحب…", "Picking…") : L("اسحب اسم", "Pick a name")}</Button>
        <span className="tiny muted">{L(`${num(pool.length)} طالب في السحب`, `${num(pool.length)} students in the draw`)}</span>
      </div>
    </div>
  );
}

function GroupsTool({ students }: { students: Any[] }) {
  const { L } = useLT();
  const [count, setCount] = useState(2);
  const [groups, setGroups] = useState<Any[][]>([]);

  const split = () => {
    const shuffled = [...students].sort(() => Math.random() - 0.5);
    const out: Any[][] = Array.from({ length: Math.max(2, count) }, () => []);
    shuffled.forEach((s, i) => out[i % out.length].push(s));
    setGroups(out);
  };

  return (
    <div className="stack-sm">
      <div className="row" style={{ gap: ".4rem" }}>
        <Input type="number" value={count} onChange={(e) => setCount(Math.min(8, Math.max(2, Number(e.target.value) || 2)))} style={{ maxWidth: 90 }} />
        <span className="small muted">{L("مجموعات", "groups")}</span>
        <Button onClick={split} disabled={!students.length}>{L("قسّم", "Split")}</Button>
      </div>
      {groups.length > 0 && (
        <div className="grid-2">
          {groups.map((g, i) => (
            <div key={i} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: ".5rem" }}>
              <strong className="small">{L("مجموعة", "Group")} {i + 1}</strong>
              <ul className="small" style={{ margin: ".3rem 0 0", paddingInlineStart: "1.1rem" }}>
                {g.map((s) => <li key={s.id}>{s.name}</li>)}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AttendanceTool({ students, courses }: { students: Any[]; courses: Any[] }) {
  const { L } = useLT();
  const [course, setCourse] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true); setMsg("");
    try {
      const entries = Object.entries(marks).map(([studentId, status]) => ({ studentId, status }));
      if (!entries.length) { setMsg(L("علّم حضور طالب واحد على الأقل.", "Mark at least one student.")); return; }
      const res = await api<Any>("/attendance", { method: "POST", body: { courseId: course || undefined, date, entries } });
      setMsg(L(`اتسجل حضور ${num(res.marked)} طالب بتاريخ ${date}.`, `Attendance recorded for ${num(res.marked)} students on ${date}.`));
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <div className="stack-sm">
      <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ maxWidth: 170 }} />
        <Select value={course} onChange={(e) => setCourse(e.target.value)}>
          <option value="">{L("من غير كورس", "No course")}</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </Select>
        <Button onClick={save} disabled={busy}>{busy ? L("بيسجل…", "Saving…") : L("حفظ الحضور", "Save the attendance")}</Button>
      </div>
      {msg && <Notice>{msg}</Notice>}
      <div style={{ maxHeight: 300, overflowY: "auto" }}>
        {students.map((s) => (
          <div key={s.id} className="row-between" style={{ padding: ".3rem 0", borderBottom: "1px solid var(--line)" }}>
            <span className="small">{s.name}</span>
            <div className="row" style={{ gap: ".25rem" }}>
              {[["present", L("حضر", "Present")], ["absent", L("غاب", "Absent")], ["late", L("متأخر", "Late")]].map(([v, label]) => (
                <Button key={v} size="sm" variant={marks[s.id] === v ? "primary" : "ghost"} onClick={() => setMarks({ ...marks, [s.id]: v })}>{label}</Button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function GradeCalcTool() {
  const { L } = useLT();
  const [rows, setRows] = useState([{ name: L("أعمال السنة", "Coursework"), weight: 20, score: 18, max: 20 }, { name: L("الامتحان", "Exam"), weight: 80, score: 60, max: 80 }]);
  const totalWeight = rows.reduce((n, r) => n + (Number(r.weight) || 0), 0);
  const pct = rows.reduce((n, r) => n + ((Number(r.score) || 0) / (Number(r.max) || 1)) * (Number(r.weight) || 0), 0);
  const final = totalWeight ? Math.round((pct / totalWeight) * 100) : 0;
  const grade = final >= 90 ? L("امتياز", "Excellent") : final >= 80 ? L("جيد جدًا", "Very good") : final >= 70 ? L("جيد", "Good") : final >= 60 ? L("مقبول", "Pass") : L("راسب", "Fail");

  return (
    <div className="stack-sm">
      {rows.map((r, i) => (
        <div key={i} className="row" style={{ gap: ".3rem", flexWrap: "wrap" }}>
          <Input value={r.name} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} style={{ maxWidth: 160 }} placeholder={L("البند", "Item")} />
          <Input type="number" value={r.score} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, score: Number(e.target.value) } : x))} style={{ maxWidth: 80 }} placeholder={L("الدرجة", "Mark")} />
          <Input type="number" value={r.max} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, max: Number(e.target.value) } : x))} style={{ maxWidth: 80 }} placeholder={L("من", "Out of")} />
          <Input type="number" value={r.weight} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, weight: Number(e.target.value) } : x))} style={{ maxWidth: 80 }} placeholder={L("الوزن", "Weight")} />
          <Button size="sm" variant="ghost" onClick={() => setRows(rows.filter((_, j) => j !== i))}>{L("حذف", "Delete")}</Button>
        </div>
      ))}
      <div className="row" style={{ gap: ".4rem" }}>
        <Button size="sm" variant="ghost" onClick={() => setRows([...rows, { name: "", weight: 0, score: 0, max: 20 }])}>+ {L("بند", "Item")}</Button>
      </div>
      <div className="row" style={{ gap: ".6rem", marginTop: ".4rem" }}>
        <Badge tone="brand">{L("النسبة", "Percent")} {final}%</Badge>
        <Badge tone={final >= 60 ? "ok" : "danger"}>{grade}</Badge>
        <span className="tiny muted">{L("مجموع الأوزان", "Total weight")} {num(totalWeight)}</span>
      </div>
    </div>
  );
}

function QrTool({ courses }: { courses: Any[] }) {
  const { L } = useLT();
  const [text, setText] = useState("");
  const [img, setImg] = useState("");
  const [busy, setBusy] = useState(false);

  const make = async (value: string) => {
    if (!value.trim()) return;
    setBusy(true);
    try {
      const QR = (await import("qrcode")).default;
      setImg(await QR.toDataURL(value.trim(), { width: 320, margin: 1 }));
    } finally { setBusy(false); }
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div className="stack-sm">
      <Field label={L("اللينك أو النص", "Link or text")}>
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="https://…" dir="ltr" />
      </Field>
      <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
        <Button onClick={() => make(text)} disabled={busy || !text.trim()}>{busy ? L("بيولّد…", "Generating…") : L("اعمل QR", "Make the QR")}</Button>
        {courses.slice(0, 3).map((c) => (
          <Button key={c.id} size="sm" variant="ghost" onClick={() => { const u = `${origin}/manhaj-web/s/`; setText(u); make(u); }}>{L("كورس:", "Course:")} {c.title}</Button>
        ))}
      </div>
      {img && (
        <div className="stack-sm" style={{ alignItems: "center" }}>
          <img src={img} alt="QR" style={{ width: 220, height: 220 }} />
          <a className="btn btn-ghost btn-sm" href={img} download="qr.png">{L("نزّل الصورة", "Download the image")}</a>
        </div>
      )}
      <p className="tiny muted" style={{ margin: 0 }}>{L("ينفع للحصة، أو لينك الكورس، أو صفحة المسابقة — اطبع الكود وحطه على السبورة.", "Works for the class, a course link or a contest page — print the code and put it on the board.")}</p>
    </div>
  );
}

function MindMapTool() {
  const { L } = useLT();
  const [topic, setTopic] = useState(L("الوحدة الأولى", "Unit one"));
  const [raw, setRaw] = useState(L("مقدمة\n- تعريف\n- أمثلة\nالجمع\n- خصائص\n- تمارين", "Introduction\n- Definition\n- Examples\nAddition\n- Properties\n- Exercises"));
  const branches = raw.split("\n").map((l) => l.trim()).filter(Boolean);

  return (
    <div className="stack-sm">
      <Field label={L("موضوع الدرس", "Lesson topic")}><Input value={topic} onChange={(e) => setTopic(e.target.value)} /></Field>
      <Field label={L("العناوين", "Headings")} hint={L("كل سطر عنوان رئيسي، وأي سطر يبدأ بـ - يبقى فرع تحته", "Each line is a main heading, and any line starting with - becomes a branch under it")}>
        <textarea className="field" rows={6} value={raw} onChange={(e) => setRaw(e.target.value)} style={{ fontFamily: "inherit" }} />
      </Field>
      <div style={{ border: "1px solid var(--line)", borderRadius: 14, padding: "1rem", background: "var(--surface-2, #faf8f2)" }}>
        <div style={{ textAlign: "center", fontWeight: 800, background: "var(--brand)", color: "#fff", padding: ".45rem .8rem", borderRadius: 999, display: "inline-block", marginBottom: ".7rem" }}>{topic}</div>
        <div className="stack" style={{ gap: ".35rem" }}>
          {branches.map((b, i) => b.startsWith("-")
            ? <div key={i} style={{ paddingInlineStart: "2rem", borderInlineStart: "2px solid var(--brand)", marginInlineStart: ".8rem", fontSize: ".9rem" }}>{b.replace(/^-+\s*/, "")}</div>
            : <div key={i} style={{ fontWeight: 700, fontSize: ".95rem", padding: ".25rem .5rem", background: "#fff", borderRadius: 8, border: "1px solid var(--line)" }}>{b}</div>
          )}
        </div>
      </div>
      <p className="tiny muted" style={{ margin: 0 }}>{L("تقدر تصوّر الشاشة وتحطها في الدرس أو تطبعها.", "You can screenshot it into the lesson or print it.")}</p>
    </div>
  );
}

function RoadmapTool({ courses }: { courses: Any[] }) {
  const { L } = useLT();
  const [title, setTitle] = useState(L("خطة الكورس", "Course plan"));
  const [steps, setSteps] = useState(L("الحصة ١ — مقدمة\nالحصة ٢ — الأساسيات\nامتحان قصير\nالحصة ٣ — التطبيقات\nالمراجعة النهائية", "Session 1 — Introduction\nSession 2 — Basics\nShort quiz\nSession 3 — Applications\nFinal revision"));
  const list = steps.split("\n").map((s) => s.trim()).filter(Boolean);

  return (
    <div className="stack-sm">
      <Field label={L("عنوان الخطة", "Plan title")}><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label={L("الخطوات", "Steps")} hint={L("كل سطر مرحلة — تقدر تكتب بعدها تاريخ", "Each line is a stage — you can add a date after it")}>
        <textarea className="field" rows={6} value={steps} onChange={(e) => setSteps(e.target.value)} style={{ fontFamily: "inherit" }} />
      </Field>
      <div style={{ border: "1px solid var(--line)", borderRadius: 14, padding: "1rem" }}>
        <strong>{title}</strong>
        <div style={{ marginTop: ".6rem" }}>
          {list.map((step, i) => (
            <div key={i} className="row" style={{ gap: ".6rem", alignItems: "flex-start" }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <span style={{ width: 22, height: 22, borderRadius: "50%", background: "var(--brand)", color: "#fff", display: "grid", placeItems: "center", fontSize: ".7rem", fontWeight: 700 }}>{i + 1}</span>
                {i < list.length - 1 && <span style={{ width: 2, height: 26, background: "var(--line)" }} />}
              </div>
              <div className="small" style={{ paddingTop: ".15rem" }}>{step}</div>
            </div>
          ))}
        </div>
      </div>
      <p className="tiny muted" style={{ margin: 0 }}>{L(`${num(courses.length)} كورس متاح عندك — اربط الخطة بأي كورس واعرضها في أوله.`, `${num(courses.length)} courses available — link the plan to any course and show it at its start.`)}</p>
    </div>
  );
}

function CardsTool({ courses }: { courses: Any[] }) {
  const { L } = useLT();
  const [decks, setDecks] = useState<Any[]>([]);
  const [open, setOpen] = useState<Any>(null);
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const load = useCallback(async () => {
    try { const res = await api<Any>("/decks"); setDecks(res.decks || []); } catch (e) { setMsg(errorMessage(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const create = async () => {
    if (!name.trim()) return;
    setBusy("new");
    try {
      await api("/decks", { method: "POST", body: { name: name.trim(), cards: [{ front: "", back: "" }] } });
      setName(""); setMsg(L("المجموعة اتعملت — ضيف البطاقات.", "The deck was created — add the cards.")); await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const save = async (deck: Any) => {
    setBusy("save");
    try {
      await api(`/decks/${deck.id}`, { method: "PATCH", body: { name: deck.name, cards: deck.cards } });
      setMsg(L("البطاقات اتحفظت.", "The cards were saved.")); await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const review = open && open.cards?.filter((c: Any) => c.front && c.back).length > 0;
  const cards = (open?.cards || []).filter((c: Any) => c.front && c.back);

  return (
    <div className="stack-sm">
      {msg && <Notice>{msg}</Notice>}
      <div className="row" style={{ gap: ".4rem" }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={L("اسم مجموعة البطاقات", "Deck name")} />
        <Button onClick={create} disabled={busy === "new" || !name.trim()}>{L("مجموعة جديدة", "New deck")}</Button>
      </div>

      {decks.length === 0 ? <p className="small muted">{L("مفيش مجموعات لسه.", "No decks yet.")}</p> : (
        <div className="stack" style={{ gap: ".35rem" }}>
          {decks.map((d) => (
            <div key={d.id} className="row-between" style={{ border: "1px solid var(--line)", borderRadius: 10, padding: ".45rem .6rem" }}>
              <div>
                <div className="small bold">{d.name}</div>
                <div className="tiny muted">{L(`${num(d.count)} بطاقة`, `${num(d.count)} cards`)}</div>
              </div>
              <div className="row" style={{ gap: ".3rem" }}>
                <Button size="sm" variant="ghost" onClick={() => { setOpen(d); setIdx(0); setFlipped(false); }}>{L("مراجعة", "Review")}</Button>
                <Button size="sm" variant="ghost" onClick={() => setOpen({ ...d, editing: true })}>{L("تعديل", "Edit")}</Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {open?.editing && (
        <div className="stack-sm" style={{ border: "1px solid var(--line)", borderRadius: 12, padding: ".6rem" }}>
          <div className="row-between">
            <strong className="small">{L("تعديل:", "Editing:")} {open.name}</strong>
            <div className="row" style={{ gap: ".3rem" }}>
              <Button size="sm" onClick={() => save(open)} disabled={busy === "save"}>{L("حفظ", "Save")}</Button>
              <Button size="sm" variant="ghost" onClick={() => setOpen(null)}>{L("إغلاق", "Close")}</Button>
            </div>
          </div>
          {(open.cards || []).map((c: Any, i: number) => (
            <div key={i} className="row" style={{ gap: ".3rem" }}>
              <Input value={c.front} onChange={(e) => { const cards2 = [...open.cards]; cards2[i] = { ...c, front: e.target.value }; setOpen({ ...open, cards: cards2 }); }} placeholder={L("السؤال / الكلمة", "Question / word")} />
              <Input value={c.back} onChange={(e) => { const cards2 = [...open.cards]; cards2[i] = { ...c, back: e.target.value }; setOpen({ ...open, cards: cards2 }); }} placeholder={L("الإجابة", "Answer")} />
              <Button size="sm" variant="ghost" onClick={() => setOpen({ ...open, cards: open.cards.filter((_: Any, j: number) => j !== i) })}>×</Button>
            </div>
          ))}
          <Button size="sm" variant="ghost" onClick={() => setOpen({ ...open, cards: [...(open.cards || []), { front: "", back: "" }] })}>+ {L("بطاقة", "Card")}</Button>
        </div>
      )}

      {open && !open.editing && review && (
        <div className="stack-sm">
          <div className="row-between"><strong className="small">{open.name}</strong><span className="tiny muted">{idx + 1} / {cards.length}</span></div>
          <div onClick={() => setFlipped((f) => !f)}
               style={{ minHeight: 130, display: "grid", placeItems: "center", textAlign: "center", padding: "1rem", borderRadius: 14, border: "2px solid var(--line)", background: flipped ? "var(--brand)" : "#fff", color: flipped ? "#fff" : "inherit", cursor: "pointer", fontSize: "1.15rem", fontWeight: 700 }}>
            {flipped ? cards[idx]?.back : cards[idx]?.front}
          </div>
          <div className="row" style={{ gap: ".4rem", justifyContent: "center" }}>
            <Button size="sm" variant="ghost" onClick={() => { setIdx((i) => (i - 1 + cards.length) % cards.length); setFlipped(false); }}>{L("السابق", "Previous")}</Button>
            <Button size="sm" variant="ghost" onClick={() => setFlipped((f) => !f)}>{L("اقلب", "Flip")}</Button>
            <Button size="sm" onClick={() => { setIdx((i) => (i + 1) % cards.length); setFlipped(false); }}>{L("التالي", "Next")}</Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(null)}>{L("إغلاق", "Close")}</Button>
          </div>
          <p className="tiny muted" style={{ textAlign: "center", margin: 0 }}>{L("اضغط على البطاقة عشان تشوف الإجابة.", "Tap the card to see the answer.")} {L(`${num(courses.length)} كورس متاح للربط.`, `${num(courses.length)} courses available to link.`)}</p>
        </div>
      )}
    </div>
  );
}

function ChartsTool({ students }: { students: Any[] }) {
  const { L } = useLT();
  const [metric, setMetric] = useState<"avgScore" | "courses" | "paid">("avgScore");
  const [picked, setPicked] = useState("");
  const [grades, setGrades] = useState<Any[]>([]);

  useEffect(() => {
    if (!picked) { setGrades([]); return; }
    api<Any>(`/students/${picked}/full`).then((r) => setGrades(r.grades || [])).catch(() => setGrades([]));
  }, [picked]);

  const rows = students
    .map((s) => ({ name: s.name, value: metric === "avgScore" ? (s.avgScore || 0) : metric === "courses" ? (s.courses || 0) : (s.paid ? 1 : 0) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 12);
  const max = Math.max(1, ...rows.map((r) => r.value));
  const label = metric === "avgScore" ? L("متوسط الدرجات %", "Average mark %") : metric === "courses" ? L("عدد الكورسات", "Number of courses") : L("حالة الدفع", "Payment status");

  return (
    <div className="stack-sm">
      <div className="row" style={{ gap: ".4rem", flexWrap: "wrap" }}>
        <Select value={metric} onChange={(e) => setMetric(e.target.value as Any)}>
          <option value="avgScore">{L("متوسط الدرجات", "Average mark")}</option>
          <option value="courses">{L("عدد الكورسات", "Number of courses")}</option>
          <option value="paid">{L("الطلاب الدافعين", "Paying students")}</option>
        </Select>
        <span className="tiny muted">{label} — {L("أعلى", "top")} {rows.length} {L("طالب", "students")}</span>
      </div>
      {rows.length === 0 ? <p className="small muted">{L("مفيش طلاب لسه.", "No students yet.")}</p> : (
        <div className="stack" style={{ gap: ".3rem" }}>
          {rows.map((r) => (
            <div key={r.name} className="row" style={{ gap: ".4rem", alignItems: "center" }}>
              <span className="tiny" style={{ minWidth: 90, textAlign: "start" }}>{r.name}</span>
              <div style={{ flex: 1, height: 16, background: "var(--line)", borderRadius: 6 }}>
                <div style={{ width: `${Math.round((r.value / max) * 100)}%`, height: 16, background: "var(--brand)", borderRadius: 6 }} />
              </div>
              <span className="tiny tabular" style={{ minWidth: 34 }}>{num(r.value)}</span>
            </div>
          ))}
        </div>
      )}

      <Field label={L("درجات طالب معيّن", "A particular student's marks")}>
        <Select value={picked} onChange={(e) => setPicked(e.target.value)}>
          <option value="">{L("اختار طالب", "Pick a student")}</option>
          {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      </Field>
      {grades.length > 0 && (
        <div className="stack" style={{ gap: ".25rem" }}>
          {grades.map((g: Any, i: number) => (
            <div key={i} className="row" style={{ gap: ".4rem", alignItems: "center" }}>
              <span className="tiny" style={{ minWidth: 110 }}>{g.title}</span>
              <div style={{ flex: 1, height: 12, background: "var(--line)", borderRadius: 6 }}>
                <div style={{ width: `${Math.round(((g.score || 0) / (g.max || 1)) * 100)}%`, height: 12, background: "var(--accent, #c8912f)", borderRadius: 6 }} />
              </div>
              <span className="tiny tabular">{g.score}/{g.max}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const STOP = new Set(["من", "في", "على", "عن", "إلى", "الى", "هو", "هي", "هم", "التي", "الذي", "كان", "كانت", "مع", "هذا", "هذه", "ذلك", "كل", "بعد", "قبل", "بين", "عند", "لأن", "لان", "ثم", "قد", "ما", "لا", "أن", "ان", "أو", "او", "و"]);

function QuestionsTool() {
  const { L } = useLT();
  const [text, setText] = useState("");
  const [count, setCount] = useState(5);
  const [out, setOut] = useState<Any[]>([]);
  const [msg, setMsg] = useState("");

  const build = () => {
    const sentences = text.replace(/\s+/g, " ").split(/[.!؟?\n]+/).map((x) => x.trim()).filter((x) => x.split(" ").length >= 6);
    if (sentences.length < 2) { setMsg(L("اكتب فقرة من ٢ جمل على الأقل (٦ كلمات أو أكتر لكل جملة).", "Write at least two sentences (six words or more each).")); return; }
    setMsg("");
    const terms = Array.from(new Set(
      text.replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, " ").split(/\s+/)
        .filter((w) => w.length > 3 && !STOP.has(w))
    ));
    const picked = sentences.slice(0, count).map((sentence, i) => {
      const words = sentence.split(" ");
      const target = words.filter((w) => terms.includes(w)).sort((a, b) => b.length - a.length)[0] || words[words.length - 1];
      // البدائل من برّه الجملة، وبنفس طول الكلمة تقريبًا — عشان ماتبقاش كلمة من نفس السطر
      const inSentence = new Set(words.map((w) => w.replace(/[^\u0600-\u06FFa-zA-Z0-9]/g, "")));
      const outside = terms.filter((t) => t !== target && !inSentence.has(t));
      const similar = outside
        .map((t) => ({ t, d: Math.abs(t.length - target.length) }))
        .filter((x) => x.d <= 3)
        .sort((a, b) => a.d - b.d || Math.random() - 0.5)
        .map((x) => x.t);
      const pool = similar.length >= 3 ? similar : outside;
      const distractors = pool.sort(() => Math.random() - 0.5).slice(0, 3);
      const weak = distractors.length < 3;
      const options = [target, ...distractors].sort(() => Math.random() - 0.5);
      return {
        q: sentence.replace(target, "______"),
        options,
        correct: options.indexOf(target),
        answer: target,
        points: 1,
        weak,
      };
    });
    setOut(picked);
  };

  const asText = out.map((q, i) => `${i + 1}) ${q.q}\n${q.options.map((o: string, j: number) => `   ${j === q.correct ? "✔" : "-"} ${o}`).join("\n")}`).join("\n\n");

  return (
    <div className="stack-sm">
      <p className="small" style={{ background: "var(--surface-2)", borderRadius: 10, padding: ".5rem .7rem", margin: 0 }}>
        {L("راجع البدائل قبل الاستخدام — الأداة بتقترح، والمراجعة مسؤولية المدرس.", "Review the options before using them — the tool suggests, and reviewing is the teacher's job.")}
      </p>
      <Field label={L("النص أو الدرس", "Text or lesson")} hint={L("الصق نص الدرس — الأداة تطلع أسئلة اختيار من متعدد بالكلمات المفتاحية", "Paste the lesson text and the tool produces multiple-choice questions from its key words")}>
        <textarea className="field" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={L("الصق هنا نص الدرس…", "Paste the lesson text here…")} style={{ fontFamily: "inherit" }} />
      </Field>
      <div className="row" style={{ gap: ".4rem" }}>
        <Input type="number" value={count} onChange={(e) => setCount(Math.min(20, Math.max(1, Number(e.target.value) || 5)))} style={{ maxWidth: 90 }} />
        <span className="small muted">{L("سؤال", "questions")}</span>
        <Button onClick={build}>{L("ولّد الأسئلة", "Generate the questions")}</Button>
        {out.length > 0 && <Button variant="ghost" onClick={() => navigator.clipboard?.writeText(asText)}>{L("انسخ الكل", "Copy all")}</Button>}
      </div>
      {msg && <Notice tone="warn">{msg}</Notice>}
      {out.length > 0 && (
        <div className="stack" style={{ gap: ".5rem" }}>
          {out.map((q, i) => (
            <div key={i} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: ".5rem .6rem" }}>
              <div className="small bold">{i + 1}) {q.q}</div>
              <div className="stack" style={{ gap: ".15rem", marginTop: ".3rem" }}>
                {q.options.map((o: string, j: number) => (
                  <div key={j} className="small" style={{ color: j === q.correct ? "var(--brand)" : "inherit", fontWeight: j === q.correct ? 700 : 400 }}>
                    {j === q.correct ? "✔" : "•"} {o}
                  </div>
                ))}
              </div>
            </div>
          ))}
          <p className="tiny muted" style={{ margin: 0 }}>{L("راجع الأسئلة قبل ما تحطها في امتحان — التوليد آلي من نص الدرس.", "Review the questions before putting them in an exam — they are generated automatically from the lesson text.")}</p>
        </div>
      )}
    </div>
  );
}

function BoardTool() {
  const { L } = useLT();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [color, setColor] = useState("#0e5c4a");
  const [width, setWidth] = useState(3);
  const [eraser, setEraser] = useState(false);

  const setup = (el: HTMLCanvasElement | null) => {
    canvasRef.current = el;
    if (!el) return;
    const ratio = window.devicePixelRatio || 1;
    el.width = el.offsetWidth * ratio;
    el.height = el.offsetHeight * ratio;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, el.width, el.height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  };

  const pos = (e: Any) => {
    const r = canvasRef.current!.getBoundingClientRect();
    const p = e.touches ? e.touches[0] : e;
    return { x: p.clientX - r.left, y: p.clientY - r.top };
  };

  const start = (e: Any) => { drawing.current = true; last.current = pos(e); };
  const move = (e: Any) => {
    if (!drawing.current) return;
    e.preventDefault();
    const ctx = canvasRef.current?.getContext("2d");
    const p = pos(e);
    if (ctx && last.current) {
      ctx.strokeStyle = eraser ? "#ffffff" : color;
      ctx.lineWidth = eraser ? width * 5 : width;
      ctx.beginPath();
      ctx.moveTo(last.current.x, last.current.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    last.current = p;
  };
  const end = () => { drawing.current = false; last.current = null; };

  const clear = () => {
    const el = canvasRef.current;
    const ctx = el?.getContext("2d");
    if (el && ctx) { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, el.width, el.height); }
  };

  const save = () => {
    const url = canvasRef.current?.toDataURL("image/png");
    if (!url) return;
    const a = document.createElement("a");
    a.href = url; a.download = "board.png"; a.click();
  };

  return (
    <div className="stack-sm">
      <div className="row" style={{ gap: ".35rem", flexWrap: "wrap" }}>
        {["#0e5c4a", "#111827", "#dc2626", "#2563eb", "#c8912f"].map((c) => (
          <button key={c} type="button" onClick={() => { setColor(c); setEraser(false); }}
            style={{ width: 26, height: 26, borderRadius: "50%", background: c, border: color === c && !eraser ? "3px solid #111" : "1px solid var(--line)", cursor: "pointer" }} />
        ))}
        <Button size="sm" variant={eraser ? "primary" : "ghost"} onClick={() => setEraser((v) => !v)}>{L("ممحاة", "Eraser")}</Button>
        <Input type="range" min={1} max={10} value={width} onChange={(e) => setWidth(Number(e.target.value))} style={{ maxWidth: 110 }} />
        <Button size="sm" variant="ghost" onClick={clear}>{L("مسح الكل", "Clear all")}</Button>
        <Button size="sm" onClick={save}>{L("حفظ الصورة", "Save the image")}</Button>
      </div>
      <canvas
        ref={setup}
        onMouseDown={start} onMouseMove={move} onMouseUp={end} onMouseLeave={end}
        onTouchStart={start} onTouchMove={move} onTouchEnd={end}
        style={{ width: "100%", height: 340, border: "1px solid var(--line)", borderRadius: 12, touchAction: "none", background: "#fff" }}
      />
      <p className="tiny muted" style={{ margin: 0 }}>{L("ارسم بإيدك على الموبايل أو بالماوس، ونزّل الصورة تحطها في الدرس.", "Draw by hand on a phone or with the mouse, then download the image into the lesson.")}</p>
    </div>
  );
}
