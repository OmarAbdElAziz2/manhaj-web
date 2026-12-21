import { Suspense } from "react";
import StoreClient from "./StoreClient";

export default function StorePage() {
  return (
    <Suspense fallback={<div className="loading-box"><span className="spinner" />بيحمّل…</div>}>
      <StoreClient />
    </Suspense>
  );
}
