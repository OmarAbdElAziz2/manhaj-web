"use client";

import { useEffect } from "react";
import { go } from "@/lib/api";
import { useT } from "@/lib/i18n/provider";

/** /admin/home/ = مركز التحكم */
export default function AdminHomeRedirect() {
  const { locale } = useT();
  useEffect(() => { go("/admin/"); }, []);
  return <p className="small muted" style={{ padding: "2rem" }}>{locale === "ar" ? "بنجهّز مركز التحكم…" : "Preparing the control centre…"}</p>;
}
