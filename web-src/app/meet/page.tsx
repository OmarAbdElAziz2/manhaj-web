"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button, Card, Loading } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

const FALLBACK_DOMAIN = process.env.NEXT_PUBLIC_MEETING_DOMAIN || "meet.ffmuc.net";

export default function MeetingRoomPage() {
  const { auth, ready } = useAuth();
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [err, setErr] = useState("");
  const [room, setRoom] = useState("");
  const [title, setTitle] = useState("");
  const [provider, setProvider] = useState("jitsi");
  const [id, setId] = useState("");
  const [domain, setDomain] = useState(FALLBACK_DOMAIN);
  const [hostJoined, setHostJoined] = useState(true);
  const [role, setRole] = useState<string>("participant");
  const [jwt, setJwt] = useState<string>("");
  const box = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search);
    setId(q.get("id") || "");
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!auth) { setState("error"); setErr(L("لازم تسجل الدخول الأول.", "You need to sign in first.")); return; }
    if (!id) return;
    (async () => {
      try {
        const res = await api<any>(`/meetings/${id}/join`, { method: "POST", body: {} });
        setRoom(res.room);
        setTitle(res.title || L("حصة مباشرة", "Live class"));
        setProvider(res.provider || "jitsi");
        setDomain(res.domain || FALLBACK_DOMAIN);
        setRole(res.role || "participant");
        setHostJoined(res.hostJoined !== false);
        setJwt(res.jwt || "");
        setState("ready");
      } catch (e: any) {
        setErr(errorMessage(e));
        setState("error");
      }
    })();
  }, [ready, auth, id]);

  useEffect(() => {
    if (state !== "ready" || provider !== "jitsi" || !room || !box.current) return;
    let disposed = false;

    const boot = () => {
      const Jitsi = (window as any).JitsiMeetExternalAPI;
      if (!Jitsi || !box.current || disposed) return;
      apiRef.current = new Jitsi(domain, {
        roomName: room,
        ...(jwt ? { jwt } : {}),
        parentNode: box.current,
        width: "100%",
        height: "100%",
        userInfo: { displayName: auth?.name || L("مستخدم منهاج", "Manhaj user") },
        configOverwrite: {
          prejoinPageEnabled: false,
          prejoinConfig: { enabled: false },
          startWithAudioMuted: true,
          startWithVideoMuted: false,
          disableDeepLinking: true,
        },
        interfaceConfigOverwrite: {
          SHOW_JITSI_WATERMARK: false,
          MOBILE_APP_PROMO: false,
        },
      });
    };

    if ((window as any).JitsiMeetExternalAPI) {
      boot();
    } else {
      const s = document.createElement("script");
      s.src = `https://${domain}/external_api.js`;
      s.async = true;
      s.onload = boot;
      s.onerror = () => { setErr(L("مقدرناش نحمّل غرفة الفيديو. جرّب تفتح الغرفة في تاب جديد.", "We couldn't load the video room. Try opening the room in a new tab.")); setState("error"); };
      document.body.appendChild(s);
    }

    return () => {
      disposed = true;
      try { apiRef.current?.dispose?.(); } catch {}
      apiRef.current = null;
    };
  }, [state, provider, room, auth, domain, jwt]);

  if (!ready || state === "loading") return <Loading text={L("بنجهّز الغرفة…", "Setting up the room…")} />;

  if (state === "error") {
    return (
      <Card style={{ maxWidth: 520, margin: "2rem auto" }}>
        <h2>{L("الغرفة مش متاحة", "The room isn't available")}</h2>
        <p className="muted small">{err}</p>
        {room && <p className="small">{L("لينك الغرفة:", "Room link:")} <a href={`https://${domain}/${room}`} target="_blank" rel="noreferrer" style={{ color: "var(--brand)" }}>{L("افتح في تاب جديد", "Open in a new tab")}</a></p>}
        <Link className="btn btn-ghost btn-sm" href="/dashboard/meetings">{L("رجوع للحصص", "Back to the classes")}</Link>
      </Card>
    );
  }

  return (
    <div className="room-shell">
      <div className="row-between">
        <div>
          <h1 style={{ fontSize: "1.1rem" }}>{title}</h1>
          <span className="tiny muted">{L("غرفة منهاج المباشرة", "Manhaj live room")}</span>
        </div>
        <div className="row" style={{ gap: ".4rem" }}>
          <Button size="sm" onClick={() => window.open(`https://${domain}/${room}`, "_blank")}>{L("افتح الغرفة في تاب جديد", "Open the room in a new tab")}</Button>
          <Link className="btn btn-ghost btn-sm" href={auth?.role === "teacher" ? "/dashboard/meetings" : "/learn/meetings"}>{L("خروج", "Leave")}</Link>
        </div>
      </div>
      {role !== "moderator" && !hostJoined && (
        <div className="notice" style={{ marginBottom: ".6rem" }}>
          {L("المدرس لسه ما دخلش الغرفة. استنى شوية — لو دخلت قبله ممكن متلاقيش حد في الغرفة.", "Your teacher hasn't joined the room yet. Give it a moment — if you go in first you may find the room empty.")}
        </div>
      )}
      <div ref={box} className="room-frame" id="jitsi-box" />
      <p className="tiny muted">
        {L("لو الغرفة مطلعتش، اضغط «تاب جديد». بعض إعدادات المتصفح بتمنع الكاميرا جوه الإطار — اسمح بالكاميرا والمايك.", "If the room doesn't appear, use «New tab». Some browser settings block the camera inside the frame — allow the camera and mic.")}
      </p>
    </div>
  );
}
