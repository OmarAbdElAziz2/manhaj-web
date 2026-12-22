import { Suspense } from "react";
import PayClient from "./PayClient";

export default function PayPage() {
  return (
    <Suspense fallback={<div className="loading-box"><span className="spinner" />بيحمّل…</div>}>
      <PayClient />
    </Suspense>
  );
}
