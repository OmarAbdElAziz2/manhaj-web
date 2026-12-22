"use client";

import { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { Badge, Button, Card, EmptyState, Field, Input, Loading, Notice, PageHeader, Select, Stat, Textarea } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type Any = any;

const SEVERITY_TONE: Record<string, any> = { watch: "warn", declining: "accent", urgent: "danger" };
const STATUS_LABEL: Record<string, string> = { open: "جديدة", in_progress: "شغال عليها", resolved: "محلولة", dismissed: "اتلغت" };
const STATUS_LABEL_EN: Record<string, string> = { open: "New", in_progress: "In progress", resolved: "Resolved", dismissed: "Dismissed" };
const SEV_LABEL: Record<string, Record<string, string>> = {
  ar: { watch: "يحتاج متابعة", declining: "معرض للتراجع", urgent: "يحتاج تدخل عاجل" },
  en: { watch: "Needs follow-up", declining: "At risk of decline", urgent: "Needs urgent action" },
};
const ACTION_EN: Record<string, string> = {
  remind_student: "Remind the student",
  assign_teacher: "Assign a teacher to follow up",
  notify_parent: "Notify the guardian",
  review_lesson: "Review a specific lesson",
  redo_questions: "Redo a question set",
  catchup_plan: "Catch-up plan for missed lessons",
  schedule_followup: "Book a follow-up",
};

export default function RescuePage() {
  const { ready, authed } = useRequireAuth(["teacher"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const statusLabel = (st: string) => (locale === "ar" ? STATUS_LABEL[st] : STATUS_LABEL_EN[st]) || st;
  // الأسباب جاية من السيرفر بالعربي ومعاها نسخة إنجليزي؛ بنختار حسب اللغة
  const reasonsFor = (c: Any): string[] => {
    const ar: string[] = c?.reasons || [];
    const en: string[] = c?.reasonsEn || [];
    return locale === "ar" ? ar : (en.length ? en : ar);
  };
  const [data, setData] = useState<Any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [openCase, setOpenCase] = useState<Any>(null);
  const [filter, setFilter] = useState("open");
  const [showRules, setShowRules] = useState(false);
  const [rules, setRules] = useState<Any[]>([]);
  const [levels, setLevels] = useState<Any[]>([]);

  const load = useCallback(async () => {
    setLoading(true); setErr("");
    try {
      const res = await api<Any>("/rescue");
      setData(res);
      setRules(res.rules || []);
      setLevels(res.levels || []);
    } catch (e) { setErr(errorMessage(e)); } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (ready && authed) load(); }, [ready, authed, load]);

  const scan = async () => {
    setBusy("scan"); setMsg(""); setErr("");
    try {
      const res = await api<Any>("/rescue/scan", { method: "POST", body: {} });
      setMsg(`الفحص خلص: ${res.scanned} طالب — ${res.created} حالة جديدة، ${res.updated} اتحدّثت، ${res.closed} اتقفلت.`);
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const saveRules = async () => {
    setBusy("rules"); setMsg(""); setErr("");
    try {
      await api("/rescue/rules", { method: "PATCH", body: { rules, levels } });
      setMsg("قواعد التقييم اتحفظت.");
      setShowRules(false);
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const patchCase = async (id: string, body: Any) => {
    setBusy(id); setErr(""); setMsg("");
    try {
      const res = await api<Any>(`/rescue/cases/${id}`, { method: "PATCH", body });
      setOpenCase(res.case);
      await load();
      setMsg("اتحدّثت الحالة.");
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || loading) return <Loading />;
  if (!data) return <div className="stack"><Notice tone="error">{err || "مش قادر أجيب بيانات الإنقاذ."}</Notice><Button onClick={load}>جرّب تاني</Button></div>;

  const s = data.stats || {};
  const cases: Any[] = (data.cases || []).filter((c: Any) => (filter === "all" ? true : c.status === filter));
  const sevLabel: Record<string, string> = data.severityLabels || {};
  const actions: Any[] = data.actions || [];

  return (
    <div className="stack">
      <PageHeader
        title={L("الإنقاذ المبكر", "Early rescue")}
        subtitle={L("الطلاب اللي بيتعرضوا للتراجع بيتكشفوا بدري — بقواعد انت اللي بتظبطها، ومفيش رسالة بتتبعت لوحدها.", "Students at risk are caught early, using rules you control. No message is ever sent automatically.")}
        actions={<div className="row"><Button variant="ghost" onClick={() => setShowRules((v) => !v)}>{showRules ? L("إغلاق القواعد", "Close rules") : L("قواعد التقييم", "Scoring rules")}</Button><Button onClick={scan} disabled={busy === "scan"}>{busy === "scan" ? L("بيفحص…", "Scanning…") : L("افحص الطلاب دلوقتي", "Scan students now")}</Button></div>}
      />

      {err && <Notice tone="error">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}

      <div className="grid-3">
        <Stat label={L("طلاب معرضين للخطر", "Students at risk")} value={s.atRisk ?? 0} hint={L("معرض للتراجع أو محتاج تدخل عاجل", "Declining or needing urgent action")} accent />
        <Stat label={L("محتاجين متابعة", "Need follow-up")} value={s.needsFollowUp ?? 0} hint={L("حالات مفتوحة على طلاب", "Open cases across students")} />
        <Stat label={L("حالات جديدة (٧ أيام)", "New cases (7 days)")} value={s.newCases ?? 0} />
        <Stat label={L("حالات مفتوحة", "Open cases")} value={(s.open ?? 0) + (s.inProgress ?? 0)} hint={`${s.open ?? 0} ${L("جديدة", "new")} • ${s.inProgress ?? 0} ${L("شغال عليها", "in progress")}`} />
        <Stat label={L("حالات محلولة", "Resolved cases")} value={s.resolved ?? 0} />
        <Stat label={L("متوسط وقت الحل", "Average time to resolve")} value={s.avgHandleDays != null ? `${s.avgHandleDays} ${L("يوم", "days")}` : "—"} />
        <Stat label={L("نسبة نجاح التدخل", "Intervention success rate")} value={s.successRate != null ? `${s.successRate}${L("٪", "%")}` : "—"} hint={L("من الحالات اللي اتقاس نتيجتها", "Of cases with a measured outcome")} />
      </div>

      {(s.byCourse || []).length > 0 && (
        <Card>
          <h2 className="card-title">{L("توزيع المشاكل حسب الكورس", "Problems by course")}</h2>
          <div className="stack-sm" style={{ marginTop: ".6rem" }}>
            {(s.byCourse || []).map((r: Any) => (
              <div key={r.course} className="row-between small">
                <span>{r.course === "من غير كورس" ? L("من غير كورس", "No course") : r.course}</span>
                <strong>{r.count}</strong>
              </div>
            ))}
          </div>
        </Card>
      )}

      {showRules && (
        <Card>
          <h2 className="card-title">{L("قواعد التقييم", "Scoring rules")}</h2>
          <p className="small muted" style={{ marginTop: ".3rem" }}>{L("كل قاعدة ليها وزن؛ مجموع أوزان القواعد اللي اتحققت هو درجة الخطورة.", "Each rule carries a weight; the sum of triggered rules is the risk score.")} {L("المستويات:", "Levels:")} {(levels || []).map((l) => `${SEV_LABEL[locale]?.[l.key] || l.label} ${L("من", "from")} ${l.min}`).join(" • ")}</p>
          <div className="stack-sm" style={{ marginTop: ".8rem" }}>
            {rules.map((r, i) => (
              <div key={r.key} className="item-edit">
                <div className="row-between">
                  <strong className="small">{r.label}</strong>
                  <label className="tiny muted row" style={{ gap: ".35rem" }}>
                    <input type="checkbox" checked={r.enabled !== false} onChange={(e) => setRules((prev) => prev.map((x, j) => (j === i ? { ...x, enabled: e.target.checked } : x)))} />
                    {L("مفعّلة", "enabled")}
                  </label>
                </div>
                <div className="row" style={{ marginTop: ".4rem", gap: ".5rem", flexWrap: "wrap" }}>
                  <label className="tiny muted">{L("الوزن", "Weight")}
                    <Input type="number" min={0} max={100} value={r.weight} onChange={(e) => setRules((prev) => prev.map((x, j) => (j === i ? { ...x, weight: Number(e.target.value) } : x)))} style={{ width: 90 }} />
                  </label>
                  {Object.entries(r.params || {}).map(([k, v]) => (
                    <label key={k} className="tiny muted">{PARAM_LABEL[k] || k}
                      <Input type="number" value={Number(v)} onChange={(e) => setRules((prev) => prev.map((x, j) => (j === i ? { ...x, params: { ...x.params, [k]: Number(e.target.value) } } : x)))} style={{ width: 90 }} />
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <h3 className="small" style={{ marginTop: "1rem" }}>{L("حدود مستويات الخطورة", "Severity level thresholds")}</h3>
          <p className="tiny muted">{L("أي طالب درجته توصل الحد ده يتحسب في المستوى ده (الأعلى يفوز).", "A student whose score reaches a threshold lands in that level (highest wins).")}</p>
          <div className="row" style={{ marginTop: ".5rem", gap: ".6rem", flexWrap: "wrap" }}>
            {(levels || []).map((l: Any, i: number) => (
              <label key={l.key} className="tiny muted">{l.label}
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={l.min}
                  onChange={(e) => setLevels((prev) => prev.map((x, j) => (j === i ? { ...x, min: Number(e.target.value) } : x)))}
                  style={{ width: 90 }}
                />
              </label>
            ))}
          </div>

          <div className="row" style={{ marginTop: ".9rem" }}>
            <Button onClick={saveRules} disabled={busy === "rules"}>{busy === "rules" ? L("بيحفظ…", "Saving…") : L("حفظ القواعد", "Save rules")}</Button>
          </div>
        </Card>
      )}

      <Card>
        <div className="row-between">
          <h2 className="card-title">{L("حالات المتابعة", "Follow-up cases")}</h2>
          <Select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: 160 }}>
            <option value="open">{L("جديدة", "New")}</option>
            <option value="in_progress">{L("شغال عليها", "In progress")}</option>
            <option value="resolved">{L("محلولة", "Resolved")}</option>
            <option value="dismissed">{L("اتلغت", "Dismissed")}</option>
            <option value="all">{L("كل الحالات", "All cases")}</option>
          </Select>
        </div>
        {cases.length === 0 ? (
          <EmptyState title={L("مفيش حالات هنا", "No cases here")}>{L("اضغط «افحص الطلاب دلوقتي» والنظام هيكتشف اللي محتاج متابعة.", "Run “Scan students now” and the system will detect who needs follow-up.")}</EmptyState>
        ) : (
          <div className="stack-sm" style={{ marginTop: ".7rem" }}>
            {cases.map((c: Any) => (
              <button key={c._id} type="button" className="item-edit" onClick={() => setOpenCase(c)} style={{ textAlign: "start", width: "100%" }}>
                <div className="row-between">
                  <strong className="small">{c.studentName}</strong>
                  <Badge tone={SEVERITY_TONE[c.severity] || "default"}>{SEV_LABEL[locale]?.[c.severity] || sevLabel[c.severity] || c.severity}</Badge>
                </div>
                <div className="tiny muted">{c.courseTitle || L("من غير كورس", "No course")}{c.groupName ? ` • ${c.groupName}` : ""} • {statusLabel(c.status)} • {L("درجة", "score")} {c.score}</div>
                <div className="tiny" style={{ marginTop: ".25rem" }}>{reasonsFor(c).slice(0, 3).join(" • ")}</div>
              </button>
            ))}
          </div>
        )}
      </Card>

      {openCase && (
        <Card>
          <div className="row-between">
            <h2 className="card-title">{openCase.studentName}</h2>
            <Button variant="ghost" onClick={() => setOpenCase(null)}>{L("إغلاق", "Close")}</Button>
          </div>
          <p className="small muted" style={{ marginTop: ".3rem" }}>
            {openCase.courseTitle || L("من غير كورس", "No course")} • {SEV_LABEL[locale]?.[openCase.severity] || sevLabel[openCase.severity] || openCase.severity} • {L("درجة", "score")} {openCase.score} • {statusLabel(openCase.status)}
          </p>
          <div className="stack-sm" style={{ marginTop: ".6rem" }}>
            {reasonsFor(openCase).map((r: string) => <div key={r} className="small">• {r}</div>)}
          </div>

          <div className="grid-2" style={{ marginTop: ".9rem" }}>
            <Field label={L("الإجراء المقترح", "Suggested action")}>
              <Textarea defaultValue={openCase.actionRequired || ""} rows={2} onBlur={(e) => e.target.value !== (openCase.actionRequired || "") && patchCase(openCase._id, { actionRequired: e.target.value })} placeholder={L("مثال: المدرس يتصل بولي الأمر ويحدد موعد مراجعة", "e.g. Teacher calls the guardian and books a review")} />
            </Field>
            <Field label={L("المسؤول عن المتابعة", "Case owner")}>
              <Input defaultValue={openCase.ownerName || ""} onBlur={(e) => e.target.value !== (openCase.ownerName || "") && patchCase(openCase._id, { ownerName: e.target.value })} placeholder={L("اسم المسؤول", "Owner name")} />
            </Field>
          </div>

          <div className="row" style={{ marginTop: ".7rem", gap: ".4rem", flexWrap: "wrap" }}>
            {actions.map((a: Any) => (
              <Button key={a.key} variant="ghost" onClick={() => patchCase(openCase._id, { action: a.key })} disabled={busy === openCase._id}>{locale === "ar" ? a.label : (ACTION_EN[a.key] || a.label)}</Button>
            ))}
          </div>
          <p className="tiny muted" style={{ marginTop: ".4rem" }}>{L("الإجراءات بتتسجل في تاريخ الحالة. مفيش تنبيه بيتبعت لأي حد تلقائيًا — انت اللي بتبعت.", "Actions are logged in the case history. Nothing is sent automatically — you send it.")}</p>

          <div className="row" style={{ marginTop: ".8rem", gap: ".4rem", flexWrap: "wrap" }}>
            <Button onClick={() => patchCase(openCase._id, { status: "in_progress" })} disabled={busy === openCase._id}>{L("شغال عليها", "In progress")}</Button>
            <Button onClick={() => patchCase(openCase._id, { status: "resolved", outcome: { improved: true } })} disabled={busy === openCase._id}>{L("اتحلّت — اتحسن", "Resolved — improved")}</Button>
            <Button variant="ghost" onClick={() => patchCase(openCase._id, { status: "resolved", outcome: { improved: false, stillNeedsHelp: true } })} disabled={busy === openCase._id}>{L("اتقفلت — لسه محتاج متابعة", "Closed — still needs help")}</Button>
          </div>

          <h3 className="small" style={{ marginTop: "1rem" }}>{L("قياس نتيجة التدخل", "Outcome check")}</h3>
          <div className="grid-3" style={{ marginTop: ".4rem" }}>
            {[
              { k: "assignmentsSubmitted", label: L("سلّم الواجبات", "Submitted homework") },
              { k: "backToLessons", label: L("رجع يتابع الدروس", "Back to lessons") },
              { k: "stillNeedsHelp", label: L("لسه محتاج متابعة", "Still needs help") },
              { k: "improved", label: L("اتحسن عمومًا", "Improved overall") },
            ].map((f) => (
              <label key={f.k} className="small row" style={{ gap: ".35rem" }}>
                <input
                  type="checkbox"
                  checked={!!openCase.outcome?.[f.k]}
                  onChange={(e) => patchCase(openCase._id, { outcome: { ...(openCase.outcome || {}), [f.k]: e.target.checked } })}
                />
                {f.label}
              </label>
            ))}
          </div>

          <h3 className="small" style={{ marginTop: "1rem" }}>{L("تاريخ الحالة", "Case history")}</h3>
          <div className="stack-sm" style={{ marginTop: ".35rem" }}>
            {(openCase.history || []).slice().reverse().map((h: Any, i: number) => (
              <div key={i} className="tiny muted">{new Date(h.at).toLocaleString("ar-EG")} — {h.text} ({h.byName})</div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

const PARAM_LABEL: Record<string, string> = {
  days: "عدد الأيام",
  count: "العدد",
  pct: "النسبة ٪",
  points: "عدد النقاط",
  times: "عدد المرات",
};
