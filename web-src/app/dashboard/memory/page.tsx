"use client";

import { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { Badge, Button, Card, EmptyState, Field, Input, Loading, Notice, PageHeader, Select } from "@/components/ui";

type Any = any;

export default function MemoryPage() {
  const { ready, authed } = useRequireAuth(["teacher"]);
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
    if (!window.confirm("ترجّع الإصدار ده؟ الاستعادة بتتسجل كإصدار جديد ومش بتمحي التاريخ.")) return;
    setBusy("restore"); setErr(""); setMsg("");
    try {
      await api(`/memory/versions/${id}/restore`, { method: "POST", body: {} });
      setMsg("الإصدار اترجع، واتسجل كإصدار جديد.");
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
      if (!prev) { setErr("مفيش إصدار أقدم للمقارنة."); return; }
      const res = await api<Any>("/memory/versions", { method: "POST", body: { versionA: prev._id, versionB: detail.version._id } });
      setCompare(res);
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || loading) return <Loading />;

  return (
    <div className="stack">
      <PageHeader
        title="ذاكرة الأكاديمية"
        subtitle="كل تعديل على الكورسات والدروس بيتحفظ كإصدار — تعرف مين عدّل وإيه اللي اتغير، تقارن، ترجّع، وتعرف الطلاب المتأثرين."
      />

      {err && <Notice tone="error">{err}</Notice>}
      {msg && <Notice tone="ok">{msg}</Notice>}

      <Card>
        <div className="grid-3">
          <Field label="بحث"><Input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} placeholder="كلمة في وصف التعديل" /></Field>
          <Field label="نوع المحتوى">
            <Select value={filters.entityType} onChange={(e) => setFilters({ ...filters, entityType: e.target.value })}>
              <option value="">الكل</option>
              <option value="course">كورس</option>
              <option value="lesson">درس</option>
              <option value="exam">امتحان</option>
              <option value="assignment">واجب</option>
            </Select>
          </Field>
          <Field label="نوع العملية">
            <Select value={filters.op} onChange={(e) => setFilters({ ...filters, op: e.target.value })}>
              <option value="">الكل</option>
              <option value="update">تعديل</option>
              <option value="create">إنشاء</option>
              <option value="restore">استعادة</option>
              <option value="delete">حذف</option>
            </Select>
          </Field>
          <Field label="من تاريخ"><Input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} /></Field>
          <Field label="لتاريخ"><Input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} /></Field>
          <div className="row" style={{ alignItems: "flex-end" }}><Button onClick={load}>طبّق الفلتر</Button></div>
        </div>
      </Card>

      <Card>
        <h2 className="card-title">سجل النشاط</h2>
        {feed.length === 0 ? (
          <EmptyState title="مفيش تعديلات مسجّلة لسه">أي تعديل على كورس أو درس بعد كده هيتسجل هنا تلقائي.</EmptyState>
        ) : (
          <div className="stack-sm" style={{ marginTop: ".6rem" }}>
            {feed.map((f: Any) => (
              <div key={f.kind + f.id} className="item-edit">
                <div className="row-between">
                  <strong className="small">{f.summary || f.opLabel}</strong>
                  <Badge tone={f.kind === "version" ? "brand" : "default"}>{f.entityLabel} • {f.opLabel}{f.version ? ` #${f.version}` : ""}</Badge>
                </div>
                <div className="tiny muted">{new Date(f.at).toLocaleString("ar-EG")}{f.userName ? ` • ${f.userName}` : ""}</div>
                {f.kind === "version" && (
                  <div className="row" style={{ marginTop: ".4rem", gap: ".4rem" }}>
                    <Button variant="ghost" onClick={() => openVersion(f.id)} disabled={busy === f.id}>تفاصيل</Button>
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
            <Button variant="ghost" onClick={() => { setDetail(null); setCompare(null); setImpacted(null); }}>إغلاق</Button>
          </div>
          <p className="small muted" style={{ marginTop: ".3rem" }}>{new Date(detail.version.at).toLocaleString("ar-EG")} • {detail.version.userName}</p>

          <div className="stack-sm" style={{ marginTop: ".6rem" }}>
            {(detail.changes || []).map((c: Any, i: number) => (
              <div key={i} className="item-edit">
                <strong className="small">{c.field}</strong>
                {c.kind === "text" && (
                  <>
                    {(c.added || []).map((l: string, j: number) => <div key={`a${j}`} className="tiny" style={{ color: "var(--ok, #1c7c54)" }}>+ {l}</div>)}
                    {(c.removed || []).map((l: string, j: number) => <div key={`r${j}`} className="tiny" style={{ color: "var(--danger, #b3261e)" }}>− {l}</div>)}
                    {!(c.added || []).length && !(c.removed || []).length && <div className="tiny muted">مفيش تغيير نصي واضح</div>}
                  </>
                )}
                {c.kind === "list" && <div className="tiny muted">قبل: {c.before} عنصر • بعد: {c.after} عنصر</div>}
                {c.kind === "value" && <div className="tiny muted">قبل: {c.before || "—"} • بعد: {c.after || "—"}</div>}
              </div>
            ))}
          </div>

          <div className="row" style={{ marginTop: ".8rem", gap: ".4rem", flexWrap: "wrap" }}>
            <Button onClick={() => restore(detail.version._id)} disabled={busy === "restore"}>{busy === "restore" ? "بيرجّع…" : "استعادة الإصدار ده"}</Button>
            <Button variant="ghost" onClick={compareWithPrevious} disabled={busy === "compare"}>قارن بالإصدار اللي قبله</Button>
            <Button variant="ghost" onClick={loadImpacted} disabled={busy === "impact"}>الطلاب المتأثرين</Button>
          </div>

          {compare && (
            <div style={{ marginTop: ".8rem" }}>
              <h3 className="small">مقارنة: #{compare.a.version} → #{compare.b.version}</h3>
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
              <h3 className="small">الطلاب المتأثرين</h3>
              {impacted.oldVersion && (
                <div className="stack-sm" style={{ marginTop: ".35rem" }}>
                  <div className="tiny muted">درسوا النسخة القديمة ({(impacted.oldVersion || []).length}): {(impacted.oldVersion || []).map((s: Any) => s.name).join(" • ") || "مفيش"}</div>
                  <div className="tiny muted">هيبدأوا بالنسخة الجديدة ({(impacted.newVersion || []).length}): {(impacted.newVersion || []).map((s: Any) => s.name).join(" • ") || "مفيش"}</div>
                </div>
              )}
              {impacted.affected && (
                <div className="stack-sm" style={{ marginTop: ".35rem" }}>
                  {(impacted.affected || []).map((s: Any) => (
                    <div key={s.studentId} className="tiny muted">{s.name} — {s.attempts} محاولة{s.best != null ? ` • أفضل نتيجة ${s.best}٪` : ""}</div>
                  ))}
                  {!(impacted.affected || []).length && <div className="tiny muted">مفيش طلاب دخلوا الامتحان ده.</div>}
                </div>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
