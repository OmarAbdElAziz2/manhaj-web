"use client";

import { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { Badge, Button, Card, EmptyState, Field, Input, Loading, Notice, PageHeader, Select, Stat, Textarea } from "@/components/ui";

type Any = any;

const SEVERITY_TONE: Record<string, any> = { watch: "warn", declining: "accent", urgent: "danger" };
const STATUS_LABEL: Record<string, string> = { open: "جديدة", in_progress: "شغال عليها", resolved: "محلولة", dismissed: "اتلغت" };

export default function RescuePage() {
  const { ready, authed } = useRequireAuth(["teacher"]);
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
        title="الإنقاذ المبكر"
        subtitle="الطلاب اللي بيتعرضوا للتراجع بيتكشفوا بدري — بقواعد انت اللي بتظبطها، ومفيش رسالة بتتبعت لوحدها."
        actions={<div className="row"><Button variant="ghost" onClick={() => setShowRules((v) => !v)}>{showRules ? "إغلاق القواعد" : "قواعد التقييم"}</Button><Button onClick={scan} disabled={busy === "scan"}>{busy === "scan" ? "بيفحص…" : "افحص الطلاب دلوقتي"}</Button></div>}
      />

      {err && <Notice tone="error">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}

      <div className="grid-3">
        <Stat label="طلاب معرضين للخطر" value={s.atRisk ?? 0} hint="معرض للتراجع أو محتاج تدخل عاجل" accent />
        <Stat label="محتاجين متابعة" value={s.needsFollowUp ?? 0} hint="حالات مفتوحة على طلاب" />
        <Stat label="حالات جديدة (٧ أيام)" value={s.newCases ?? 0} />
        <Stat label="حالات مفتوحة" value={(s.open ?? 0) + (s.inProgress ?? 0)} hint={`${s.open ?? 0} جديدة • ${s.inProgress ?? 0} شغال عليها`} />
        <Stat label="حالات محلولة" value={s.resolved ?? 0} />
        <Stat label="متوسط وقت الحل" value={s.avgHandleDays != null ? `${s.avgHandleDays} يوم` : "—"} />
        <Stat label="نسبة نجاح التدخل" value={s.successRate != null ? `${s.successRate}٪` : "—"} hint="من الحالات اللي اتقاس نتيجتها" />
      </div>

      {(s.byCourse || []).length > 0 && (
        <Card>
          <h2 className="card-title">توزيع المشاكل حسب الكورس</h2>
          <div className="stack-sm" style={{ marginTop: ".6rem" }}>
            {(s.byCourse || []).map((r: Any) => (
              <div key={r.course} className="row-between small">
                <span>{r.course}</span>
                <strong>{r.count}</strong>
              </div>
            ))}
          </div>
        </Card>
      )}

      {showRules && (
        <Card>
          <h2 className="card-title">قواعد التقييم</h2>
          <p className="small muted" style={{ marginTop: ".3rem" }}>كل قاعدة ليها وزن؛ مجموع أوزان القواعد اللي اتحققت هو درجة الخطورة. المستويات: {(levels || []).map((l) => `${l.label} من ${l.min}`).join(" • ")}</p>
          <div className="stack-sm" style={{ marginTop: ".8rem" }}>
            {rules.map((r, i) => (
              <div key={r.key} className="item-edit">
                <div className="row-between">
                  <strong className="small">{r.label}</strong>
                  <label className="tiny muted row" style={{ gap: ".35rem" }}>
                    <input type="checkbox" checked={r.enabled !== false} onChange={(e) => setRules((prev) => prev.map((x, j) => (j === i ? { ...x, enabled: e.target.checked } : x)))} />
                    مفعّلة
                  </label>
                </div>
                <div className="row" style={{ marginTop: ".4rem", gap: ".5rem", flexWrap: "wrap" }}>
                  <label className="tiny muted">الوزن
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
          <h3 className="small" style={{ marginTop: "1rem" }}>حدود مستويات الخطورة</h3>
          <p className="tiny muted">أي طالب درجته توصل الحد ده يتحسب في المستوى ده (الأعلى يفوز).</p>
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
            <Button onClick={saveRules} disabled={busy === "rules"}>{busy === "rules" ? "بيحفظ…" : "حفظ القواعد"}</Button>
          </div>
        </Card>
      )}

      <Card>
        <div className="row-between">
          <h2 className="card-title">حالات المتابعة</h2>
          <Select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: 160 }}>
            <option value="open">جديدة</option>
            <option value="in_progress">شغال عليها</option>
            <option value="resolved">محلولة</option>
            <option value="dismissed">اتلغت</option>
            <option value="all">كل الحالات</option>
          </Select>
        </div>
        {cases.length === 0 ? (
          <EmptyState title="مفيش حالات هنا">اضغط «افحص الطلاب دلوقتي» والنظام هيكتشف اللي محتاج متابعة.</EmptyState>
        ) : (
          <div className="stack-sm" style={{ marginTop: ".7rem" }}>
            {cases.map((c: Any) => (
              <button key={c._id} type="button" className="item-edit" onClick={() => setOpenCase(c)} style={{ textAlign: "start", width: "100%" }}>
                <div className="row-between">
                  <strong className="small">{c.studentName}</strong>
                  <Badge tone={SEVERITY_TONE[c.severity] || "default"}>{sevLabel[c.severity] || c.severity}</Badge>
                </div>
                <div className="tiny muted">{c.courseTitle || "من غير كورس"}{c.groupName ? ` • ${c.groupName}` : ""} • {STATUS_LABEL[c.status] || c.status} • درجة {c.score}</div>
                <div className="tiny" style={{ marginTop: ".25rem" }}>{(c.reasons || []).slice(0, 3).join(" • ")}</div>
              </button>
            ))}
          </div>
        )}
      </Card>

      {openCase && (
        <Card>
          <div className="row-between">
            <h2 className="card-title">{openCase.studentName}</h2>
            <Button variant="ghost" onClick={() => setOpenCase(null)}>إغلاق</Button>
          </div>
          <p className="small muted" style={{ marginTop: ".3rem" }}>
            {openCase.courseTitle || "من غير كورس"} • {sevLabel[openCase.severity] || openCase.severity} • درجة {openCase.score} • {STATUS_LABEL[openCase.status]}
          </p>
          <div className="stack-sm" style={{ marginTop: ".6rem" }}>
            {(openCase.reasons || []).map((r: string) => <div key={r} className="small">• {r}</div>)}
          </div>

          <div className="grid-2" style={{ marginTop: ".9rem" }}>
            <Field label="الإجراء المقترح">
              <Textarea defaultValue={openCase.actionRequired || ""} rows={2} onBlur={(e) => e.target.value !== (openCase.actionRequired || "") && patchCase(openCase._id, { actionRequired: e.target.value })} placeholder="مثال: المدرس يتصل بولي الأمر ويحدد موعد مراجعة" />
            </Field>
            <Field label="المسؤول عن المتابعة">
              <Input defaultValue={openCase.ownerName || ""} onBlur={(e) => e.target.value !== (openCase.ownerName || "") && patchCase(openCase._id, { ownerName: e.target.value })} placeholder="اسم المسؤول" />
            </Field>
          </div>

          <div className="row" style={{ marginTop: ".7rem", gap: ".4rem", flexWrap: "wrap" }}>
            {actions.map((a: Any) => (
              <Button key={a.key} variant="ghost" onClick={() => patchCase(openCase._id, { action: a.key })} disabled={busy === openCase._id}>{a.label}</Button>
            ))}
          </div>
          <p className="tiny muted" style={{ marginTop: ".4rem" }}>الإجراءات بتتسجل في تاريخ الحالة. مفيش تنبيه بيتبعت لأي حد تلقائيًا — انت اللي بتبعت.</p>

          <div className="row" style={{ marginTop: ".8rem", gap: ".4rem", flexWrap: "wrap" }}>
            <Button onClick={() => patchCase(openCase._id, { status: "in_progress" })} disabled={busy === openCase._id}>شغال عليها</Button>
            <Button onClick={() => patchCase(openCase._id, { status: "resolved", outcome: { improved: true } })} disabled={busy === openCase._id}>اتحلّت — اتحسن</Button>
            <Button variant="ghost" onClick={() => patchCase(openCase._id, { status: "resolved", outcome: { improved: false, stillNeedsHelp: true } })} disabled={busy === openCase._id}>اتقفلت — لسه محتاج متابعة</Button>
          </div>

          <h3 className="small" style={{ marginTop: "1rem" }}>قياس نتيجة التدخل</h3>
          <div className="grid-3" style={{ marginTop: ".4rem" }}>
            {[
              { k: "assignmentsSubmitted", label: "سلّم الواجبات" },
              { k: "backToLessons", label: "رجع يتابع الدروس" },
              { k: "stillNeedsHelp", label: "لسه محتاج متابعة" },
              { k: "improved", label: "اتحسن عمومًا" },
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

          <h3 className="small" style={{ marginTop: "1rem" }}>تاريخ الحالة</h3>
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
