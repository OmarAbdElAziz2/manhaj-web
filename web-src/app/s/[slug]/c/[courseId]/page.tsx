import CourseClient from "./CourseClient";
import { demoCourseParams } from "@/lib/demo";

export function generateStaticParams() {
  return demoCourseParams();
}

export default function StoreCoursePage() {
  return <CourseClient />;
}
