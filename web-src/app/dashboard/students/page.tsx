"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { arDate, num } from "@/lib/format";
import { Avatar, Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select, Stat } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type Any = any;

export default function StudentsPage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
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
      setMsg(locale === "ar" ? `اتنفّذ على ${num(res.affected || picked.length)} طالب.` : `Applied to ${num(res.affected || picked.length)} students.`);
      setPicked([]); setBulkValue(""); await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  const addStudent = async () => {
    setBusy("add"); setMsg(""); setError(null);
    try {
      await api("/students", { method: "POST", body: form });
      setForm({ name: "", phone: "", email: "", grade: "", guardianName: "", guardianPhone: "" });
      setShowAdd(false); setMsg(L("الطالب اتضاف. تقدر تديله كود دخول من «أكواد الدخول» عشان يدخل.", "The student is added. You can give them an entry code from Entry codes so they can sign in."));
      await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  const statusTone = (s: string) => (s === "active" ? "ok" : s === "paused" ? "warn" : "default");
  const statusLabel = (s: string) =>
    s === "active" ? L("نشط", "Active") : s === "paused" ? L("موقوف", "Paused") : L("سايب", "Left");

  const cohortName = useMemo(() => {
    const m = new Map(cohorts.map((c) => [c.id, c.name]));
    return (id: string) => m.get(id) || "";
  }, [cohorts]);

  if (!ready || !authed) return <Loading />;

  return (
    <div className="stack">
      <PageHeader
        title={L("إدارة الطلاب", "Students")}
        subtitle={loading ? "…" : L(`${num(counts.all)} طالب في الأكاديمية · ${num(counts.withDues)} عليهم مستحقات`, `${num(counts.all)} students in the academy · ${num(counts.withDues)} with dues`)}
        actions={
          <div className="row" style={{ gap: ".4rem" }}>
            <Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>
            <Button onClick={() => setShowAdd((v) => !v)}>{showAdd ? L("إغلاق", "Close") : L("طالب جديد", "New student")}</Button>
          </div>
        }
      />

      <div className="stat-grid">
        <Stat label={L("كل الطلاب", "All students")} value={loading && !data ? "…" : num(counts.all)} hint={L("سجلات محفوظة على السيرفر", "records saved on the server")} accent />
        <Stat label={L("نشط", "Active")} value={loading && !data ? "…" : num(counts.active)} hint={L("بيدخلوا ويتعلموا", "they sign in and learn")} />
        <Stat label={L("عليهم مستحقات", "With dues")} value={loading && !data ? "…" : num(counts.withDues)} hint={L("فواتير لسه متأكدتش", "invoices not confirmed yet")} />
        <Stat label={L("مجموعات", "Groups")} value={loading && !data ? "…" : num(cohorts.length)} hint={L("تقسيم للطلاب", "a way to split the students")} />
      </div>

      {msg && <Notice>{msg}</Notice>}
      {error && <ErrorBox message={errorMessage(error)} onRetry={load} />}

      {showAdd && (
        <Card>
          <h3 style={{ marginTop: 0 }}>{L("طالب جديد", "A new student")}</h3>
          <div className="grid-2">
            <Field label={L("الاسم", "Name")}><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={L("اسم الطالب", "The student name")} /></Field>
            <Field label={L("الموبايل", "Mobile")}><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="01xxxxxxxxx" /></Field>
            <Field label={L("الإيميل (للدخول)", "Email (for signing in)")}><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="student@mail.com" /></Field>
            <Field label={L("الصف", "Grade")}><Input value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} placeholder={L("ثانوي ٣", "Third secondary")} /></Field>
            <Field label={L("اسم ولي الأمر", "Guardian name")}><Input value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} /></Field>
            <Field label={L("موبايل ولي الأمر", "Guardian mobile")}><Input value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} /></Field>
          </div>
          <div className="row" style={{ gap: ".5rem", marginTop: ".6rem" }}>
            <Button onClick={addStudent} disabled={busy === "add" || !form.name.trim()}>{busy === "add" ? L("بيضيف…", "Adding…") : L("إضافة الطالب", "Add the student")}</Button>
            <span className="tiny muted">{L("لو سيبت الإيميل فاضي، الطالب بيتسجل في الأكاديمية من غير حساب دخول لحد ما تديله كود دخول.", "If you leave the email empty the student is added to the academy with no sign-in account until you give them an access code.")}</span>
          </div>
        </Card>
      )}

      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card>
          <div className="row-between" style={{ marginBottom: ".7rem" }}>
            <h3 style={{ margin: 0 }}>{L("الطلاب", "Students")}</h3>
            <span className="small muted">{num(data?.total || 0)} {L("نتيجة", "results")}</span>
          </div>

          <div className="row" style={{ gap: ".4rem", flexWrap: "wrap", marginBottom: ".6rem" }}>
            <Input value={typing} onChange={(e) => setTyping(e.target.value)} placeholder={L("دور بالاسم أو الموبايل أو الإيميل…", "Search by name, mobile or email…")} style={{ maxWidth: 260 }} />
            <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="">{L("كل الحالات", "Every status")}</option>
              <option value="active">{L("نشط", "Active")}</option>
              <option value="paused">{L("موقوف", "Paused")}</option>
              <option value="left">{L("سايب", "Left")}</option>
            </Select>
            <Select value={cohort} onChange={(e) => { setCohort(e.target.value); setPage(1); }}>
              <option value="">{L("كل المجموعات", "Every group")}</option>
              {cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Select value={course} onChange={(e) => { setCourse(e.target.value); setPage(1); }}>
              <option value="">{L("كل الكورسات", "Every course")}</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </Select>
            <Select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="recent">{L("الأحدث", "Newest")}</option>
              <option value="name">{L("بالاسم", "By name")}</option>
              <option value="dues">{L("أكتر مستحقات", "Most dues")}</option>
            </Select>
          </div>

          {picked.length > 0 && (
            <div className="card" style={{ padding: ".6rem", background: "var(--brand-50, #f1f7f5)", marginBottom: ".6rem" }}>
              <div className="row" style={{ gap: ".4rem", flexWrap: "wrap", alignItems: "center" }}>
                <strong className="small">{L("مختار", "Selected")} {num(picked.length)}</strong>
                <Select value={bulkAction} onChange={(e) => setBulkAction(e.target.value)}>
                  <option value="cohort_add">{L("ضيف لمجموعة", "Add to a group")}</option>
                  <option value="cohort_remove">{L("شيل من مجموعة", "Remove from a group")}</option>
                  <option value="message">{L("ابعت رسالة/ملاحظة", "Send a message or a note")}</option>
                  <option value="active">{L("خلّيه نشط", "Make active")}</option>
                  <option value="paused">{L("وقفه", "Pause")}</option>
                  <option value="left">{L("سيبه (أرشفة)", "Mark as left (archive)")}</option>
                </Select>
                {(bulkAction === "cohort_add" || bulkAction === "cohort_remove") && (
                  <Select value={bulkValue} onChange={(e) => setBulkValue(e.target.value)}>
                    <option value="">{L("اختار مجموعة", "Pick a group")}</option>
                    {cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                )}
                {bulkAction === "message" && (
                  <Input value={bulkValue} onChange={(e) => setBulkValue(e.target.value)} placeholder={L("نص الرسالة", "message text")} style={{ maxWidth: 240 }} />
                )}
                <Button onClick={runBulk} disabled={busy === "bulk"}>{busy === "bulk" ? L("بينفّذ…", "Running…") : L("نفّذ", "Run")}</Button>
                <Button variant="ghost" onClick={() => setPicked([])}>{L("إلغاء", "Cancel")}</Button>
              </div>
            </div>
          )}

          {loading ? (
            <Loading text={L("بجيب الطلاب…", "Loading the students…")} />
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
                    <th>{L("الطالب", "Student")}</th>
                    <th>{L("الحالة", "Status")}</th>
                    <th>{L("كورسات", "Courses")}</th>
                    <th>{L("مدفوع", "Paid")}</th>
                    <th>{L("مستحق", "Due")}</th>
                    <th>{L("ولي الأمر", "Guardian")}</th>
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
                      <td className="tiny">{s.parent ? s.parent.name : <span className="muted">{L("مش مربوط", "not linked")}</span>}</td>
                      <td>
                        <Link href={`/dashboard/students/detail/?id=${s.id}`} className="btn btn-soft btn-sm">{L("الملف", "Profile")}</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {(data?.pages || 1) > 1 && (
            <div className="row" style={{ gap: ".4rem", justifyContent: "center", marginTop: ".7rem" }}>
              <Button variant="ghost" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>{L("السابق", "Previous")}</Button>
              <span className="small muted">{L("صفحة", "Page")} {num(page)} {L("من", "of")} {num(data?.pages || 1)}</span>
              <Button variant="ghost" onClick={() => setPage((p) => Math.min(data?.pages || 1, p + 1))} disabled={page >= (data?.pages || 1)}>{L("التالي", "Next")}</Button>
            </div>
          )}
        </Card>

        <Card>
          <h3 style={{ marginTop: 0 }}>{L("المجموعات", "Groups")}</h3>
          <p className="small muted" style={{ marginTop: 0 }}>{L("قسّم طلابك لمجموعات (سنتر، مستوى، موعد…) واستخدمها في الفلاتر والإجراءات الجماعية.", "Split your students into groups (centre, level, time…) and use them in the filters and the bulk actions.")}</p>
          <div className="row" style={{ gap: ".4rem", marginBottom: ".7rem" }}>
            <Input value={newCohort} onChange={(e) => setNewCohort(e.target.value)} placeholder={L("اسم المجموعة", "Group name")} />
            <Button onClick={createCohort} disabled={busy === "cohort" || !newCohort.trim()}>{L("إضافة", "Add")}</Button>
          </div>
          {cohorts.length === 0 ? (
            <EmptyState title={L("مفيش مجموعات بعد", "No groups yet")}>{L("اعمل أول مجموعة وضيف فيها طلاب.", "Create the first group and add students to it.")}</EmptyState>
          ) : (
            <div className="stack" style={{ gap: ".4rem" }}>
              {cohorts.map((c) => (
                <div key={c.id} className="row-between" style={{ padding: ".45rem .6rem", border: "1px solid var(--line, #e6e2d8)", borderRadius: 10 }}>
                  <div>
                    <div className="small bold">{c.name}</div>
                    <div className="tiny muted">{num(c.count)} {L("طالب", "students")}</div>
                  </div>
                  <div className="row" style={{ gap: ".3rem" }}>
                    <Button variant="ghost" onClick={() => { setCohort(c.id); setPage(1); }}>{L("اعرض", "Show")}</Button>
                    <Button variant="ghost" onClick={async () => {
                      if (!window.confirm(L(`تحذف مجموعة ${c.name}؟`, `Delete the group ${c.name}?`))) return;
                      try { await api(`/cohorts/${c.id}`, { method: "DELETE" }); await load(); } catch (e) { setError(e); }
                    }}>{L("حذف", "Delete")}</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="tiny muted" style={{ marginTop: ".7rem" }}>
            {L("آخر تسجيل:", "Last signup:")} {rows[0]?.joinedAt ? arDate(rows[0].joinedAt) : "—"}
          </div>
        </Card>
      </div>
    </div>
  );
}
