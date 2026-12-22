"use client";

import { useEffect } from "react";
import { go } from "@/lib/api";

/** الدخول الحقيقي من /admin/ — المسار ده بسيط بيوجّه له عشان أي لينك قديم مايتلخبطش */
export default function AdminLoginRedirect() {
  useEffect(() => { go("/admin/"); }, []);
  return <p className="small muted" style={{ padding: "2rem" }}>بنجهّز صفحة الدخول…</p>;
}
