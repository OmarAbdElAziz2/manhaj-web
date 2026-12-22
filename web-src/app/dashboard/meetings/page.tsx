"use client";

import React, { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, PageHeader, Select, Textarea } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";
import { arDateTime, num } from "@/lib/format";

type Any = any;

const localInput = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function MeetingsPage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const { auth, ready } = useRequireAuth(["teacher"]);
  const [meetings, setMeetings] = useState<Any[]>([]);
  const [students, setStudents] = useState<Any[]>([]);
  const [courses, setCourses] = useState<Any[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({
    title: "",
    agenda: "",
    courseId: "",
    audience: "course",
    startsAt: localInput(new Date(Date.now() + 3600_000)),
    durationMin: "45",
  });
  const [picked, setPicked] = useState<string[]>([]);

  const load = useCallback(async () => {
    try {
      const res = await api<Any>("/meetings");
      setMeetings(res.meetings || []);
      setStudents(res.students || []);
      setCourses(res.courses || []);
      setForm((f) => ({ ...f, courseId: f.courseId || res.courses?.[0]?._id || "" }));
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (ready && auth) load(); }, [ready, auth, load]);

  const create = async () => {
    setErr("");
    setNotice("");
    try {
      await api("/meetings", {
        method: "POST",
        body: {
          title: form.title,
          agenda: form.agenda,
          courseId: form.audience === "course" ? form.courseId : null,
          audience: form.audience,
          studentIds: form.audience === "students" ? picked : [],
          startsAt: new Date(form.startsAt).toISOString(),
          durationMin: Number(form.durationMin) || 45,
        },
      });
      setForm({ ...form, title: "", agenda: "" });
      setPicked([]);
      setNotice("الحصة اتجدولت — الطلاب المستهدفين هيشوفوها في مساحتهم.");
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    }
  };

  const end = async (id: string) => {
    try {
      await api(`/meetings/${id}`, { method: "PATCH", body: { status: "ended" } });
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("تحذف الحصة؟")) return;
    try {
      await api(`/meetings/${id}`, { method: "DELETE" });
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    }
  };

  if (!ready || loading) return <Loading />;

  const audienceLabel = (m: Any) =>
    m.audience === "all" ? "كل طلاب الأكاديمية" : m.audience === "course" ? (m.courseTitle || "كورس") : `${num((m.studentIds || []).length)} طالب محدد`;

  return (
    <div className="stack">
      <PageHeader title={L("الحصص المباشرة", "Live classes")} subtitle={L("اعمل حصة من بانل المدرس، والطالب يدخل من المتصفح من غير أي حساب خارجي.", "Create a class from the teacher panel, and the student joins from the browser with no outside account.")} />
      {err && <ErrorBox message={err} onRetry={load} />}
      {notice && <div className="ok-box">{notice}</div>}

      <div className="split">
        <Card>
          <h2 className="card-title">{L("حصة جديدة", "A new class")}</h2>
          <Field label={L("عنوان الحصة", "Class title")}><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={L("مراجعة الباب الثاني", "Revision of the second chapter")} /></Field>
          <Field label={L("جدول الأعمال (اختياري)", "Agenda (optional)")}><Textarea rows={2} value={form.agenda} onChange={(e) => setForm({ ...form, agenda: e.target.value })} /></Field>
          <div className="form-grid">
            <Field label={L("الموعد", "When")}><Input type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></Field>
            <Field label={L("المدة (دقيقة)", "Duration (minutes)")}><Input inputMode="numeric" value={form.durationMin} onChange={(e) => setForm({ ...form, durationMin: e.target.value })} /></Field>
          </div>
          <Field label={L("مين يحضر؟", "Who attends?")}>
            <Select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
              <option value="course">{L("كل المشتركين في كورس", "Everyone in one course")}</option>
              <option value="students">{L("طلاب محددين", "Chosen students")}</option>
              <option value="all">{L("كل طلاب الأكاديمية", "Every student in the academy")}</option>
            </Select>
          </Field>
          {form.audience === "course" && (
            <Field label={L("الكورس", "Course")}>
              <Select value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
                {courses.map((c: Any) => <option key={c._id} value={c._id}>{c.title}</option>)}
              </Select>
            </Field>
          )}
          {form.audience === "students" && (
            <Field label={L("اختار الطلاب", "Pick the students")} hint={`${picked.length} ${L("مختار", "selected")}`}>
              <div className="student-picker">
                {students.length === 0 && <span className="tiny muted">{L("مفيش طلاب مسجلين لسه.", "No students registered yet.")}</span>}
                {students.map((s: Any) => (
                  <label key={s._id} className="toggle">
                    <input
                      type="checkbox"
                      checked={picked.includes(s._id)}
                      onChange={(e) => setPicked(e.target.checked ? [...picked, s._id] : picked.filter((x) => x !== s._id))}
                    />
                    <span>{s.name}{s.grade ? ` — ${s.grade}` : ""}</span>
                  </label>
                ))}
              </div>
            </Field>
          )}
          <div className="form-actions">
            <Button onClick={create} disabled={!form.title.trim() || (form.audience === "course" && !form.courseId)}>{L("جدول الحصة", "Schedule the class")}</Button>
          </div>
          <p className="tiny muted">
            الغرفة بتتفتح داخل الموقع (Jitsi مدمج): كاميرا، مايك، مشاركة شاشة، وشات. لينك الغرفة عشوائي ومحدش يقدر يدخل غير المدعوين.
          </p>
        </Card>

        <div className="stack">
          {meetings.length === 0 ? (
            <Card><EmptyState title={L("مفيش حصص", "No classes")}>{L("اعمل أول حصة من الفورم.", "Create the first class in the form.")}</EmptyState></Card>
          ) : (
            meetings.map((m: Any) => {
              const live = m.status === "live" || (m.status !== "ended" && Math.abs(Date.now() - +new Date(m.startsAt)) < 30 * 60_000);
              return (
                <Card key={m._id} className="meet-card">
                  <div className="row-between">
                    <strong>{m.title}</strong>
                    {m.status === "ended" ? <Badge>{L("خلصت", "Ended")}</Badge> : live ? <span className="live"><span className="dot-live" />{L("شغالة الآن", "Live now")}</span> : <Badge tone="brand">{L("مجدولة", "Scheduled")}</Badge>}
                  </div>
                  <div className="when">{arDateTime(m.startsAt)} • {m.durationMin} دقيقة</div>
                  <div className="tiny muted">{audienceLabel(m)}</div>
                  <div className="row" style={{ gap: ".4rem", flexWrap: "wrap", marginTop: ".3rem" }}>
                    <a className="btn btn-primary btn-sm" href={`/meet/?id=${m._id}`} target="_blank" rel="noreferrer">{L("افتح الغرفة", "Open the room")}</a>
                    <Badge tone="ok">{num(m.attendanceCount || 0)} حضروا</Badge>
                    {m.status !== "ended" && <Button size="sm" variant="ghost" onClick={() => end(m._id)}>{L("إنهاء", "End")}</Button>}
                    <Button size="sm" variant="danger" onClick={() => remove(m._id)}>{L("حذف", "Delete")}</Button>
                  </div>
                  {(m.attendance || []).length > 0 && (
                    <div className="tiny muted" style={{ marginTop: ".3rem" }}>
                      حضروا: {(m.attendance || []).map((a: Any) => a.name).slice(0, 6).join("، ")}
                      {(m.attendance || []).length > 6 ? "…" : ""}
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
