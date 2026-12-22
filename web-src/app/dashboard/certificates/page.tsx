"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { API_BASE, api, errorMessage, getToken } from "@/lib/api";
import { arDate, num } from "@/lib/format";
import { Guard } from "@/components/Guard";
import { useT } from "@/lib/i18n/provider";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, Select, Textarea } from "@/components/ui";

type Any = any;

// نص الشهادة في المعاينة: نفس قواعد السيرفر (كورس فاضي + درجة معزولة LTR)
const ISO = (v: string) => (v ? "\u2066" + v + "\u2069" : "");
const fillCertBody = (raw: string, v: Any) => {
  const sub = (t: string) => String(t || "")
    .replace(/\{\{\s*academy\s*\}\}/g, v.academy || "")
    .replace(/\{\{\s*course\s*\}\}/g, v.course || "")
    .replace(/\{\{\s*date\s*\}\}/g, v.date || "")
    .replace(/\{\{\s*teacher\s*\}\}/g, v.teacher || "")
    .replace(/\{\{\s*score\s*\}\}/g, ISO(v.score || ""))
    .replace(/\{\{\s*student\s*\}\}/g, v.student || "");
  let t = String(raw || "");
  const hasCourse = !!v.course;
  if (!hasCourse) t = t.replace(/[^\s]*\s*\{\{\s*course\s*\}\}/g, "").replace(/\s{2,}/g, " ").trim();
  if (/\{\{\s*student\s*\}\}/.test(t)) {
    const [before, ...rest] = t.split(/\{\{\s*student\s*\}\}/);
    let after = rest.join("");
    if (!hasCourse && after.replace(/[\s.،,؛:—\-]/g, "").length < 12) after = " قد أتم البرنامج التدريبي بنجاح.";
    return (sub(before).trim() + " " + sub(after).trim()).trim();
  }
  const out = sub(t).trim();
  if (!hasCourse && out.replace(/[\s.،,؛:—\-]/g, "").length < 12) return "قد أتم البرنامج التدريبي بنجاح.";
  return out;
};

const STYLE_HINT: Record<string, string> = {
  classic: "إطار مزدوج وتوقيعين",
  modern: "شرايط ملوّنة وزوايا ناعمة",
  kids: "ألوان مرحة ونجوم",
  gold: "إطار ذهبي وختم بارز",
  minimal: "أبيض وأسود ومساحة واسعة",
  quran: "زخرفة إسلامية هادئة",
};
const STYLE_HINT_EN: Record<string, string> = {
  classic: "A double frame and two signatures",
  modern: "Colour ribbons and soft corners",
  kids: "Playful colours and stars",
  gold: "A gold frame and a raised seal",
  minimal: "Black and white with plenty of space",
  quran: "Quiet Islamic ornament",
};

