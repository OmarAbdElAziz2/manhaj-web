"use client";

import { useEffect } from "react";
import { go } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";

/** الدخول الحقيقي من /admin/ — المسار ده بسيط بيوجّه له عشان أي لينك قديم مايتلخبطش */
export default function AdminLoginRedirect() {
  const { locale } = useT();
  useEffect(() => { go("/admin/"); }, []);
  return <p className="small muted" style={{ padding: "2rem" }}>{locale === "ar" ? "بنجهّز صفحة الدخول…" : "Preparing the sign-in page…"}</p>;
}
