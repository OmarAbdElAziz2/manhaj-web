"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { arDate, num } from "@/lib/format";
import { Avatar, Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select, Stat } from "@/components/ui";

type Any = any;

export default function StudentsPage() {
  const { ready, authed } = useRequireAuth(["teacher"]);
  const [data, setData] = useState<Any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Any>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [cohort, setCohort] = useState("");
  const [course, setCourse] = useState("");
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [newCohort, setNewCohort] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", email: "", grade: "", guardianName: "", guardianPhone: "" });
  const [bulkValue, setBulkValue] = useState("");
  const [bulkAction, setBulkAction] = useState("cohort_add");

  const reqRef = useRef(0);
  const load = useCallback(async () => {
    const mine = ++reqRef.current;
    setLoading(true); setError(null);
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set("q", q.trim());
      if (status) qs.set("status", status);
      if (cohort) qs.set("cohort", cohort);
      if (course) qs.set("course", course);
      if (sort) qs.set("sort", sort);
      qs.set("page", String(page));
      const res = await api<Any>(`/students?${qs.toString()}`, { noCache: true });
      if (mine !== reqRef.current) return;
      setData(res);
    } catch (e) { if (mine === reqRef.current) setError(e); }
    finally { if (mine === reqRef.current) setLoading(false); }
  }, [q, status, cohort, course, sort, page]);

  useEffect(() => { if (ready && authed) load(); }, [ready, authed, load]);

  // بحث مريّح: بنستنى المستخدم يخلص كتابة
  const [typing, setTyping] = useState("");
  useEffect(() => {
    const t = setTimeout(() => { setQ(typing); setPage(1); }, 250);
    return () => clearTimeout(t);
  }, [typing]);

  const rows: Any[] = data?.students || [];
  const counts = data?.counts || { all: 0, active: 0, paused: 0, left: 0, withDues: 0 };
  const cohorts: Any[] = data?.cohorts || [];
  const courses: Any[] = data?.courses || [];

  const allPicked = rows.length > 0 && rows.every((r) => picked.includes(r.id));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const createCohort = async () => {
    if (!newCohort.trim()) return;
    setBusy("cohort"); setMsg("");
    try {
      await api("/cohorts", { method: "POST", body: { name: newCohort.trim() } });
      setNewCohort(""); setMsg("المجموعة اتعملت."); await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  const runBulk = async () => {
    if (!picked.length) return;
    setBusy("bulk"); setMsg("");
    try {
      const res = await api<Any>("/students/bulk", { method: "POST", body: { ids: picked, action: bulkAction, value: bulkValue } });
      setMsg(`اتنفّذ على ${num(res.affected || picked.length)} طالب.`);
      setPicked([]); setBulkValue(""); await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  const addStudent = async () => {
    setBusy("add"); setMsg(""); setError(null);
    try {
      await api("/students", { method: "POST", body: form });
      setForm({ name: "", phone: "", email: "", grade: "", guardianName: "", guardianPhone: "" });
      setShowAdd(false); setMsg("الطالب اتضاف. تقدر تديله كود دخول من «أكواد الدخول» عشان يدخل.");
      await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  const statusTone = (s: string) => (s === "active" ? "ok" : s === "paused" ? "warn" : "default");
  const statusLabel = (s: string) => (s === "active" ? "نشط" : s === "paused" ? "موقوف" : "سايب");

  const cohortName = useMemo(() => {
    const m = new Map(cohorts.map((c) => [c.id, c.name]));
    return (id: string) => m.get(id) || "";
  }, [cohorts]);

  if (!ready || !authed) return <Loading />;

  return (
    <div className="stack">
      <PageHeader
        title="إدارة الطلاب"
        subtitle={loading ? "…" : `${num(counts.all)} طالب في الأكاديمية · ${num(counts.withDues)} عليهم مستحقات`}
        actions={
          <div className="row" style={{ gap: ".4rem" }}>
            <Button variant="ghost" onClick={load}>تحديث</Button>
            <Button onClick={() => setShowAdd((v) => !v)}>{showAdd ? "إغلاق" : "طالب جديد"}</Button>
          </div>
        }
      />

      <div className="stat-grid">
        <Stat label="كل الطلاب" value={loading && !data ? "…" : num(counts.all)} hint="سجلات محفوظة على السيرفر" accent />
        <Stat label="نشط" value={loading && !data ? "…" : num(counts.active)} hint="بيدخلوا ويتعلموا" />
        <Stat label="عليهم مستحقات" value={loading && !data ? "…" : num(counts.withDues)} hint="فواتير لسه متأكدتش" />
        <Stat label="مجموعات" value={loading && !data ? "…" : num(cohorts.length)} hint="تقسيم للطلاب" />
      </div>

      {msg && <Notice>{msg}</Notice>}
      {error && <ErrorBox message={errorMessage(error)} onRetry={load} />}

      {showAdd && (
        <Card>
          <h3 style={{ marginTop: 0 }}>طالب جديد</h3>
          <div className="grid-2">
            <Field label="الاسم"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="اسم الطالب" /></Field>
            <Field label="الموبايل"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="01xxxxxxxxx" /></Field>
            <Field label="الإيميل (للدخول)"><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="student@mail.com" /></Field>
            <Field label="الصف"><Input value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} placeholder="ثانوي ٣" /></Field>
            <Field label="اسم ولي الأمر"><Input value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} /></Field>
            <Field label="موبايل ولي الأمر"><Input value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} /></Field>
          </div>
          <div className="row" style={{ gap: ".5rem", marginTop: ".6rem" }}>
            <Button onClick={addStudent} disabled={busy === "add" || !form.name.trim()}>{busy === "add" ? "بيضيف…" : "إضافة الطالب"}</Button>
            <span className="tiny muted">لو سيبت الإيميل فاضي، الطالب بيتسجل في الأكاديمية من غير حساب دخول لحد ما تديله كود دخول.</span>
          </div>
        </Card>
      )}

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card>
          <div className="row-between" style={{ marginBottom: ".7rem" }}>
            <h3 style={{ margin: 0 }}>الطلاب</h3>
            <span className="small muted">{num(data?.total || 0)} نتيجة</span>
          </div>

          <div className="row" style={{ gap: ".4rem", flexWrap: "wrap", marginBottom: ".6rem" }}>
            <Input value={typing} onChange={(e) => setTyping(e.target.value)} placeholder="دور بالاسم أو الموبايل أو الإيميل…" style={{ maxWidth: 260 }} />
            <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="">كل الحالات</option>
              <option value="active">نشط</option>
              <option value="paused">موقوف</option>
              <option value="left">سايب</option>
            </Select>
            <Select value={cohort} onChange={(e) => { setCohort(e.target.value); setPage(1); }}>
              <option value="">كل المجموعات</option>
              {cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Select value={course} onChange={(e) => { setCourse(e.target.value); setPage(1); }}>
              <option value="">كل الكورسات</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </Select>
            <Select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="recent">الأحدث</option>
              <option value="name">بالاسم</option>
              <option value="dues">أكتر مستحقات</option>
            </Select>
          </div>

          {picked.length > 0 && (
            <div className="card" style={{ padding: ".6rem", background: "var(--brand-50, #f1f7f5)", marginBottom: ".6rem" }}>
              <div className="row" style={{ gap: ".4rem", flexWrap: "wrap", alignItems: "center" }}>
                <strong className="small">مختار {num(picked.length)}</strong>
                <Select value={bulkAction} onChange={(e) => setBulkAction(e.target.value)}>
                  <option value="cohort_add">ضيف لمجموعة</option>
                  <option value="cohort_remove">شيل من مجموعة</option>
                  <option value="message">ابعت رسالة/ملاحظة</option>
                  <option value="active">خلّيه نشط</option>
                  <option value="paused">وقفه</option>
                  <option value="left">سيبه (أرشفة)</option>
                </Select>
                {(bulkAction === "cohort_add" || bulkAction === "cohort_remove") && (
                  <Select value={bulkValue} onChange={(e) => setBulkValue(e.target.value)}>
                    <option value="">اختار مجموعة</option>
                    {cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                )}
                {bulkAction === "message" && (
                  <Input value={bulkValue} onChange={(e) => setBulkValue(e.target.value)} placeholder="نص الرسالة" style={{ maxWidth: 240 }} />
                )}
                <Button onClick={runBulk} disabled={busy === "bulk"}>{busy === "bulk" ? "بينفّذ…" : "نفّذ"}</Button>
                <Button variant="ghost" onClick={() => setPicked([])}>إلغاء</Button>
              </div>
            </div>
          )}

          {loading ? (
            <Loading text="بجيب الطلاب…" />
          ) : rows.length === 0 ? (
            <EmptyState title={counts.all === 0 ? "مفيش طلاب لسه" : "مفيش نتائج مطابقة"}>
              {counts.all === 0 ? "أول ما الطلاب يسجلوا في الأكاديمية هيظهروا هنا، أو ضيفهم بنفسك." : "جرّب فلتر تاني أو كلمة بحث تانية."}
            </EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ width: 28 }}>
                      <input type="checkbox" checked={allPicked} onChange={(e) => setPicked(e.target.checked ? rows.map((r) => r.id) : [])} />
                    </th>
                    <th>الطالب</th>
                    <th>الحالة</th>
                    <th>كورسات</th>
                    <th>مدفوع</th>
                    <th>مستحق</th>
                    <th>ولي الأمر</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((s) => (
                    <tr key={s.id}>
                      <td><input type="checkbox" checked={picked.includes(s.id)} onChange={() => toggle(s.id)} /></td>
                      <td>
                        <div className="row" style={{ gap: ".5rem" }}>
                          <Avatar name={s.name} />
                          <div>
                            <div className="bold small">{s.name || "—"}</div>
                            <div className="tiny muted" dir="ltr">{s.phone || s.email || "—"}</div>
                            {s.cohortIds?.length > 0 && (
                              <div className="tiny muted">{s.cohortIds.map((c: string) => cohortName(c)).filter(Boolean).join(" · ")}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td><Badge tone={statusTone(s.status) as Any}>{statusLabel(s.status)}</Badge></td>
                      <td className="tabular">{s.courses}</td>
                      <td className="tabular">{num(s.paidTotal)}</td>
                      <td className="tabular">{s.dueTotal ? <Badge tone="warn">{num(s.dueTotal)}</Badge> : "—"}</td>
                      <td className="tiny">{s.parent ? s.parent.name : <span className="muted">مش مربوط</span>}</td>
                      <td>
                        <Link href={`/dashboard/students/detail/?id=${s.id}`} className="btn btn-soft btn-sm">الملف</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {(data?.pages || 1) > 1 && (
            <div className="row" style={{ gap: ".4rem", justifyContent: "center", marginTop: ".7rem" }}>
              <Button variant="ghost" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>السابق</Button>
              <span className="small muted">صفحة {num(page)} من {num(data?.pages || 1)}</span>
              <Button variant="ghost" onClick={() => setPage((p) => Math.min(data?.pages || 1, p + 1))} disabled={page >= (data?.pages || 1)}>التالي</Button>
            </div>
          )}
        </Card>

        <Card>
          <h3 style={{ marginTop: 0 }}>المجموعات</h3>
          <p className="small muted" style={{ marginTop: 0 }}>قسّم طلابك لمجموعات (سنتر، مستوى، موعد…) واستخدمها في الفلاتر والإجراءات الجماعية.</p>
          <div className="row" style={{ gap: ".4rem", marginBottom: ".7rem" }}>
            <Input value={newCohort} onChange={(e) => setNewCohort(e.target.value)} placeholder="اسم المجموعة" />
            <Button onClick={createCohort} disabled={busy === "cohort" || !newCohort.trim()}>إضافة</Button>
          </div>
          {cohorts.length === 0 ? (
            <EmptyState title="مفيش مجموعات بعد">اعمل أول مجموعة وضيف فيها طلاب.</EmptyState>
          ) : (
            <div className="stack" style={{ gap: ".4rem" }}>
              {cohorts.map((c) => (
                <div key={c.id} className="row-between" style={{ padding: ".45rem .6rem", border: "1px solid var(--line, #e6e2d8)", borderRadius: 10 }}>
                  <div>
                    <div className="small bold">{c.name}</div>
                    <div className="tiny muted">{num(c.count)} طالب</div>
                  </div>
                  <div className="row" style={{ gap: ".3rem" }}>
                    <Button variant="ghost" onClick={() => { setCohort(c.id); setPage(1); }}>اعرض</Button>
                    <Button variant="ghost" onClick={async () => {
                      if (!window.confirm(`تحذف مجموعة ${c.name}؟`)) return;
                      try { await api(`/cohorts/${c.id}`, { method: "DELETE" }); await load(); } catch (e) { setError(e); }
                    }}>حذف</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="tiny muted" style={{ marginTop: ".7rem" }}>
            آخر تسجيل: {rows[0]?.joinedAt ? arDate(rows[0].joinedAt) : "—"}
          </div>
        </Card>
      </div>
    </div>
  );
}
