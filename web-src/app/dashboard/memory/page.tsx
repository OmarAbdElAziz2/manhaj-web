"use client";

import { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { Badge, Button, Card, EmptyState, Field, Input, Loading, Notice, PageHeader, Select } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";
import { systemTextLabel } from "@/lib/format";

type Any = any;

export default function MemoryPage() {
  const { ready, authed } = useRequireAuth(["teacher"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  // لافتات السيرفر جاية عربي — بنترجمها بمفتاحها
  const ENTITY_EN: Record<string, string> = { "كورس": "Course", "درس": "Lesson", "امتحان": "Exam", "سؤال": "Question", "واجب": "Assignment", "باب": "Chapter", "وحدة": "Unit" };
  const OP_EN: Record<string, string> = { "إنشاء": "Create", "تعديل": "Update", "حذف": "Delete", "استعادة إصدار": "Restore version", "استعادة": "Restore", "نشر": "Publish" };
  const entityLabel = (v: string) => (locale === "ar" ? (v || "") : (ENTITY_EN[v || ""] || v || ""));
  const opLabel = (v: string) => (locale === "ar" ? (v || "") : (OP_EN[v || ""] || v || ""));
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [feed, setFeed] = useState<Any[]>([]);
  const [filters, setFilters] = useState({ q: "", entityType: "", op: "", from: "", to: "" });
  const [detail, setDetail] = useState<Any>(null);
  const [compare, setCompare] = useState<Any>(null);
  const [impacted, setImpacted] = useState<Any>(null);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setErr("");
    try {
      const qs = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => { if (v) qs.set(k, v); });
      const res = await api<Any>(`/memory/activity?${qs.toString()}`);
      setFeed(res.entries || []);
    } catch (e) { setErr(errorMessage(e)); } finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { if (ready && authed) load(); }, [ready, authed, load]);

  const openVersion = async (id: string) => {
    setBusy(id); setErr(""); setCompare(null); setImpacted(null);
    try {
      const res = await api<Any>(`/memory/versions/${id}`);
      setDetail(res);
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const restore = async (id: string) => {
    if (!window.confirm(L("ترجّع الإصدار ده؟ الاستعادة بتتسجل كإصدار جديد ومش بتمحي التاريخ.", "Restore this version? The restore is saved as a new version and history is never erased."))) return;
    setBusy("restore"); setErr(""); setMsg("");
    try {
      await api(`/memory/versions/${id}/restore`, { method: "POST", body: {} });
      setMsg(L("الإصدار اترجع، واتسجل كإصدار جديد.", "Version restored and saved as a new version."));
      await load();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const loadImpacted = async () => {
    if (!detail?.version) return;
    setBusy("impact"); setErr("");
    try {
      const qs = new URLSearchParams({ entityType: detail.version.entityType, entityId: String(detail.version.entityId) });
      if (detail.version.courseId) qs.set("courseId", String(detail.version.courseId));
      const res = await api<Any>(`/memory/impacted?${qs.toString()}`);
      setImpacted(res);
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  const compareWithPrevious = async () => {
    if (!detail?.version) return;
    setBusy("compare"); setErr("");
    try {
      const list = await api<Any>(`/memory/versions?entityType=${detail.version.entityType}&entityId=${detail.version.entityId}`);
      const rows: Any[] = list.versions || [];
      const idx = rows.findIndex((r) => String(r._id) === String(detail.version._id));
      const prev = rows[idx + 1];
      if (!prev) { setErr(L("مفيش إصدار أقدم للمقارنة.", "No older version to compare with.")); return; }
      const res = await api<Any>("/memory/versions", { method: "POST", body: { versionA: prev._id, versionB: detail.version._id } });
      setCompare(res);
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || loading) return <Loading />;

  return (
    <div className="stack">
      <PageHeader
        title={L("ذاكرة الأكاديمية", "Academy memory")}
        subtitle={L("كل تعديل على الكورسات والدروس بيتحفظ كإصدار — تعرف مين عدّل وإيه اللي اتغير، تقارن، ترجّع، وتعرف الطلاب المتأثرين.", "Every change to courses and lessons is kept as a version — see who changed what, compare, restore, and find the students affected.")}
      />

      {err && <Notice tone="error">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}

      <Card>
        <div className="grid-3">
          <Field label={L("بحث", "Search")}><Input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} placeholder={L("كلمة في وصف التعديل", "A word from the change summary")} /></Field>
          <Field label={L("نوع المحتوى", "Content type")}>
            <Select value={filters.entityType} onChange={(e) => setFilters({ ...filters, entityType: e.target.value })}>
              <option value="">{L("الكل", "All")}</option>
              <option value="course">{L("كورس", "Course")}</option>
              <option value="lesson">{L("درس", "Lesson")}</option>
              <option value="exam">{L("امتحان", "Exam")}</option>
              <option value="assignment">{L("واجب", "Assignment")}</option>
            </Select>
          </Field>
          <Field label={L("نوع العملية", "Action type")}>
            <Select value={filters.op} onChange={(e) => setFilters({ ...filters, op: e.target.value })}>
              <option value="">{L("الكل", "All")}</option>
              <option value="update">{L("تعديل", "Update")}</option>
              <option value="create">{L("إنشاء", "Create")}</option>
              <option value="restore">{L("استعادة", "Restore")}</option>
              <option value="delete">{L("حذف", "Delete")}</option>
            </Select>
          </Field>
          <Field label={L("من تاريخ", "From date")}><Input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} /></Field>
          <Field label={L("لتاريخ", "To date")}><Input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} /></Field>
          <div className="row" style={{ alignItems: "flex-end" }}><Button onClick={load}>{L("طبّق الفلتر", "Apply filter")}</Button></div>
        </div>
      </Card>

      <Card>
        <h2 className="card-title">{L("سجل النشاط", "Activity log")}</h2>
        {feed.length === 0 ? (
          <EmptyState title={L("مفيش تعديلات مسجّلة لسه", "No changes recorded yet")}>{L("أي تعديل على كورس أو درس بعد كده هيتسجل هنا تلقائي.", "Any change to a course or lesson will be recorded here automatically.")}</EmptyState>
        ) : (
          <div className="stack-sm" style={{ marginTop: ".6rem" }}>
            {feed.map((f: Any) => (
              <div key={f.kind + f.id} className="item-edit">
                <div className="row-between">
                  <strong className="small">{locale === "ar" ? (f.summary || f.opLabel) : (f.summaryEn || `${opLabel(f.opLabel)}${f.version ? ` #${f.version}` : ""}`)}</strong>
                  <Badge tone={f.kind === "version" ? "brand" : "default"}>{entityLabel(f.entityLabel)} • {opLabel(f.opLabel)}{f.version ? ` #${f.version}` : ""}</Badge>
                </div>
                <div className="tiny muted">{new Date(f.at).toLocaleString(locale === "ar" ? "ar-EG" : "en-GB")}{f.userName ? ` • ${L(f.userName, f.userNameEn || systemTextLabel(f.userName, locale))}` : ""}</div>
                {f.kind === "version" && (
                  <div className="row" style={{ marginTop: ".4rem", gap: ".4rem" }}>
                    <Button variant="ghost" onClick={() => openVersion(f.id)} disabled={busy === f.id}>{L("تفاصيل", "Details")}</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {detail?.version && (
        <Card>
          <div className="row-between">
            <h2 className="card-title">الإصدار #{detail.version.version} — {detail.version.summary}</h2>
            <Button variant="ghost" onClick={() => { setDetail(null); setCompare(null); setImpacted(null); }}>{L("إغلاق", "Close")}</Button>
          </div>
          <p className="small muted" style={{ marginTop: ".3rem" }}>{new Date(detail.version.at).toLocaleString(locale === "ar" ? "ar-EG" : "en-GB")} • {detail.version.userName}</p>

          <div className="stack-sm" style={{ marginTop: ".6rem" }}>
            {(detail.changes || []).map((c: Any, i: number) => (
              <div key={i} className="item-edit">
                <strong className="small">{c.field}</strong>
                {c.kind === "text" && (
                  <>
                    {(c.added || []).map((l: string, j: number) => <div key={`a${j}`} className="tiny" style={{ color: "var(--ok, #1c7c54)" }}>+ {l}</div>)}
                    {(c.removed || []).map((l: string, j: number) => <div key={`r${j}`} className="tiny" style={{ color: "var(--danger, #b3261e)" }}>− {l}</div>)}
                    {!(c.added || []).length && !(c.removed || []).length && <div className="tiny muted">{L("مفيش تغيير نصي واضح", "No clear text change")}</div>}
                  </>
                )}
                {c.kind === "list" && <div className="tiny muted">{L("قبل:", "Before:")} {c.before} {L("عنصر", "item(s)")} • {L("بعد:", "After:")} {c.after} {L("عنصر", "item(s)")}</div>}
                {c.kind === "value" && <div className="tiny muted">{L("قبل:", "Before:")} {c.before || "—"} • {L("بعد:", "After:")} {c.after || "—"}</div>}
              </div>
            ))}
          </div>

          <div className="row" style={{ marginTop: ".8rem", gap: ".4rem", flexWrap: "wrap" }}>
            <Button onClick={() => restore(detail.version._id)} disabled={busy === "restore"}>{busy === "restore" ? L("بيرجّع…", "Restoring…") : L("استعادة الإصدار ده", "Restore this version")}</Button>
            <Button variant="ghost" onClick={compareWithPrevious} disabled={busy === "compare"}>{L("قارن بالإصدار اللي قبله", "Compare with the previous version")}</Button>
            <Button variant="ghost" onClick={loadImpacted} disabled={busy === "impact"}>{L("الطلاب المتأثرين", "Affected students")}</Button>
          </div>

          {compare && (
            <div style={{ marginTop: ".8rem" }}>
              <h3 className="small">{L("مقارنة:", "Comparison:")} #{compare.a.version} → #{compare.b.version}</h3>
              <div className="stack-sm" style={{ marginTop: ".35rem" }}>
                {(compare.changes || []).map((c: Any, i: number) => (
                  <div key={i} className="tiny">
                    <strong>{c.field}:</strong>{" "}
                    {c.kind === "text" ? `+${(c.added || []).length} / −${(c.removed || []).length} سطر` : c.kind === "list" ? `${c.before} → ${c.after} عنصر` : `${c.before} → ${c.after}`}
                  </div>
                ))}
              </div>
            </div>
          )}

          {impacted && (
            <div style={{ marginTop: ".8rem" }}>
              <h3 className="small">{L("الطلاب المتأثرين", "Affected students")}</h3>
              {impacted.oldVersion && (
                <div className="stack-sm" style={{ marginTop: ".35rem" }}>
                  <div className="tiny muted">{L("درسوا النسخة القديمة", "Studied the old version")} ({(impacted.oldVersion || []).length}): {(impacted.oldVersion || []).map((s: Any) => s.name).join(" • ") || L("مفيش", "none")}</div>
                  <div className="tiny muted">{L("هيبدأوا بالنسخة الجديدة", "Will start on the new version")} ({(impacted.newVersion || []).length}): {(impacted.newVersion || []).map((s: Any) => s.name).join(" • ") || L("مفيش", "none")}</div>
                </div>
              )}
              {impacted.affected && (
                <div className="stack-sm" style={{ marginTop: ".35rem" }}>
                  {(impacted.affected || []).map((s: Any) => (
                    <div key={s.studentId} className="tiny muted">{s.name} — {s.attempts} {L("محاولة", "attempt(s)")}{s.best != null ? ` • ${L("أفضل نتيجة", "best score")} ${locale === "ar" ? `${s.best}٪` : `${s.best}%`}` : ""}</div>
                  ))}
                  {!(impacted.affected || []).length && <div className="tiny muted">{L("مفيش طلاب دخلوا الامتحان ده.", "No students have taken this exam.")}</div>}
                </div>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
