"use client";

import { useOffline } from "@/lib/offline";

/** شريط حالة الاتصال والمزامنة — بيظهر بس لما يكون فيه حاجة تهم الطالب */
export function ConnBar() {
  const { online, pending, syncState, flush, lowBandwidth } = useOffline();
  if (online && pending.length === 0 && !lowBandwidth) return null;

  if (!online) {
    return (
      <div className="conn-bar conn-bar-off">
        <strong>مفيش إنترنت</strong>
        <span>اللي بتعمله بيتحفظ هنا وهيتزامن أول ما النت يرجع.</span>
        {pending.length > 0 && <span>• {pending.length} عملية مستنية</span>}
      </div>
    );
  }

  if (pending.length > 0) {
    return (
      <div className={`conn-bar ${syncState === "error" ? "conn-bar-off" : ""}`}>
        <strong>{syncState === "syncing" ? "بزامن…" : "فيه بيانات مستنية المزامنة"}</strong>
        <span>{pending.length} عملية</span>
        <button type="button" className="chip" onClick={() => flush()}>زامن دلوقتي</button>
      </div>
    );
  }

  return (
    <div className="conn-bar conn-bar-ok">
      <strong>وضع الإنترنت الضعيف شغّال</strong>
      <span>الصور والحركات مخفّفة عشان الصفحات تفتح أسرع.</span>
    </div>
  );
}
