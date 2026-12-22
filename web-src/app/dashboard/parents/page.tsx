"use client";

import { useCallback, useEffect, useState } from "react";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { num } from "@/lib/format";
import { Avatar, Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select, Stat } from "@/components/ui";

type Any = any;

export default function ParentsPage() {
  const { ready, authed } = useRequireAuth(["teacher"]);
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
      setMsg("إعدادات التقرير اتحفظت.");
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
      setMsg(`الطالب اتربط بولي الأمر — كود الدخول ${res.code}`);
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
        title="أولياء الأمور"
        subtitle={loading ? "…" : `${num(counts.all)} ولي أمر · ${num(counts.linked)} مربوط بطالب`}
        actions={<Button variant="ghost" onClick={load}>تحديث</Button>}
      />

      <div className="stat-grid">
        <Stat label="أولياء أمور" value={num(counts.all)} hint="سجلات على السيرفر" accent />
        <Stat label="مربوطين بطلاب" value={num(counts.linked)} hint="بيشوفوا ابنهم بس" />
        <Stat label="من غير ربط" value={num(counts.all - counts.linked)} hint="لسه محتاجين طالب" />
      </div>

      {msg && <Notice>{msg}</Notice>}
      {error && <ErrorBox message={errorMessage(error)} onRetry={load} />}

      <Card>
        <div className="row-between" style={{ marginBottom: ".7rem" }}>
          <Input value={typing} onChange={(e) => setTyping(e.target.value)} placeholder="دور بالاسم أو الموبايل أو الإيميل…" style={{ maxWidth: 320 }} />
          <span className="small muted">{parents.length} نتيجة</span>
        </div>

        {loading ? <Loading text="بجيب أولياء الأمور…" /> : parents.length === 0 ? (
          <EmptyState title="مفيش أولياء أمور لسه">
            اربط ولي أمر من ملف الطالب (تبويب «ولي الأمر») وهيظهر هنا.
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
                    <Badge tone={p.digestEnabled ? "ok" : "default"}>{p.digestEnabled ? "بياخد تقرير أسبوعي" : "التقرير مقفول"}</Badge>
                    <Button variant="ghost" onClick={() => toggleDigest(p)} disabled={busy === p.id}>تبديل التقرير</Button>
                  </div>
                </div>

                <div className="row" style={{ gap: ".35rem", flexWrap: "wrap", marginTop: ".45rem" }}>
                  {p.children.length === 0 ? (
                    <span className="tiny muted">مش مربوط بأي طالب.</span>
                  ) : p.children.map((c: Any) => (
                    <span key={c.id} className="badge" style={{ padding: ".2rem .5rem" }}>
                      {c.name} · {c.grade || "—"} · كود <strong dir="ltr">{c.code}</strong>
                    </span>
                  ))}
                </div>

                {linkFor === p.id ? (
                  <div className="row" style={{ gap: ".4rem", marginTop: ".5rem" }}>
                    <Select value={linkStudent} onChange={(e) => setLinkStudent(e.target.value)}>
                      <option value="">اختار طالب</option>
                      {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </Select>
                    <Button onClick={() => attach(p.id)} disabled={!linkStudent || busy === p.id}>ربط</Button>
                    <Button variant="ghost" onClick={() => setLinkFor("")}>إلغاء</Button>
                  </div>
                ) : (
                  <div className="row" style={{ gap: ".4rem", marginTop: ".5rem" }}>
                    <Button variant="ghost" onClick={() => setLinkFor(p.id)}>اربط طالب تاني</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {rep && (
        <Card>
          <h2 className="card-title">تقرير ولي الأمر الأسبوعي</h2>
          <p className="small muted" style={{ marginTop: ".3rem" }}>بيوصل لولي الأمر تقرير فيه نشاط ابنه، مقارنة بأدائه هو، توصيات عملية، وخطة الأسبوع الجاي.</p>
          <div className="grid-3" style={{ marginTop: ".7rem" }}>
            <Field label="التقرير">
              <Select value={rep.enabled ? "1" : "0"} onChange={(e) => saveReport({ enabled: e.target.value === "1" })}>
                <option value="1">مفعّل</option>
                <option value="0">مقفول</option>
              </Select>
            </Field>
            <Field label="يوم الإصدار">
              <Select value={String(rep.weekday)} onChange={(e) => saveReport({ weekday: Number(e.target.value) })}>
                {["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"].map((d, i) => (
                  <option key={d} value={i}>{d}</option>
                ))}
              </Select>
            </Field>
            <Field label="ميعاد الإصدار">
              <Input type="time" defaultValue={rep.time} onBlur={(e) => e.target.value !== rep.time && saveReport({ time: e.target.value })} />
            </Field>
            <Field label="طريقة الإرسال">
              <Select value={rep.channel} onChange={(e) => saveReport({ channel: e.target.value })}>
                <option value="inapp">داخل المنصة</option>
                <option value="email">إيميل</option>
                <option value="whatsapp">واتساب</option>
              </Select>
            </Field>
          </div>

          <h3 className="small" style={{ marginTop: ".9rem" }}>الأقسام اللي ولي الأمر يشوفها</h3>
          <div className="grid-3" style={{ marginTop: ".4rem" }}>
            {[
              { k: "lessons", label: "الدروس والالتزام" },
              { k: "homework", label: "الواجبات" },
              { k: "exams", label: "الامتحانات والدرجات" },
              { k: "mastery", label: "الإتقان والموضوعات" },
              { k: "activity", label: "مستوى النشاط" },
              { k: "recommendations", label: "توصيات لولي الأمر" },
              { k: "nextWeek", label: "خطة الأسبوع الجاي" },
              { k: "teacherNotes", label: "ملاحظات المدرس" },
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
          <Field label="ملاحظة بتظهر في التقرير (اختياري)">
            <Input defaultValue={rep.note || ""} onBlur={(e) => e.target.value !== (rep.note || "") && saveReport({ note: e.target.value })} placeholder="مثال: التقرير بيوصل كل جمعة ٦ المغرب." />
          </Field>
          {repBusy === "save" && <div className="tiny muted">بيحفظ…</div>}
        </Card>
      )}
    </div>
  );
}
