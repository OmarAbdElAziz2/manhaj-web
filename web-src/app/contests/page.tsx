"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PublicFooter, PublicHeader } from "@/components/PublicHeader";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, Input, Loading, Notice, PageHeader, ProgressBar } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { arDateTime, clockLabel, num, percent } from "@/lib/format";
import { useT } from "@/lib/i18n/provider";

function contestStatus(c: any, ar = true): { label: string; tone: "ok" | "warn" | "danger" | "default"; key: "draft" | "scheduled" | "ended" | "open" } {
  if (c.published === false) return { label: ar ? "مسودة" : "Draft", tone: "default", key: "draft" };
  const now = Date.now();
  const start = c.startsAt ? new Date(c.startsAt).getTime() : 0;
  const end = c.endsAt ? new Date(c.endsAt).getTime() : 0;
  if (start && now < start) return { label: ar ? "مجدولة" : "Scheduled", tone: "warn", key: "scheduled" };
  if (end && now > end) return { label: ar ? "منتهية" : "Ended", tone: "danger", key: "ended" };
  return { label: ar ? "مفتوحة" : "Open", tone: "ok", key: "open" };
}

type Run = {
  id: string;
  title: string;
  questions: any[];
  deadline: string | null;
};

function ContestsInner() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const params = useSearchParams();
  const { auth, ready } = useAuth();
  const [slugInput, setSlugInput] = useState(params.get("tenant") || "");
  const [contests, setContests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [needsTenant, setNeedsTenant] = useState(false);

  const [run, setRun] = useState<Run | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [entering, setEntering] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "error" | "warn"; text: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const submittedRef = useRef(false);
  const runRef = useRef<Run | null>(null);
  runRef.current = run;

  const slug = auth?.tenantSlug || slugInput.trim();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNeedsTenant(false);
    try {
      if (auth?.token) {
        const res = await api<any>("/contests");
        setContests(res.contests || []);
      } else if (slug) {
        const res = await api<any>("/public/contests", { query: { tenant: slug }, token: null });
        setContests(res.contests || []);
      } else {
        setContests([]);
        setNeedsTenant(true);
      }
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [auth?.token, slug]);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  useEffect(() => {
    if (!run) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [run]);

  const remaining = run?.deadline ? Math.max(0, Math.floor((new Date(run.deadline).getTime() - now) / 1000)) : null;

  const enter = async (id: string) => {
    setEntering(id);
    setNotice(null);
    setResult(null);
    setAnswers({});
    submittedRef.current = false;
    try {
      const res = await api<any>(`/contests/${id}/enter`, { method: "POST", body: {} });
      setRun({
        id,
        title: res.contest?.title || L("مسابقة", "Contest"),
        questions: res.questions || [],
        deadline: res.entry?.deadline || null,
      });
      setNow(Date.now());
      setNotice({ tone: "ok", text: L("المحاولة بدأت على السيرفر — الوقت بيتحسب من دلوقتي.", "The attempt started on the server — the clock runs from now.") });
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setEntering("");
    }
  };

  const submit = useCallback(async () => {
    const current = runRef.current;
    if (!current || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setNotice(null);
    try {
      const payload = current.questions.map((_, i) => (answers[i] === undefined ? -1 : answers[i]));
      const res = await api<any>(`/contests/${current.id}/submit`, { method: "POST", body: { answers: payload } });
      setResult(res);
      setRun(null);
      await load();
    } catch (e) {
      submittedRef.current = false;
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setSubmitting(false);
    }
  }, [answers, load]);

  useEffect(() => {
    if (run && remaining === 0 && !submitting && !submittedRef.current) {
      setNotice({ tone: "warn", text: L("الوقت خلص — بنسلّم إجاباتك تلقائيًا.", "Time is up — submitting your answers automatically.") });
      submit();
    }
  }, [run, remaining, submitting, submit]);

  const header = (
    <PublicHeader
      links={[
        { href: "/", label: "الرئيسية", labelEn: "Home" },
        { href: "/plans", label: "الباقات", labelEn: "Plans" },
        { href: "/status", label: "الحالة", labelEn: "Status" },
      ]}
      cta={auth ? { href: auth.role === "teacher" ? "/dashboard/" : auth.role === "parent" ? "/parent/" : "/learn/", label: "مساحتي", labelEn: "My space" } : undefined}
    />
  );

  if (!ready) {
    return <div className="pub-shell">{header}<main className="pub-main"><Loading /></main></div>;
  }

  if (result) {
    const total = Number(result.total || 0);
    const score = Number(result.score || 0);
    const pct = total > 0 ? Math.round((score / total) * 100) : 0;
    return (
      <div className="pub-shell">
        {header}
        <main className="pub-main">
          <Card>
            <div className="row-between" style={{ alignItems: "flex-start" }}>
              <div>
                <h1 className="section-title">{L("نتيجة المسابقة", "Contest result")}</h1>
                <p className="small muted" style={{ marginTop: ".35rem" }}>{L("التصحيح والترتيب محسوبين على السيرفر.", "Grading and the ranking are computed on the server.")}</p>
              </div>
              <Badge tone="brand">{L("الترتيب", "Rank")} #{num(result.rank)}</Badge>
            </div>
            <div className="stat-grid" style={{ marginTop: "1rem" }}>
              <div className="stat-card"><div className="label">{L("الدرجة", "Score")}</div><div className="value tabular">{num(score)} / {num(total)}</div></div>
              <div className="stat-card"><div className="label">{L("النسبة", "Percentage")}</div><div className="value tabular">{percent(pct)}</div></div>
              <div className="stat-card"><div className="label">{L("ترتيبك", "Your rank")}</div><div className="value tabular">#{num(result.rank)}</div></div>
            </div>
            <div style={{ marginTop: ".9rem" }}><ProgressBar value={pct} /></div>
            <div className="row" style={{ marginTop: "1rem" }}>
              <Link href="/contests/" className="btn btn-primary">{L("مسابقات تانية", "More contests")}</Link>
              <Link href={auth ? (auth.role === "teacher" ? "/dashboard/" : "/learn/") : "/"} className="btn btn-ghost">
                {auth ? L("مساحتي", "My space") : L("الرئيسية", "Home")}
              </Link>
            </div>
          </Card>
        </main>
        <PublicFooter />
      </div>
    );
  }

  if (run) {
    const answered = run.questions.filter((_, i) => answers[i] !== undefined).length;
    return (
      <div className="pub-shell">
        {header}
        <main className="pub-main">
          <PageHeader
            title={run.title}
            subtitle={L("جاوب على الأسئلة وسلّم قبل ما الوقت يخلص.", "Answer the questions and submit before the time runs out.")}
            actions={<Badge tone={remaining !== null && remaining < 120 ? "danger" : "brand"}>{L("الوقت", "Time")}: {remaining !== null ? clockLabel(remaining) : "—"}</Badge>}
          />
          {notice && <div style={{ marginBottom: ".8rem" }}><Notice tone={notice.tone}>{notice.text}</Notice></div>}
          <Card className="card-flat" style={{ background: "var(--surface-2)", marginBottom: ".8rem" }}>
            <div className="row-between small">
              <span className="bold">{L("إجاباتك", "Your answers")}</span>
              <span className="muted">{num(answered)} / {num(run.questions.length)}</span>
            </div>
            <div style={{ marginTop: ".45rem" }}>
              <ProgressBar value={run.questions.length ? Math.round((answered / run.questions.length) * 100) : 0} />
            </div>
          </Card>
          <Card>
            {run.questions.length === 0 ? (
              <EmptyState title={L("المسابقة بدون أسئلة", "The contest has no questions")}>{L("المدرس لسه مضافش أسئلة.", "The teacher has not added the questions yet.")}</EmptyState>
            ) : (
              run.questions.map((q, i) => (
                <div key={i} className="exam-question">
                  <div className="row-between" style={{ alignItems: "flex-start" }}>
                    <div className="small bold">{L("سؤال", "Question")} {num(i + 1)}</div>
                    <Badge>{num(q.points || 1)} {L("درجة", "points")}</Badge>
                  </div>
                  <p style={{ margin: ".5rem 0 .7rem" }}>{q.q || q.text || "—"}</p>
                  <div className="stack-sm">
                    {(q.options || q.choices || []).map((opt: string, oi: number) => (
                      <label
                        key={oi}
                        className="row card card-flat"
                        style={{
                          padding: ".55rem .75rem",
                          cursor: "pointer",
                          background: answers[i] === oi ? "var(--brand-soft)" : "var(--surface)",
                          borderColor: answers[i] === oi ? "var(--brand)" : "var(--line)",
                        }}
                      >
                        <input type="radio" name={`cq-${i}`} checked={answers[i] === oi} onChange={() => setAnswers((prev) => ({ ...prev, [i]: oi }))} />
                        <span className="small">{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))
            )}
          </Card>
          <div className="row-between" style={{ marginTop: ".8rem" }}>
            <Button variant="ghost" onClick={() => setRun(null)}>{L("إلغاء", "Cancel")}</Button>
            <Button onClick={submit} disabled={submitting}>{submitting ? L("بيسلّم…", "Submitting…") : L("تسليم المسابقة", "Submit the contest")}</Button>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  return (
    <div className="pub-shell">
      {header}
      <main className="pub-main">
        <PageHeader
          title={L("المسابقات", "Contests")}
          subtitle={L("ادخل المسابقة، جاوب، وشوف نتيجتك وترتيبك.", "Enter a contest, answer, and see your score and rank.")}
          actions={<Button variant="ghost" onClick={load}>{L("تحديث", "Refresh")}</Button>}
        />

        {notice && <div style={{ marginBottom: ".8rem" }}><Notice tone={notice.tone}>{notice.text}</Notice></div>}

        {needsTenant && (
          <Card style={{ marginBottom: ".8rem" }}>
            <h2 className="card-title">{L("اكتب كود الأكاديمية", "Enter the academy code")}</h2>
            <p className="card-sub" style={{ marginBottom: ".6rem" }}>
              {L("المسابقات العامة بتتعرض بكود الأكاديمية. لو عندك حساب، سجّل دخولك وهتلاقي مسابقات أكاديميتك تلقائيًا.", "Public contests are shown by academy code. If you have an account, sign in and your academy\u2019s contests appear automatically.")}
            </p>
            <form
              className="row"
              onSubmit={(e) => { e.preventDefault(); if (slugInput.trim()) load(); }}
            >
              <Field label={L("كود الأكاديمية", "Academy code")}>
                <Input value={slugInput} onChange={(e) => setSlugInput(e.target.value)} placeholder={L("مثال: mahmoud", "for example: mahmoud")} dir="ltr" />
              </Field>
              <Button type="submit" style={{ alignSelf: "flex-end" }}>{L("اعرض المسابقات", "Show the contests")}</Button>
              <Link href="/auth/" className="btn btn-ghost" style={{ alignSelf: "flex-end" }}>{L("دخول", "Sign in")}</Link>
            </form>
          </Card>
        )}

        {loading ? (
          <Loading text={L("بجيب المسابقات…", "Loading the contests…")} />
        ) : error ? (
          <ErrorBox message={errorMessage(error)} onRetry={load} />
        ) : contests.length === 0 ? (
          <EmptyState title={L("مفيش مسابقات منشورة", "No contests published")} action={<Link href="/plans/" className="btn btn-primary btn-sm">{L("شوف الباقات", "See the plans")}</Link>}>
            {L("أول ما المدرس ينشر مسابقة، هتظهر هنا مع الوقت والجائزة وعدد الأسئلة.", "As soon as a teacher publishes a contest it appears here with its time, prize and number of questions.")}
          </EmptyState>
        ) : (
          <div className="grid-2">
            {contests.map((c) => {
              const st = contestStatus(c, locale === "ar");
              const canEnter = !!auth && auth.role === "student" && st.key === "open";
              const entry = c.entry;
              return (
                <Card key={String(c.id || c._id)}>
                  <div className="row-between" style={{ alignItems: "flex-start" }}>
                    <div>
                      <div className="row" style={{ marginBottom: ".25rem" }}>
                        <h2 className="card-title" style={{ marginBottom: 0 }}>{c.title}</h2>
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </div>
                      {c.description && <p className="small muted">{c.description}</p>}
                    </div>
                    {c.prize && <Badge tone="accent">{c.prize}</Badge>}
                  </div>
                  <div className="row small muted" style={{ marginTop: ".55rem", gap: ".8rem" }}>
                    <span>{num(c.questionsCount)} {L("سؤال", "questions")}</span>
                    <span>·</span>
                    <span>{num(c.durationMin)} {L("دقيقة", "minutes")}</span>
                    <span>·</span>
                    <span>{arDateTime(c.startsAt)}</span>
                  </div>
                  {entry?.submitted && (
                    <div className="small" style={{ marginTop: ".55rem" }}>
                      {L("نتيجتك:", "Your result:")} <strong>{num(entry.score)} / {num(entry.total)}</strong>
                    </div>
                  )}
                  <div className="row" style={{ marginTop: ".8rem" }}>
                    {auth ? (
                      auth.role === "student" ? (
                        entry?.submitted ? (
                          <Badge tone="ok">{L("سلّمت — النتيجة مسجلة", "Submitted — the result is recorded")}</Badge>
                        ) : (
                          <Button size="sm" disabled={!canEnter || entering === String(c.id)} onClick={() => enter(String(c.id || c._id))}>
                            {entering === String(c.id || c._id) ? L("بيدخل…", "Entering…") : entry ? L("كمّل المسابقة", "Continue the contest") : L("ادخل المسابقة", "Enter the contest")}
                          </Button>
                        )
                      ) : auth.role === "teacher" ? (
                        <Link href="/dashboard/contests/" className="btn btn-ghost btn-sm">{L("إدارة المسابقة", "Manage the contest")}</Link>
                      ) : (
                        <span className="tiny muted">{L("المسابقات متاحة لحساب الطالب.", "Contests are available on a student account.")}</span>
                      )
                    ) : (
                      <Link href={`/auth/?next=${encodeURIComponent("/contests/")}`} className="btn btn-primary btn-sm">{L("سجّل دخول عشان تشارك", "Sign in to take part")}</Link>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}

export default function ContestsPage() {
  return (
    <Suspense fallback={<div className="pub-shell"><main className="pub-main"><Loading /></main></div>}>
      <ContestsInner />
    </Suspense>
  );
}
