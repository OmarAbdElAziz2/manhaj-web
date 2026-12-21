import { Suspense } from "react";
import CourseView from "./CourseView";

export default function CoursePage() {
  return (
    <Suspense fallback={<div className="loading-box"><span className="spinner" />بيحمّل…</div>}>
      <CourseView />
    </Suspense>
  );
}
