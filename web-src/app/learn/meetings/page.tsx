"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { api, errorMessage } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, Card, EmptyState, ErrorBox, Loading, PageHeader } from "@/components/ui";
import { arDateTime } from "@/lib/format";

type Any = any;

export default function StudentMeetings() {
  const { auth, ready } = useRequireAuth(["student"]);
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
      <PageHeader title="حصصي المباشرة" subtitle="ادخل الغرفة من هنا — كاميرا ومايك ومشاركة شاشة، جوه الموقع." />
      {err && <ErrorBox message={err} />}

      {meetings.length === 0 && <Card><EmptyState title="مفيش حصص">أول ما المدرس يجدول حصة ليك هتظهر هنا.</EmptyState></Card>}

      {live.length > 0 && (
        <Card>
          <h2 className="card-title">شغالة الآن</h2>
          <div className="meet-grid">
            {live.map((m) => (
              <div className="meet-card" key={m._id}>
                <span className="live"><span className="dot-live" />داخل البث</span>
                <strong>{m.title}</strong>
                <div className="when">{arDateTime(m.startsAt)}</div>
                <Link className="btn btn-primary btn-sm" href={`/meet/?id=${m._id}`}>ادخل الحصة</Link>
              </div>
            ))}
          </div>
        </Card>
      )}

      {upcoming.length > 0 && (
        <Card>
          <h2 className="card-title">جاية</h2>
          <div className="meet-grid">
            {upcoming.map((m) => (
              <div className="meet-card" key={m._id}>
                <strong>{m.title}</strong>
                <div className="when">{arDateTime(m.startsAt)} • {m.durationMin} دقيقة</div>
                <div className="tiny muted">{m.courseTitle || "كل الطلاب"}</div>
                <Link className="btn btn-soft btn-sm" href={`/meet/?id=${m._id}`}>الغرفة</Link>
              </div>
            ))}
          </div>
        </Card>
      )}

      {past.length > 0 && (
        <Card>
          <h2 className="card-title">خلصت</h2>
          <div className="stack-sm">
            {past.map((m) => (
              <div className="list-item" key={m._id}>
                <div>
                  <div className="small bold">{m.title}</div>
                  <div className="tiny muted">{arDateTime(m.startsAt)}</div>
                </div>
                <Badge>خلصت</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
