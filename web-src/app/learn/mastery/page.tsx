"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Card, EmptyState, Loading, PageHeader, ProgressBar, Stat } from "@/components/ui";

type Any = any;

const TONE: Record<string, any> = { excellent: "ok", good: "brand", review: "warn", weak: "danger", none: "default" };

export default function MyMasteryPage() {
  const { auth, ready } = useRequireAuth(["student"]);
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
      <PageHeader title="خريطة إتقاني" subtitle="الموضوعات اللي أتقنتها واللي محتاجة مراجعة — محسوبة من كل امتحاناتك، مش من امتحان واحد." />
      {err && <Card><span className="small" style={{ color: "#8c2b2b" }}>{err}</span></Card>}

      {!data ? (
        <Card><EmptyState title="لسه مفيش بيانات إتقان">خد امتحان واحد على الأقل وبعدها الخريطة هتظهر هنا.</EmptyState></Card>
      ) : (
        <>
          <div className="grid-3">
            <Stat label="متوسط إتقانك" value={data.overall != null ? `${data.overall}٪` : "—"} accent />
            <Stat label="موضوعات متقاسة" value={(data.skills || []).filter((s: Any) => s.mastery != null).length} />
            <Stat label="محاولات" value={data.attemptsCount || 0} />
          </div>

          {(data.skills || []).length > 0 && (
            <Card>
              <h2 className="card-title">الموضوعات</h2>
              <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                {(data.skills || []).map((s: Any) => (
                  <div key={s.skillId}>
                    <div className="row-between small">
                      <span>{s.name} <span className="tiny muted">({s.kindLabel})</span></span>
                      <span className="row" style={{ gap: ".4rem" }}>
                        <Badge tone={TONE[s.level?.key] || "default"}>{s.mastery != null ? `${s.mastery}٪ — ${s.level?.label}` : "مفيش بيانات"}</Badge>
                        <span className="tiny muted">{s.confidence?.label}</span>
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
              <h2 className="card-title">تطور مستواك</h2>
              <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                {(data.timeline || []).map((p: Any) => (
                  <div key={p.month} className="row-between tiny">
                    <span>{p.month}</span>
                    <span className="row" style={{ gap: ".4rem", minWidth: 140 }}>
                      <ProgressBar value={p.avg ?? 0} />
                      <strong>{p.avg != null ? `${p.avg}٪` : "—"}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {(data.recommendations || []).length > 0 && (
            <Card>
              <h2 className="card-title">ذاكر إيه الأول؟</h2>
              <div className="stack-sm" style={{ marginTop: ".6rem" }}>
                {(data.recommendations || []).map((r: Any) => (
                  <div key={r.skillId} className="item-edit">
                    <div className="row-between">
                      <strong className="small">{r.name}</strong>
                      <Badge tone={TONE[r.level?.key] || "default"}>{r.mastery}٪</Badge>
                    </div>
                    {r.advice && <div className="tiny muted" style={{ marginTop: ".25rem" }}>{r.advice}</div>}
                    {(r.lessons || []).length > 0 && (
                      <div className="tiny" style={{ marginTop: ".3rem" }}>راجع: {(r.lessons || []).map((l: Any) => l.title).join(" • ")}</div>
                    )}
                    {(r.redoQuestions || []).length > 0 && (
                      <div className="tiny muted" style={{ marginTop: ".2rem" }}>{r.redoQuestions.length} سؤال تعيد حلهم في «{(r.redoQuestions[0] || {}).examTitle}»</div>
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
