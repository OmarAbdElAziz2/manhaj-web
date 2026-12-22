"use client";

import { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { num } from "@/lib/format";
import { Avatar, Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select, Stat } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type Any = any;

export default function ParentsPage() {
  const { ready, authed } = useRequireAuth(["teacher"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const DAYS = locale === "ar"
    ? ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"]
    : ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const [data, setData] = useState<Any>(null);
  const [students, setStudents] = useState<Any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Any>(null);
  const [q, setQ] = useState("");
  const [typing, setTyping] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [linkFor, setLinkFor] = useState("");
  const [linkStudent, setLinkStudent] = useState("");
  const [rep, setRep] = useState<Any>(null);
  const [repBusy, setRepBusy] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api<Any>(`/parent-records${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      setData(res);
      if (!students.length) {
        const st = await api<Any>("/students?per=100");
        setStudents(st.students || []);
      }
    } catch (e) { setError(e); } finally { setLoading(false); }
  }, [q, students.length]);

  useEffect(() => { if (ready && authed) load(); }, [ready, authed, load]);
  useEffect(() => {
    if (!ready || !authed) return;
    api<Any>("/parents/report-settings").then((r) => setRep(r.settings)).catch(() => {});
  }, [ready, authed]);

  const saveReport = async (patch: Any) => {
    setRepBusy("save"); setMsg("");
    try {
      const r = await api<Any>("/parents/report-settings", { method: "PATCH", body: patch });
      setRep(r.settings);
      setMsg(L("إعدادات التقرير اتحفظت.", "Report settings saved."));
    } catch (e) { setError(e); } finally { setRepBusy(""); }
  };

  useEffect(() => {
    const t = setTimeout(() => setQ(typing), 400);
    return () => clearTimeout(t);
  }, [typing]);

  const attach = async (parentId: string) => {
    if (!linkStudent) return;
    setBusy(parentId); setMsg("");
    try {
      const res = await api<Any>(`/parent-records/${parentId}`, { method: "POST", body: { studentId: linkStudent } });
      setMsg(L(`الطالب اتربط بولي الأمر — كود الدخول ${res.code}`, `Student linked to the parent — access code ${res.code}`));
      setLinkFor(""); setLinkStudent(""); await load();
    } catch (e) { setError(e); } finally { setBusy(""); }
  };

  const toggleDigest = async (p: Any) => {
    setBusy(p.id);
    try { await api(`/parent-records/${p.id}`, { method: "PATCH", body: { digestEnabled: !p.digestEnabled } }); await load(); }
    catch (e) { setError(e); } finally { setBusy(""); }
  };

  if (!ready || !authed) return <Loading />;
  const parents: Any[] = data?.parents || [];
  const counts = data?.counts || { all: 0, linked: 0 };

  return (
    <div className="stack">
      <PageHeader
        title={L("أولياء الأمور", "Parents")}
        subtitle={loading ? "…" : L(`${num(counts.all)} ولي أمر · ${num(counts.linked)} مربوط بطالب`, `${num(counts.all)} parents · ${num(counts.linked)} linked to a student`)}
        actions={<Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>}
      />

      <div className="stat-grid">
        <Stat label={L("أولياء أمور", "Parents")} value={num(counts.all)} hint={L("سجلات على السيرفر", "Records on the server")} accent />
        <Stat label={L("مربوطين بطلاب", "Linked to students")} value={num(counts.linked)} hint={L("بيشوفوا ابنهم بس", "See only their own child")} />
        <Stat label={L("من غير ربط", "Not linked")} value={num(counts.all - counts.linked)} hint={L("لسه محتاجين طالب", "Still need a student")} />
      </div>

      {msg && <Notice>{msg}</Notice>}
      {error && <ErrorBox message={errorMessage(error)} onRetry={load} />}

      <Card>
        <div className="row-between" style={{ marginBottom: ".7rem" }}>
          <Input value={typing} onChange={(e) => setTyping(e.target.value)} placeholder={L("دور بالاسم أو الموبايل أو الإيميل…", "Search by name, mobile or email…")} style={{ maxWidth: 320 }} />
          <span className="small muted">{L(`${parents.length} نتيجة`, `${parents.length} results`)}</span>
        </div>

        {loading ? <Loading text={L("بجيب أولياء الأمور…", "Loading parents…")} /> : parents.length === 0 ? (
          <EmptyState title={L("مفيش أولياء أمور لسه", "No parents yet")}>
            {L("اربط ولي أمر من ملف الطالب (تبويب «ولي الأمر») وهيظهر هنا.", "Link a parent from the student's file (the «Parent» tab) and they show up here.")}
          </EmptyState>
        ) : (
          <div className="stack" style={{ gap: ".6rem" }}>
            {parents.map((p) => (
              <div key={p.id} style={{ border: "1px solid var(--line,#e8e4da)", borderRadius: 12, padding: ".6rem .7rem" }}>
                <div className="row-between" style={{ flexWrap: "wrap", gap: ".5rem" }}>
                  <div className="row" style={{ gap: ".5rem" }}>
                    <Avatar name={p.name} />
                    <div>
                      <div className="bold small">{p.name}</div>
                      <div className="tiny muted" dir="ltr">{p.phone || p.email || "—"}</div>
                    </div>
                  </div>
                  <div className="row" style={{ gap: ".4rem" }}>
                    <Badge tone={p.digestEnabled ? "ok" : "default"}>{p.digestEnabled ? L("بياخد تقرير أسبوعي", "Gets a weekly report") : L("التقرير مقفول", "Report off")}</Badge>
                    <Button variant="ghost" onClick={() => toggleDigest(p)} disabled={busy === p.id}>{L("تبديل التقرير", "Toggle report")}</Button>
                  </div>
                </div>

                <div className="row" style={{ gap: ".35rem", flexWrap: "wrap", marginTop: ".45rem" }}>
                  {p.children.length === 0 ? (
                    <span className="tiny muted">{L("مش مربوط بأي طالب.", "Not linked to any student.")}</span>
                  ) : p.children.map((c: Any) => (
                    <span key={c.id} className="badge" style={{ padding: ".2rem .5rem" }}>
                      {c.name} · {c.grade || "—"} · {L("كود", "code")} <strong dir="ltr">{c.code}</strong>
                    </span>
                  ))}
                </div>

                {linkFor === p.id ? (
                  <div className="row" style={{ gap: ".4rem", marginTop: ".5rem" }}>
                    <Select value={linkStudent} onChange={(e) => setLinkStudent(e.target.value)}>
                      <option value="">{L("اختار طالب", "Pick a student")}</option>
                      {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </Select>
                    <Button onClick={() => attach(p.id)} disabled={!linkStudent || busy === p.id}>{L("ربط", "Link")}</Button>
                    <Button variant="ghost" onClick={() => setLinkFor("")}>{L("إلغاء", "Cancel")}</Button>
                  </div>
                ) : (
                  <div className="row" style={{ gap: ".4rem", marginTop: ".5rem" }}>
                    <Button variant="ghost" onClick={() => setLinkFor(p.id)}>{L("اربط طالب تاني", "Link another student")}</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {rep && (
        <Card>
          <h2 className="card-title">{L("تقرير ولي الأمر الأسبوعي", "The parent's weekly report")}</h2>
          <p className="small muted" style={{ marginTop: ".3rem" }}>{L("بيوصل لولي الأمر تقرير فيه نشاط ابنه، مقارنة بأدائه هو، توصيات عملية، وخطة الأسبوع الجاي.", "The parent gets a report with their child's activity, compared with their own past performance, practical recommendations, and next week's plan.")}</p>
          <div className="grid-3" style={{ marginTop: ".7rem" }}>
            <Field label={L("التقرير", "Report")}>
              <Select value={rep.enabled ? "1" : "0"} onChange={(e) => saveReport({ enabled: e.target.value === "1" })}>
                <option value="1">{L("مفعّل", "On")}</option>
                <option value="0">{L("مقفول", "Off")}</option>
              </Select>
            </Field>
            <Field label={L("يوم الإصدار", "Send day")}>
              <Select value={String(rep.weekday)} onChange={(e) => saveReport({ weekday: Number(e.target.value) })}>
                {DAYS.map((d, i) => (
                  <option key={d} value={i}>{d}</option>
                ))}
              </Select>
            </Field>
            <Field label={L("ميعاد الإصدار", "Send time")}>
              <Input type="time" defaultValue={rep.time} onBlur={(e) => e.target.value !== rep.time && saveReport({ time: e.target.value })} />
            </Field>
            <Field label={L("طريقة الإرسال", "Delivery")}>
              <Select value={rep.channel} onChange={(e) => saveReport({ channel: e.target.value })}>
                <option value="inapp">{L("داخل المنصة", "In the platform")}</option>
                <option value="email">{L("إيميل", "Email")}</option>
                <option value="whatsapp">{L("واتساب", "WhatsApp")}</option>
              </Select>
            </Field>
          </div>

          <h3 className="small" style={{ marginTop: ".9rem" }}>{L("الأقسام اللي ولي الأمر يشوفها", "Sections the parent sees")}</h3>
          <div className="grid-3" style={{ marginTop: ".4rem" }}>
            {[
              { k: "lessons", label: L("الدروس والالتزام", "Lessons and consistency") },
              { k: "homework", label: L("الواجبات", "Assignments") },
              { k: "exams", label: L("الامتحانات والدرجات", "Exams and marks") },
              { k: "mastery", label: L("الإتقان والموضوعات", "Mastery and topics") },
              { k: "activity", label: L("مستوى النشاط", "Activity level") },
              { k: "recommendations", label: L("توصيات لولي الأمر", "Recommendations for the parent") },
              { k: "nextWeek", label: L("خطة الأسبوع الجاي", "Next week's plan") },
              { k: "teacherNotes", label: L("ملاحظات المدرس", "Teacher notes") },
            ].map((sec) => (
              <label key={sec.k} className="small row" style={{ gap: ".35rem" }}>
                <input
                  type="checkbox"
                  checked={rep.sections?.[sec.k] !== false}
                  onChange={(e) => saveReport({ sections: { [sec.k]: e.target.checked } })}
                />
                {sec.label}
              </label>
            ))}
          </div>
          <Field label={L("ملاحظة بتظهر في التقرير (اختياري)", "A note shown in the report (optional)")}>
            <Input defaultValue={rep.note || ""} onBlur={(e) => e.target.value !== (rep.note || "") && saveReport({ note: e.target.value })} placeholder={L("مثال: التقرير بيوصل كل جمعة ٦ المغرب.", "e.g. The report arrives every Friday at 6pm.")} />
          </Field>
          {repBusy === "save" && <div className="tiny muted">{L("بيحفظ…", "Saving…")}</div>}
        </Card>
      )}
    </div>
  );
}
