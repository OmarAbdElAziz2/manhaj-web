"use client";

import { Suspense } from "react";
import CourseView from "./CourseView";
import { useT } from "@/lib/i18n/provider";

export default function CoursePage() {
  const { locale } = useT();
  return (
    <Suspense fallback={<div className="loading-box"><span className="spinner" />{locale === "ar" ? "بيحمّل…" : "Loading…"}</div>}>
      <CourseView />
    </Suspense>
  );
}
