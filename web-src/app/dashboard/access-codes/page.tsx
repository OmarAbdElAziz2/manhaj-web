"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Guard } from "@/components/Guard";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, PageHeader, Notice, Select } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";
import { arDate, num } from "@/lib/format";

type Any = any;

export default function AccessCodesPage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const { auth, ready, authed, denied } = useRequireAuth(["teacher"]);
  const [codes, setCodes] = useState<Any[]>([]);
  const [courses, setCourses] = useState<Any[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({
    label: "", custom: "", scope: "all", courseIds: [] as string[],
    expiresAt: "", usageCap: "",
  });
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api<Any>("/access-codes");
      setCodes(res.codes || []);
      setCourses(res.courses || []);
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (ready && auth) load(); }, [ready, auth, load]);

  const create = async () => {
    setCreating(true);
    setErr("");
    setMsg("");
    try {
      const res = await api<Any>("/access-codes", {
        method: "POST",
        body: {
          label: form.label,
          code: form.custom,
          scope: form.scope,
          courseIds: form.scope === "courses" ? form.courseIds : [],
          expiresAt: form.expiresAt || null,
          usageCap: Number(form.usageCap) || 0,
        },
      });
      setMsg(`الكود اتكريت: ${res.code.code}`);
      setForm({ label: "", custom: "", scope: "all", courseIds: [], expiresAt: "", usageCap: "" });
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    } finally {
      setCreating(false);
    }
  };

  const patch = async (id: string, body: Any) => {
    try {
      await api(`/access-codes/${id}`, { method: "PATCH", body });
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm("تحذف الكود؟ اللي دخل بيه هيفضل داخل، بس الكود نفسه بيقف.")) return;
    try {
      await api(`/access-codes/${id}`, { method: "DELETE" });
      await load();
    } catch (e: any) {
      setErr(errorMessage(e));
    }
  };

  const link = (code: string) =>
    typeof window === "undefined" ? "" : `${window.location.origin}/manhaj-web/s/?t=${auth?.tenantSlug || ""}&code=${code}`;

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(link(code));
      setMsg(`اتنسخ لينك الكود ${code}`);
    } catch {
      setMsg(link(code));
    }
  };

  const active = useMemo(() => codes.filter((c) => c.active && !c.expired && !c.full), [codes]);

  if (!ready || !authed || denied) return <Guard ready={ready} authed={authed} denied={denied} roleLabel={L("المدرس", "Teacher")}>{null}</Guard>;
  if (loading) return <Loading text={L("بجيب أكواد الدخول…", "Loading the entry codes…")} />;

  return (
    <div className="stack">
      <PageHeader
        title={L("أكواد الدخول", "Access codes")}
        subtitle={L("كود بيخلّي الطالب يدخل المحتوى من غير ما يعمل حساب. انت اللي بتقرر يفتح إيه، ولك امتى، وكام مرة.", "A code that lets a student into the content without making an account. You decide what it opens, for whom, until when, and how many times.")}
        actions={<Button variant="ghost" size="sm" onClick={load}>{L("تحديث", "Refresh")}</Button>}
      />
      {err && <ErrorBox message={err} onRetry={load} />}
      {msg && <Notice>{msg}</Notice>}

      <div className="split">
        <Card>
          <h2 className="card-title">{L("كود جديد", "A new code")}</h2>
          <Field label={L("اسم الكود (لتنظيمك)", "Code name (for you)")} hint={L("مش بيظهر للطالب", "it does not show to the student")}>
            <Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder={L("كود فيزيا الترم الأول", "physics first term")} />
          </Field>
          <Field label={L("الكود", "The code")} hint={L("سيبه فاضي ونجيبه لك، أو اكتب اللي تحبه (حروف وأرقام إنجليزي)", "leave it empty and we generate one, or write your own (English letters and numbers)")}>
            <Input dir="ltr" value={form.custom} onChange={(e) => setForm({ ...form, custom: e.target.value.toUpperCase() })} placeholder={L("تلقائي", "automatic")} />
          </Field>
          <Field label={L("يفتح إيه؟", "What does it open?")}>
            <Select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}>
              <option value="all">{L("كل كورسات الأكاديمية", "Every course in the academy")}</option>
              <option value="courses">{L("كورسات محددة", "Chosen courses")}</option>
            </Select>
          </Field>
          {form.scope === "courses" && (
            <Field label={L("اختار الكورسات", "Pick the courses")} hint={`${form.courseIds.length} ${L("مختار", "selected")}`}>
              <div className="student-picker">
                {courses.length === 0 && <span className="tiny muted">{L("مفيش كورسات لسه.", "No courses yet.")}</span>}
                {courses.map((c) => (
                  <label key={c._id} className="toggle">
                    <input
                      type="checkbox"
                      checked={form.courseIds.includes(c._id)}
                      onChange={(e) => setForm({
                        ...form,
                        courseIds: e.target.checked ? [...form.courseIds, c._id] : form.courseIds.filter((x) => x !== c._id),
                      })}
                    />
                    <span>{c.title}</span>
                  </label>
                ))}
              </div>
            </Field>
          )}
          <div className="form-grid">
            <Field label={L("ينتهي في (اختياري)", "Ends on (optional)")}><Input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} /></Field>
            <Field label={L("أقصى عدد استخدامات", "Maximum uses")} hint={L("سيبه فاضي = بلا حد", "leave it empty = no limit")}><Input inputMode="numeric" value={form.usageCap} onChange={(e) => setForm({ ...form, usageCap: e.target.value })} placeholder={L("بلا حد", "no limit")} /></Field>
          </div>
          <Button onClick={create} disabled={creating || (form.scope === "courses" && form.courseIds.length === 0)}>
            {creating ? L("بيتعمل…", "Creating…") : L("اعمل الكود", "Create the code")}
          </Button>
          <p className="tiny muted">
            {L("الطالب بيكتب الكود في صفحة أكاديميتك ويدخل على طول — من غير تسجيل. لو رجع تاني بيكتبه تاني.", "The student types the code on your academy page and gets in straight away, with no sign-up. If they come back they type it again.")}
          </p>
        </Card>

        <div className="stack">
          <Card>
            <div className="row-between">
              <h2 className="card-title">{L("الأكواد الشغالة", "Working codes")}</h2>
              <Badge tone="ok">{num(active.length)}</Badge>
            </div>
            {active.length === 0 && <p className="muted small">{L("مفيش أكواد شغالة. اعمل واحد من الشمال.", "No working codes. Create one on the left.")}</p>}
            {active.map((c) => (
              <div className="code-row" key={c._id}>
                <div>
                  <div className="code-big" dir="ltr">{c.code}</div>
                  <div className="tiny muted">
                    {c.label || L("بدون اسم", "no name")} • {c.scope === "all" ? L("كل الكورسات", "all courses") : c.courseTitles.join("، ")}
                  </div>
                  <div className="tiny muted">
                    {L("استُخدم", "Used")} {num(c.usedCount)}{c.usageCap ? ` / ${num(c.usageCap)}` : ""}
                    {c.expiresAt ? ` • ${L("ينتهي", "expires")} ${arDate(c.expiresAt)}` : ""}
                  </div>
                </div>
                <div className="row" style={{ gap: ".3rem" }}>
                  <Button size="sm" variant="soft" onClick={() => copy(c.code)}>{L("لينك", "Link")}</Button>
                  <Button size="sm" variant="ghost" onClick={() => patch(c._id, { active: false })}>{L("إيقاف", "Pause")}</Button>
                  <Button size="sm" variant="danger" onClick={() => remove(c._id)}>{L("حذف", "Delete")}</Button>
                </div>
              </div>
            ))}
          </Card>

          {codes.length > active.length && (
            <Card>
              <h2 className="card-title">{L("موقوفة / منتهية", "Paused / ended")}</h2>
              {codes.filter((c) => !c.active || c.expired || c.full).map((c) => (
                <div className="code-row muted" key={c._id}>
                  <div>
                    <div className="code-big" dir="ltr">{c.code}</div>
                    <div className="tiny">
                      {c.expired ? L("منتهي", "Expired") : c.full ? L("وصل للحد", "At the limit") : L("موقوف", "Stopped")} • {L("استُخدم", "Used")} {num(c.usedCount)}
                    </div>
                  </div>
                  <div className="row" style={{ gap: ".3rem" }}>
                    {!c.expired && <Button size="sm" variant="ghost" onClick={() => patch(c._id, { active: !c.active })}>{c.active ? L("إيقاف", "Pause") : L("تفعيل", "Activate")}</Button>}
                    <Button size="sm" variant="danger" onClick={() => remove(c._id)}>{L("حذف", "Delete")}</Button>
                  </div>
                </div>
              ))}
            </Card>
          )}
        </div>
      </div>

      {codes.length === 0 && (
        <Card><EmptyState title={L("إزاي بيشتغل؟", "How does it work?")}>{L("اعمل كود → ابعت اللينك أو الكود لطلابك → يكتبوه في صفحة الأكاديمية ويدخلوا المحتوى على طول.", "Create a code → send the link or the code to your students → they enter it on the academy page and get straight into the content.")}</EmptyState></Card>
      )}
    </div>
  );
}
