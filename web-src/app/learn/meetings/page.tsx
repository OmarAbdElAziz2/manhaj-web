"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Card, EmptyState, ErrorBox, Loading, PageHeader } from "@/components/ui";
import { arDateTime } from "@/lib/format";
import { useT } from "@/lib/i18n/provider";

type Any = any;

export default function StudentMeetings() {
  const { auth, ready } = useRequireAuth(["student"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const [meetings, setMeetings] = useState<Any[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!ready || !auth) return;
    (async () => {
      try {
        const res = await api<Any>("/meetings");
        setMeetings(res.meetings || []);
      } catch (e: any) {
        setErr(errorMessage(e));
      } finally {
        setLoading(false);
      }
    })();
  }, [ready, auth]);

  if (!ready || loading) return <Loading />;

  const now = Date.now();
  const live = meetings.filter((m) => m.status !== "ended" && Math.abs(now - +new Date(m.startsAt)) < 30 * 60_000);
  const upcoming = meetings.filter((m) => m.status !== "ended" && +new Date(m.startsAt) > now + 30 * 60_000);
  const past = meetings.filter((m) => m.status === "ended" || +new Date(m.startsAt) < now - 30 * 60_000);

  return (
    <div className="stack">
      <PageHeader title={L("حصصي المباشرة", "My live classes")} subtitle={L("ادخل الغرفة من هنا — كاميرا ومايك ومشاركة شاشة، جوه الموقع.", "Join the room from here: camera, mic and screen share, inside the site.")} />
      {err && <ErrorBox message={err} />}

      {meetings.length === 0 && <Card><EmptyState title={L("مفيش حصص", "No classes")}>{L("أول ما المدرس يجدول حصة ليك هتظهر هنا.", "As soon as your teacher schedules a class for you, it shows up here.")}</EmptyState></Card>}

      {live.length > 0 && (
        <Card>
          <h2 className="card-title">{L("شغالة الآن", "Live now")}</h2>
          <div className="meet-grid">
            {live.map((m) => (
              <div className="meet-card" key={m._id}>
                <span className="live"><span className="dot-live" />{L("داخل البث", "On air")}</span>
                <strong>{m.title}</strong>
                <div className="when">{arDateTime(m.startsAt)}</div>
                <Link className="btn btn-primary btn-sm" href={`/meet/?id=${m._id}`}>{L("ادخل الحصة", "Join the class")}</Link>
              </div>
            ))}
          </div>
        </Card>
      )}

      {upcoming.length > 0 && (
        <Card>
          <h2 className="card-title">{L("جاية", "Upcoming")}</h2>
          <div className="meet-grid">
            {upcoming.map((m) => (
              <div className="meet-card" key={m._id}>
                <strong>{m.title}</strong>
                <div className="when">{arDateTime(m.startsAt)} • {L(`${m.durationMin} دقيقة`, `${m.durationMin} min`)}</div>
                <div className="tiny muted">{m.courseTitle || L("كل الطلاب", "All students")}</div>
                <Link className="btn btn-soft btn-sm" href={`/meet/?id=${m._id}`}>{L("الغرفة", "Room")}</Link>
              </div>
            ))}
          </div>
        </Card>
      )}

      {past.length > 0 && (
        <Card>
          <h2 className="card-title">{L("خلصت", "Finished")}</h2>
          <div className="stack-sm">
            {past.map((m) => (
              <div className="list-item" key={m._id}>
                <div>
                  <div className="small bold">{m.title}</div>
                  <div className="tiny muted">{arDateTime(m.startsAt)}</div>
                </div>
                <Badge>{L("خلصت", "Finished")}</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
