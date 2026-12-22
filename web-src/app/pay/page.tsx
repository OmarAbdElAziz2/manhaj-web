"use client";

import { Suspense } from "react";
import PayClient from "./PayClient";
import { useT } from "@/lib/i18n/provider";

export default function PayPage() {
  const { locale } = useT();
  return (
    <Suspense fallback={<div className="loading-box"><span className="spinner" />{locale === "ar" ? "بيحمّل…" : "Loading…"}</div>}>
      <PayClient />
    </Suspense>
  );
}