/** ينزّل PDF من السيرفر بالتوكن بتاع الجلسة */
async function downloadPdf(path: string, filename: string, setBusy?: (v: string) => void) {
  setBusy?.("pdf");
  try {
    const token = getToken();
    const res = await fetch(`${API_BASE}/api/v1${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
    if (!res.ok) throw new Error("PDF_FAILED");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } finally { setBusy?.(""); }
}

export default function CertificatesPage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const { ready, authed, denied } = useRequireAuth(["teacher"]);
  const [data, setData] = useState<Any>(null);
  const [certs, setCerts] = useState<Any[]>([]);
  const [students, setStudents] = useState<Any[]>([]);
  const [courses, setCourses] = useState<Any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Any>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [edit, setEdit] = useState<Any>(null);
  const [issueFor, setIssueFor] = useState<Any>(null);
  const [issueCourse, setIssueCourse] = useState("");
  const [issueStudents, setIssueStudents] = useState<string[]>([]);
  const [preview, setPreview] = useState<Any>(null);
  const [qr, setQr] = useState("");
  const [signOpen, setSignOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      // طلب واحد مجمّع بدل ٣ طلبات في جولتين
      const b = await api<Any>("/bundle?p=certificate-templates,certificates,students");
      const parts = b?.parts || {};
      setData(parts["certificate-templates"] || {});
      setCerts(parts.certificates?.certificates || []);
      setStudents(parts.students?.students || []);
      setCourses(parts.students?.courses || []);
    } catch (e) { setError(e); } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (ready && authed) load(); }, [ready, authed, load]);

  const createFrom = async (style: Any) => {
    setBusy("create"); setMsg("");
    try {
      const res = await api<Any>("/certificate-templates", { method: "POST", body: {
        name: locale === "ar" ? `شهادة ${style.name}` : `Certificate — ${style.nameEn || style.name}`,
        nameEn: `Certificate — ${style.nameEn || style.name}`,
        style: style.id,
        title: L("شهادة إتمام", "Certificate of completion"),
        body: L("تشهد أكاديمية {{academy}} بأن الطالب {{student}} قد أتم بنجاح {{course}}.",
          "{{academy}} certifies that the student {{student}} has successfully completed {{course}}."),
        footer: L("حرر في {{date}}", "Issued on {{date}}"),
        sealText: L("ختم الأكاديمية", "Academy seal"),
      }});
      setEdit(res.template);
      setMsg(L("القالب اتعمل — عدّل النصوص والتوقيع من تحت.", "The template is created — edit the text and the signature below."));
      await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const saveTemplate = async () => {
    if (!edit?.id) return;
    setBusy("save"); setMsg("");
    try {
      await api(`/certificate-templates/${edit.id}`, { method: "PATCH", body: edit });
      setMsg(L("القالب اتحفظ.", "The template is saved.")); await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const removeTemplate = async (id: string) => {
    if (!window.confirm(L("تحذف القالب؟ الشهادات اللي اتصدرت بيه بتفضل زي ما هي.", "Delete the template? Certificates already issued with it stay as they are."))) return;
    try { await api(`/certificate-templates/${id}`, { method: "DELETE" }); await load(); }
    catch (e) { setMsg(errorMessage(e)); }
  };

  const pickSignature = (file: File | null) => {
    if (!file) return;
    if (file.size > 200 * 1024) { setMsg(L("صورة التوقيع كبيرة — أقل من ٢٠٠ كيلوبايت.", "The signature image is too big — under 200 KB.")); return; }
    const r = new FileReader();
    r.onload = () => setEdit((e: Any) => ({ ...e, signatureUrl: String(r.result || "") }));
    r.readAsDataURL(file);
  };

  const issue = async () => {
    setBusy("issue"); setMsg("");
    try {
      const body: Any = { templateId: issueFor.id };
      if (issueCourse) body.courseId = issueCourse;
      if (issueStudents.length) body.studentIds = issueStudents;
      const res = await api<Any>("/certificates/issue", { method: "POST", body });
      setMsg(`اتصدرت ${num(res.count)} شهادة${res.skipped?.length ? ` · اتخطى ${num(res.skipped.length)} (معاهم شهادة قبل كده)` : ""}.`);
      setIssueFor(null); setIssueStudents([]); setIssueCourse("");
      await load();
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  const openPreview = async (id: string) => {
    setBusy("preview");
    try {
      const res = await api<Any>(`/certificates/${id}`);
      setPreview(res.certificate);
      setQr("");
      try {
        const url = `${window.location.origin}/manhaj-web/verify/?code=${encodeURIComponent(res.certificate.serial)}`;
        setQr(await QRCode.toDataURL(url, { width: 180, margin: 1 }));
      } catch (e) { console.error("qr", e); }
    }
    catch (e) { setMsg(errorMessage(e)); } finally { setBusy(""); }
  };

  if (!ready || !authed || denied) return <Guard ready={ready} authed={authed} denied={denied} roleLabel={L("المدرس", "Teacher")}>{null}</Guard>;
  if (loading) return <Loading text={L("بجيب الشهادات…", "Loading the certificates…")} />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  const styles: Any[] = data?.styles || [];
  const templates: Any[] = data?.templates || [];
  const tpl = preview?.template;

  return (
    <div className="stack">
      <PageHeader title={L("الشهادات", "Certificates")} subtitle={L("قوالب جاهزة، تعديل كامل، توقيع وختم، وإصدار جماعي بضغطة", "Ready templates, full editing, a signature and a seal, and bulk issuing in one click")} actions={<Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>} />

      {msg && <Notice>{msg}</Notice>}

      <Card>
        <h3 style={{ marginTop: 0 }}>{L("مكتبة الأشكال", "The style library")}</h3>
        <p className="small muted" style={{ marginTop: 0 }}>{L("اختار شكل وابدأ منه — بعدها تعدّل كل حاجة: النصوص، الألوان، اللوجو، التوقيع والختم.", "Pick a style and start from it — then edit everything: the text, the colours, the logo, the signature and the seal.")}</p>
        <div className="grid-3">
          {styles.map((s) => (
            <div key={s.id} style={{ border: `2px solid ${s.brandColor}22`, borderRadius: 12, padding: ".6rem", background: "#fff" }}>
              <div style={{ height: 54, borderRadius: 8, background: `linear-gradient(135deg, ${s.brandColor}, ${s.accentColor})`, display: "grid", placeItems: "center", color: "#fff", fontWeight: 700, fontSize: ".85rem" }}>{s.name}</div>
              <div className="small bold" style={{ marginTop: ".4rem" }}>{L(s.name, s.nameEn || s.name)}</div>
              <div className="tiny muted">{locale === "ar" ? (STYLE_HINT[s.id] || s.desc) : (STYLE_HINT_EN[s.id] || s.desc)}</div>
              <Button size="sm" variant="ghost" onClick={() => createFrom(s)} disabled={busy === "create"} style={{ marginTop: ".35rem" }}>{L("استخدم الشكل", "Use this style")}</Button>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h3 style={{ marginTop: 0 }}>{L("قوالبي", "My templates")} ({num(templates.length)})</h3>
        {templates.length === 0 ? <EmptyState title={L("مفيش قوالب لسه", "No templates yet")}>{L("اختار شكل من فوق وابدأ.", "Pick a style above and start.")}</EmptyState> : (
          <div className="stack" style={{ gap: ".5rem" }}>
            {templates.map((t) => (
              <div key={t.id} style={{ border: "1px solid var(--line)", borderRadius: 12, padding: ".6rem .7rem" }}>
                <div className="row-between" style={{ flexWrap: "wrap", gap: ".4rem" }}>
                  <div>
                    <div className="row" style={{ gap: ".4rem" }}>
                      <strong>{t.name}</strong>
                      <Badge tone="brand">{t.style}</Badge>
                      <Badge>{t.orientation === "portrait" ? L("A4 رأسي", "A4 portrait") : L("A4 أفقي", "A4 landscape")}</Badge>
                      {t.rule !== "manual" && <Badge tone="ok">{t.rule === "course_complete" ? L("عند إتمام الكورس", "On course completion") : t.rule === "exam_pass" ? L(`نجاح ${t.rulePassPercent}%`, `Pass mark ${t.rulePassPercent}%`) : L("ترتيب مسابقة", "Contest rank")}</Badge>}
                    </div>
                    <div className="tiny muted">{t.title} · {L("اتصدر بيه", "issued")} {num(t.issued)} {L("شهادة", "certificates")}</div>
                  </div>
                  <div className="row" style={{ gap: ".3rem", flexWrap: "wrap" }}>
                    <Button size="sm" variant="ghost" onClick={() => setEdit(t)}>{L("تعديل", "Edit")}</Button>
                    <Button size="sm" onClick={() => { setIssueFor(t); setIssueCourse(t.ruleCourseId || ""); }}>{L("إصدار", "Issue")}</Button>
                    <Button size="sm" variant="danger" onClick={() => removeTemplate(t.id)}>{L("حذف", "Delete")}</Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {edit && (
        <Card>
          <div className="row-between"><h3 style={{ margin: 0 }}>{L("تعديل القالب", "Edit the template")}</h3><Button variant="ghost" onClick={() => setEdit(null)}>{L("إغلاق", "Close")}</Button></div>
          <div className="grid-2" style={{ marginTop: ".6rem" }}>
            <div className="stack-sm">
              <Field label={L("اسم القالب", "Template name")}><Input value={edit.name || ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
              <Field label={L("الشكل", "Style")}>
                <Select value={edit.style || "classic"} onChange={(e) => setEdit({ ...edit, style: e.target.value })}>
                  {styles.map((s) => <option key={s.id} value={s.id}>{L(s.name, s.nameEn || s.name)}</option>)}
                </Select>
              </Field>
              <Field label={L("الاتجاه", "Orientation")}>
                <Select value={edit.orientation || "landscape"} onChange={(e) => setEdit({ ...edit, orientation: e.target.value })}>
                  <option value="landscape">{L("A4 أفقي", "A4 landscape")}</option>
                  <option value="portrait">{L("A4 رأسي", "A4 portrait")}</option>
                </Select>
              </Field>
              <Field label={L("العنوان", "Title")}><Input value={edit.title || ""} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
              <Field label={L("سطر توضيحي", "A line of explanation")}><Input value={edit.subtitle || ""} onChange={(e) => setEdit({ ...edit, subtitle: e.target.value })} /></Field>
              <Field label={L("نص الشهادة", "Certificate text")} hint={L("متاح: {{student}} {{academy}} {{course}} {{date}} {{score}} {{teacher}}", "Available: {{student}} {{academy}} {{course}} {{date}} {{score}} {{teacher}}")}>
                <Textarea rows={3} value={edit.body || ""} onChange={(e) => setEdit({ ...edit, body: e.target.value })} />
              </Field>
              <Field label={L("التذييل", "Footer")}><Input value={edit.footer || ""} onChange={(e) => setEdit({ ...edit, footer: e.target.value })} /></Field>
            </div>
            <div className="stack-sm">
              <div className="row" style={{ gap: ".5rem" }}>
                <Field label={L("لون الهوية", "Brand colour")}>
                  <input type="color" value={edit.brandColor || "#0e5c4a"} onChange={(e) => setEdit({ ...edit, brandColor: e.target.value })} style={{ width: 60, height: 38, border: "1px solid var(--line)", borderRadius: 10 }} />
                </Field>
                <Field label={L("لون التمييز", "Accent colour")}>
                  <input type="color" value={edit.accentColor || "#c8912f"} onChange={(e) => setEdit({ ...edit, accentColor: e.target.value })} style={{ width: 60, height: 38, border: "1px solid var(--line)", borderRadius: 10 }} />
                </Field>
              </div>
              <Field label={L("اللوجو", "Logo")}>
                <div className="row" style={{ gap: ".4rem", alignItems: "center" }}>
                  {edit.logoUrl && <img src={edit.logoUrl} alt="" style={{ height: 34 }} />}
                  <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
                    اختار صورة
                    <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => {
                      const f = e.target.files?.[0]; if (!f) return;
                      const r = new FileReader(); r.onload = () => setEdit((x: Any) => ({ ...x, logoUrl: String(r.result || "") })); r.readAsDataURL(f);
                    }} />
                  </label>
                </div>
              </Field>
              <Field label={L("التوقيع", "Signature")} hint={L("وقّع بإصبعك على الموبايل أو بالماوس، أو ارفع صورة توقيعك", "Sign with your finger on a phone or with the mouse, or upload a picture of your signature")}>
                <div className="row" style={{ gap: ".4rem", alignItems: "center", flexWrap: "wrap" }}>
                  {edit.signatureUrl && <img src={edit.signatureUrl} alt="" style={{ height: 38, background: "#fff", borderRadius: 6, border: "1px solid var(--line)" }} />}
                  <Button size="sm" onClick={() => setSignOpen(true)}>{L("وقّع دلوقتي", "Sign now")}</Button>
                  <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
                    ارفع صورة
                    <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => pickSignature(e.target.files?.[0] || null)} />
                  </label>
                  {edit.signatureUrl && <Button size="sm" variant="ghost" onClick={() => setEdit({ ...edit, signatureUrl: "" })}>{L("شيل", "Remove")}</Button>}
                </div>
              </Field>
              <Field label={L("اسم الموقّع", "Signer name")}><Input value={edit.signatureName || ""} onChange={(e) => setEdit({ ...edit, signatureName: e.target.value })} /></Field>
              <Field label={L("نص الختم", "Seal text")}><Input value={edit.sealText || ""} onChange={(e) => setEdit({ ...edit, sealText: e.target.value })} /></Field>
              <Field label={L("إظهار QR للتحقق", "Show a QR to verify")}>
                <Select value={edit.showQr === false ? "no" : "yes"} onChange={(e) => setEdit({ ...edit, showQr: e.target.value === "yes" })}>
                  <option value="yes">{L("نعم — كود يفتح صفحة تحقق", "Yes — a code that opens a verification page")}</option>
                  <option value="no">{L("لا", "No")}</option>
                </Select>
              </Field>
              <Field label={L("شرط الإصدار", "Issuing rule")}>
                <Select value={edit.rule || "manual"} onChange={(e) => setEdit({ ...edit, rule: e.target.value })}>
                  <option value="manual">{L("يدوي", "Manual")}</option>
                  <option value="course_complete">{L("عند إتمام كورس", "On course completion")}</option>
                  <option value="exam_pass">{L("عند النجاح في امتحان", "On passing an exam")}</option>
                  <option value="contest_rank">{L("ترتيب مسابقة", "Contest rank")}</option>
                </Select>
              </Field>
              {(edit.rule === "course_complete" || edit.rule === "exam_pass") && (
                <Field label={L("الكورس المرتبط", "Linked course")}>
                  <Select value={edit.ruleCourseId || ""} onChange={(e) => setEdit({ ...edit, ruleCourseId: e.target.value })}>
                    <option value="">{L("— بدون —", "— none —")}</option>
                    {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </Select>
                </Field>
              )}
              <div className="row" style={{ gap: ".4rem" }}>
                <Button onClick={saveTemplate} disabled={busy === "save"}>{busy === "save" ? L("بيحفظ…", "Saving…") : L("حفظ القالب", "Save the template")}</Button>
                <Button variant="ghost" onClick={() => setPreview({
                  serial: "PREVIEW", issuedAt: new Date().toISOString(),
                  studentName: students[0]?.name || "اسم الطالب", academyName: "أكاديميتك",
                  courseTitle: courses[0]?.title || "اسم الكورس", scoreText: "18 / 20",
                  template: {
                    name: edit.name, style: edit.style, orientation: edit.orientation,
                    brandColor: edit.brandColor, accentColor: edit.accentColor, logoUrl: edit.logoUrl,
                    sealText: edit.sealText, signatureUrl: edit.signatureUrl, signatureName: edit.signatureName,
                    showQr: edit.showQr !== false,
                    title: edit.title, subtitle: edit.subtitle,
                    body: String(edit.body || "").replace(/\{\{student\}\}/g, students[0]?.name || "اسم الطالب").replace(/\{\{academy\}\}/g, "أكاديميتك").replace(/\{\{course\}\}/g, courses[0]?.title || "اسم الكورس").replace(/\{\{date\}\}/g, new Date().toISOString().slice(0, 10)).replace(/\{\{score\}\}/g, "18 / 20").replace(/\{\{teacher\}\}/g, edit.signatureName || ""),
                    footer: String(edit.footer || "").replace(/\{\{date\}\}/g, new Date().toISOString().slice(0, 10)),
                  },
                })}>معاينة</Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      {issueFor && (
        <Card>
          <div className="row-between"><h3 style={{ margin: 0 }}>إصدار شهادات — {issueFor.name}</h3><Button variant="ghost" onClick={() => setIssueFor(null)}>إغلاق</Button></div>
          <div className="stack-sm" style={{ marginTop: ".6rem" }}>
            <Field label="الكورس" hint="لو اخترت كورس من غير تحديد طلاب، بتصدر لكل طلاب الكورس (أو اللي خلّصوا لو شرط القالب إتمام كورس)">
              <Select value={issueCourse} onChange={(e) => setIssueCourse(e.target.value)}>
                <option value="">— من غير كورس —</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </Select>
            </Field>
            <Field label={`طلاب محددين (${issueStudents.length})`} hint="سيبها فاضية لو عايز الكل">
              <div style={{ maxHeight: 200, overflowY: "auto", border: "1px solid var(--line)", borderRadius: 10, padding: ".4rem" }}>
                {students.map((s) => (
                  <label key={s.id} className="row" style={{ gap: ".4rem", padding: ".15rem 0" }}>
                    <input type="checkbox" checked={issueStudents.includes(s.id)} onChange={() => setIssueStudents((p) => p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id])} />
                    <span className="small">{s.name}</span>
                  </label>
                ))}
              </div>
            </Field>
            <div className="row" style={{ gap: ".4rem" }}>
              <Button onClick={issue} disabled={busy === "issue"}>{busy === "issue" ? "بيصدر…" : "إصدار الشهادات"}</Button>
              <Button variant="ghost" onClick={() => setIssueFor(null)}>إلغاء</Button>
            </div>
          </div>
        </Card>
      )}

      <Card>
        <div className="row-between" style={{ marginBottom: ".5rem" }}>
          <h3 style={{ margin: 0 }}>{L("الشهادات الصادرة", "Issued certificates")} ({num(certs.length)})</h3>
          {certs.length > 0 && (
            <Button size="sm" onClick={() => downloadPdf("/certificates/pdf", `شهادات-${new Date().toISOString().slice(0, 10)}.pdf`, setBusy)} disabled={busy === "pdf"}>
              {busy === "pdf" ? L("بينزّل…", "Downloading…") : L("نزّل الكل PDF", "Download all as PDF")}
            </Button>
          )}
        </div>
        {certs.length === 0 ? <EmptyState title={L("مفيش شهادات لسه", "No certificates yet")} /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>{L("الطالب", "Student")}</th><th>{L("الشهادة", "Certificate")}</th><th>{L("الكورس", "Course")}</th><th>{L("الرقم", "Serial")}</th><th>{L("التاريخ", "Date")}</th><th></th></tr></thead>
              <tbody>
                {certs.map((c) => (
                  <tr key={c.id}>
                    <td className="small bold">{c.studentName}</td>
                    <td className="small">{c.title}<div className="tiny muted">{c.template?.name ? L(c.template.name, c.template.nameEn || c.template.name) : "—"}</div></td>
                    <td className="small">{c.courseTitle || "—"}</td>
                    <td className="tiny" dir="ltr">{c.serial}</td>
                    <td className="tiny muted">{c.issuedAt ? arDate(c.issuedAt) : "—"}</td>
                    <td>
                      <div className="row" style={{ gap: ".3rem" }}>
                        <Button size="sm" variant="ghost" onClick={() => openPreview(c.id)}>{L("عرض", "View")}</Button>
                        <Button size="sm" onClick={() => downloadPdf(`/certificates/${c.id}/pdf`, `شهادة-${c.serial}.pdf`, setBusy)} disabled={busy === "pdf"}>
                          {busy === "pdf" ? "بينزّل…" : "PDF"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {signOpen && (
        <SignaturePad
          onClose={() => setSignOpen(false)}
          onSave={(dataUrl) => { setEdit((e: Any) => ({ ...e, signatureUrl: dataUrl })); setSignOpen(false); }}
        />
      )}

      {preview && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,.6)", zIndex: 60, overflow: "auto", padding: "1.5rem" }}>
          <div style={{ maxWidth: 900, margin: "0 auto" }}>
            <div className="row-between" style={{ marginBottom: ".6rem" }}>
              <div className="row" style={{ gap: ".4rem" }}>
                <Button onClick={() => preview?.id && downloadPdf(`/certificates/${preview.id}/pdf`, `شهادة-${preview.serial}.pdf`, setBusy)} disabled={busy === "pdf"}>
                  {busy === "pdf" ? L("بينزّل…", "Downloading…") : L("نزّل PDF", "Download PDF")}
                </Button>
                <Button variant="ghost" onClick={() => window.print()}>{L("طباعة", "Print")}</Button>
                <Button variant="ghost" onClick={() => setPreview(null)}>{L("إغلاق", "Close")}</Button>
              </div>
              <span className="small" style={{ color: "#fff" }} dir="ltr">{preview.serial}</span>
            </div>
            <div id="cert-print" dir="rtl" style={{
              background: "#fff", color: "#111", padding: "3rem 3.5rem",
              aspectRatio: tpl?.orientation === "portrait" ? "210/297" : "297/210",
              border: `10px double ${tpl?.brandColor || "#0e5c4a"}`,
              display: "flex", flexDirection: "column", justifyContent: "space-between", textAlign: "center",
              fontFamily: tpl?.style === "modern" || tpl?.style === "minimal" || tpl?.style === "kids" ? "system-ui, sans-serif" : "Georgia, 'Times New Roman', serif",
            }}>
              <div>
                <div className="row" style={{ justifyContent: "center", gap: ".6rem", alignItems: "center" }}>
                  {tpl?.logoUrl ? <img src={tpl.logoUrl} alt="" style={{ height: 54 }} /> : null}
                  <strong style={{ fontSize: "1.1rem", color: tpl?.brandColor }}>{preview.academyName}</strong>
                </div>
                <h1 style={{ fontSize: "2rem", margin: "1rem 0 .3rem", color: tpl?.brandColor }}>{tpl?.title || preview.title}</h1>
                {tpl?.subtitle ? <p style={{ color: "#555", margin: 0 }}>{tpl.subtitle}</p> : null}
              </div>
              <div>
                <div style={{ fontSize: "1.6rem", fontWeight: 800, margin: ".4rem 0", color: tpl?.accentColor }}>{preview.studentName}</div>
                <p style={{ fontSize: "1.05rem", lineHeight: 1.9, maxWidth: 620, margin: "0 auto" }}>{fillCertBody(tpl?.body || preview.body || preview.title, { academy: preview.academyName, student: preview.studentName, course: preview.courseName || "", date: preview.issuedAt ? arDate(preview.issuedAt) : "", score: preview.scoreText || "", teacher: tpl?.signatureName || "" })}</p>
                {preview.scoreText ? <p style={{ marginTop: ".4rem" }}>الدرجة: <strong dir="ltr" style={{ unicodeBidi: "isolate", display: "inline-block" }}>{preview.scoreText}</strong></p> : null}
              </div>
              <div className="row-between" style={{ alignItems: "flex-end" }}>
                <div style={{ textAlign: "center", minWidth: 140 }}>
                  {tpl?.signatureUrl ? <img src={tpl.signatureUrl} alt="" style={{ height: 46 }} /> : <div style={{ height: 46 }} />}
                  <div style={{ borderTop: "1px solid #999", paddingTop: ".25rem", fontSize: ".85rem" }}>{tpl?.signatureName || "التوقيع"}</div>
                </div>
                <div style={{ textAlign: "center" }}>
                  {tpl?.sealText ? (
                    <div style={{ width: 92, height: 92, borderRadius: "50%", border: `2px dashed ${tpl?.accentColor}`, display: "grid", placeItems: "center", fontSize: ".7rem", color: tpl?.accentColor, transform: "rotate(-8deg)" }}>{tpl.sealText}</div>
                  ) : null}
                </div>
                <div style={{ textAlign: "center", minWidth: 140, fontSize: ".75rem", color: "#555" }}>
                  <div>{tpl?.footer || ""}</div>
                  <div dir="ltr" style={{ marginTop: ".2rem" }}>{preview.serial}</div>
                  {tpl?.showQr ? (
                    qr ? <img src={qr} alt="QR تحقق" style={{ width: 74, height: 74, marginTop: ".2rem" }} /> : <div className="tiny" style={{ marginTop: ".2rem" }}>QR</div>
                  ) : null}
                </div>
              </div>
            </div>
            <p className="tiny" style={{ color: "#fff", textAlign: "center", marginTop: ".5rem" }}>
              للطباعة: اختار A4 و{preview?.template?.orientation === "portrait" ? "اتجاه رأسي" : "اتجاه أفقي"} و«حفظ كـ PDF».
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function SignaturePad({ onClose, onSave }: { onClose: () => void; onSave: (dataUrl: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);

  const setup = (el: HTMLCanvasElement | null) => {
    canvasRef.current = el;
    if (!el) return;
    el.width = el.offsetWidth * 2;
    el.height = el.offsetHeight * 2;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    ctx.scale(2, 2);
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111";
  };

  const pos = (e: Any) => {
    const r = canvasRef.current.getBoundingClientRect();
    const p = e.touches ? e.touches[0] : e;
    return { x: p.clientX - r.left, y: p.clientY - r.top };
  };

  const start = (e: Any) => { drawing.current = true; last.current = pos(e); };
  const move = (e: Any) => {
    if (!drawing.current) return;
    e.preventDefault();
    const ctx = canvasRef.current?.getContext("2d");
    const p = pos(e);
    if (ctx && last.current) {
      ctx.beginPath();
      ctx.moveTo(last.current.x, last.current.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    last.current = p;
  };
  const end = () => { drawing.current = false; last.current = null; };

  const clear = () => {
    const el = canvasRef.current;
    const ctx = el?.getContext("2d");
    if (el && ctx) ctx.clearRect(0, 0, el.width, el.height);
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,.6)", zIndex: 70, display: "grid", placeItems: "center", padding: "1rem" }}>
      <div className="card" style={{ width: "min(560px, 100%)", background: "#fff" }}>
        <h3 style={{ marginTop: 0 }}>وقّع هنا</h3>
        <p className="tiny muted" style={{ marginTop: 0 }}>ارسم توقيعك بإصبعك على الشاشة أو بالماوس — بيتحفظ كصورة في القالب.</p>
        <canvas
          ref={setup}
          onMouseDown={start} onMouseMove={move} onMouseUp={end} onMouseLeave={end}
          onTouchStart={start} onTouchMove={move} onTouchEnd={end}
          style={{ width: "100%", height: 180, border: "1px dashed var(--line)", borderRadius: 12, touchAction: "none", background: "#fff" }}
        />
        <div className="row" style={{ gap: ".4rem", marginTop: ".6rem" }}>
          <Button onClick={() => onSave(canvasRef.current?.toDataURL("image/png") || "")}>استخدم التوقيع</Button>
          <Button variant="ghost" onClick={clear}>مسح</Button>
          <Button variant="ghost" onClick={onClose}>إلغاء</Button>
        </div>
      </div>
    </div>
  );
}
