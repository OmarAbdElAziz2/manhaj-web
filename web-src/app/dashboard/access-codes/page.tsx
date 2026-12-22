"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Guard } from "@/components/Guard";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, PageHeader, Notice, Select } from "@/components/ui";
import { arDate, num } from "@/lib/format";

type Any = any;

export default function AccessCodesPage() {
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

  if (!ready || !authed || denied) return <Guard ready={ready} authed={authed} denied={denied} roleLabel="المدرس">{null}</Guard>;
  if (loading) return <Loading text="بجيب أكواد الدخول…" />;

  return (
    <div className="stack">
      <PageHeader
        title="أكواد الدخول"
        subtitle="كود بيخلّي الطالب يدخل المحتوى من غير ما يعمل حساب. انت اللي بتقرر يفتح إيه، ولك امتى، وكام مرة."
        actions={<Button variant="ghost" size="sm" onClick={load}>تحديث</Button>}
      />
      {err && <ErrorBox message={err} onRetry={load} />}
      {msg && <Notice>{msg}</Notice>}

      <div className="split">
        <Card>
          <h2 className="card-title">كود جديد</h2>
          <Field label="اسم الكود (لتنظيمك)" hint="مش بيظهر للطالب">
            <Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="كود فيزيا الترم الأول" />
          </Field>
          <Field label="الكود" hint="سيبه فاضي ونجيبه لك، أو اكتب اللي تحبه (حروف وأرقام إنجليزي)">
            <Input dir="ltr" value={form.custom} onChange={(e) => setForm({ ...form, custom: e.target.value.toUpperCase() })} placeholder="تلقائي" />
          </Field>
          <Field label="يفتح إيه؟">
            <Select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}>
              <option value="all">كل كورسات الأكاديمية</option>
              <option value="courses">كورسات محددة</option>
            </Select>
          </Field>
          {form.scope === "courses" && (
            <Field label="اختار الكورسات" hint={`${form.courseIds.length} مختار`}>
              <div className="student-picker">
                {courses.length === 0 && <span className="tiny muted">مفيش كورسات لسه.</span>}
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
            <Field label="ينتهي في (اختياري)"><Input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} /></Field>
            <Field label="أقصى عدد استخدامات" hint="سيبه فاضي = بلا حد"><Input inputMode="numeric" value={form.usageCap} onChange={(e) => setForm({ ...form, usageCap: e.target.value })} placeholder="بلا حد" /></Field>
          </div>
          <Button onClick={create} disabled={creating || (form.scope === "courses" && form.courseIds.length === 0)}>
            {creating ? "بيتعمل…" : "اعمل الكود"}
          </Button>
          <p className="tiny muted">
            الطالب بيكتب الكود في صفحة أكاديميتك ويدخل على طول — من غير تسجيل. لو رجع تاني بيكتبه تاني.
          </p>
        </Card>

        <div className="stack">
          <Card>
            <div className="row-between">
              <h2 className="card-title">الأكواد الشغالة</h2>
              <Badge tone="ok">{num(active.length)}</Badge>
            </div>
            {active.length === 0 && <p className="muted small">مفيش أكواد شغالة. اعمل واحد من الشمال.</p>}
            {active.map((c) => (
              <div className="code-row" key={c._id}>
                <div>
                  <div className="code-big" dir="ltr">{c.code}</div>
                  <div className="tiny muted">
                    {c.label || "بدون اسم"} • {c.scope === "all" ? "كل الكورسات" : c.courseTitles.join("، ")}
                  </div>
                  <div className="tiny muted">
                    استُخدم {num(c.usedCount)}{c.usageCap ? ` / ${num(c.usageCap)}` : ""}
                    {c.expiresAt ? ` • ينتهي ${arDate(c.expiresAt)}` : ""}
                  </div>
                </div>
                <div className="row" style={{ gap: ".3rem" }}>
                  <Button size="sm" variant="soft" onClick={() => copy(c.code)}>لينك</Button>
                  <Button size="sm" variant="ghost" onClick={() => patch(c._id, { active: false })}>إيقاف</Button>
                  <Button size="sm" variant="danger" onClick={() => remove(c._id)}>حذف</Button>
                </div>
              </div>
            ))}
          </Card>

          {codes.length > active.length && (
            <Card>
              <h2 className="card-title">موقوفة / منتهية</h2>
              {codes.filter((c) => !c.active || c.expired || c.full).map((c) => (
                <div className="code-row muted" key={c._id}>
                  <div>
                    <div className="code-big" dir="ltr">{c.code}</div>
                    <div className="tiny">
                      {c.expired ? "منتهي" : c.full ? "وصل للحد" : "موقوف"} • استُخدم {num(c.usedCount)}
                    </div>
                  </div>
                  <div className="row" style={{ gap: ".3rem" }}>
                    {!c.expired && <Button size="sm" variant="ghost" onClick={() => patch(c._id, { active: !c.active })}>{c.active ? "إيقاف" : "تفعيل"}</Button>}
                    <Button size="sm" variant="danger" onClick={() => remove(c._id)}>حذف</Button>
                  </div>
                </div>
              ))}
            </Card>
          )}
        </div>
      </div>

      {codes.length === 0 && (
        <Card><EmptyState title="إزاي بيشتغل؟">اعمل كود → ابعت اللينك أو الكود لطلابك → يكتبوه في صفحة الأكاديمية ويدخلوا المحتوى على طول.</EmptyState></Card>
      )}
    </div>
  );
}
