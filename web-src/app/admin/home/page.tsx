"use client";

import { useEffect } from "react";
import { go } from "@/lib/api";

/** /admin/home/ = مركز التحكم */
export default function AdminHomeRedirect() {
  useEffect(() => { go("/admin/"); }, []);
  return <p className="small muted" style={{ padding: "2rem" }}>بنجهّز مركز التحكم…</p>;
}
