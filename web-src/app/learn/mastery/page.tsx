"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Card, EmptyState, Loading, PageHeader, ProgressBar, Stat } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

type Any = any;

const TONE: Record<string, any> = { excellent: "ok", good: "brand", review: "warn", weak: "danger", none: "default" };
const LEVEL_EN: Record<string, string> = { none: "No data", excellent: "Excellent", good: "Good", review: "Needs review", weak: "Weak" };
// لو السيرفر لسه بيرجّع الليبل العربي بس، بنترجمه من المفتاح على الواجهة
const CONF_EN: Record<string, string> = { low: "Low confidence — few attempts", medium: "Medium confidence", high: "High confidence" };
const KIND_EN: Record<string, string> = { "موضوع": "Topic", "مهارة": "Skill", "مفهوم": "Concept", "هدف تعليمي": "Learning objective", "وحدة معرفية": "Knowledge unit", "وحدة": "Unit" };

export default function MyMasteryPage() {
  const { auth, ready } = useRequireAuth(["student"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const P = (v: any) => (locale === "ar" ? `${v}٪` : `${v}%`);
  const levelLabel = (lv: Any) => (locale === "ar" ? (lv?.label || "مفيش بيانات") : (LEVEL_EN[lv?.key] || lv?.label || "No data"));
  const [data, setData] = useState<Any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!ready || !auth) return;
    api<Any>("/me/overview")
      .then((ov) => {
        const sid = ov?.studentId || ov?.student?.id || ov?.student?._id;
        if (!sid) { setLoading(false); return; }
        return api<Any>(`/mastery/${sid}`).then(setData);
      })
      .catch((e) => setErr(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [ready, auth]);

  if (!ready || loading) return <Loading />;

  return (
    <div className="stack">
      <PageHeader title={L("خريطة إتقاني", "My mastery map")} subtitle={L("الموضوعات اللي أتقنتها واللي محتاجة مراجعة — محسوبة من كل امتحاناتك، مش من امتحان واحد.", "The topics you have mastered and the ones that need review — computed from all your exams, not a single one.")} />
      {err && <Card><span className="small" style={{ color: "#8c2b2b" }}>{err}</span></Card>}

      {!data ? (
        <Card><EmptyState title={L("لسه مفيش بيانات إتقان", "No mastery data yet")}>{L("خد امتحان واحد على الأقل وبعدها الخريطة هتظهر هنا.", "Take at least one exam and the map will appear here.")}</EmptyState></Card>
      ) : (
        <>
          <div className="grid-3">
            <Stat label={L("متوسط إتقانك", "Your average mastery")} value={data.overall != null ? P(data.overall) : "—"} accent />
            <Stat label={L("موضوعات متقاسة", "Topics measured")} value={(data.skills || []).filter((s: Any) => s.mastery != null).length} />
            <Stat label={L("محاولات", "Attempts")} value={data.attemptsCount || 0} />
          </div>

          {(data.skills || []).length > 0 && (
            <Card>
              <h2 className="card-title">{L("الموضوعات", "Topics")}</h2>
              <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                {(data.skills || []).map((s: Any) => (
                  <div key={s.skillId}>
                    <div className="row-between small">
                      <span>{s.name} <span className="tiny muted">({L(s.kindLabel, KIND_EN[s.kindLabel] || s.kindLabel)})</span></span>
                      <span className="row" style={{ gap: ".4rem" }}>
                        <Badge tone={TONE[s.level?.key] || "default"}>{s.mastery != null ? `${P(s.mastery)} — ${levelLabel(s.level)}` : L("مفيش بيانات", "No data")}</Badge>
                        <span className="tiny muted">{locale === "ar" ? s.confidence?.label : (s.confidence?.labelEn || CONF_EN[s.confidence?.key] || s.confidence?.label)}</span>
                      </span>
                    </div>
                    <ProgressBar value={s.mastery ?? 0} />
                  </div>
                ))}
              </div>
            </Card>
          )}

          {(data.timeline || []).length > 1 && (
            <Card>
              <h2 className="card-title">{L("تطور مستواك", "Your progress")}</h2>
              <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                {(data.timeline || []).map((p: Any) => (
                  <div key={p.month} className="row-between tiny">
                    <span>{p.month}</span>
                    <span className="row" style={{ gap: ".4rem", minWidth: 140 }}>
                      <ProgressBar value={p.avg ?? 0} />
                      <strong>{p.avg != null ? P(p.avg) : "—"}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {(data.recommendations || []).length > 0 && (
            <Card>
              <h2 className="card-title">{L("ذاكر إيه الأول؟", "What to study first?")}</h2>
              <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                {(data.recommendations || []).map((r: Any) => (
                  <div key={r.skillId} className="item-edit">
                    <div className="row-between">
                      <strong className="small">{r.name}</strong>
                      <Badge tone={TONE[r.level?.key] || "default"}>{P(r.mastery)}</Badge>
                    </div>
                    {r.advice && <div className="tiny muted" style={{ marginTop: ".25rem" }}>{locale === "ar" ? r.advice : (r.adviceEn || (r.mastery != null && r.mastery < 50 ? "Start by revising this lesson from the beginning, then redo the questions." : "Quick revision, then redo the questions you got wrong."))}</div>}
                    {(r.lessons || []).length > 0 && (
                      <div className="tiny" style={{ marginTop: ".3rem" }}>{L("راجع:", "Review:")} {(r.lessons || []).map((l: Any) => l.title).join(" • ")}</div>
                    )}
                    {(r.redoQuestions || []).length > 0 && (
                      <div className="tiny muted" style={{ marginTop: ".2rem" }}>{r.redoQuestions.length} {L("سؤال تعيد حلهم في", "question(s) to redo in")} «{(r.redoQuestions[0] || {}).examTitle}»</div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
