"use client";

import { useOffline } from "@/lib/offline";
import { useT } from "@/lib/i18n/provider";

/** شريط حالة الاتصال والمزامنة — بيظهر بس لما يكون فيه حاجة تهم الطالب */
export function ConnBar() {
  const { online, pending, syncState, flush, lowBandwidth } = useOffline();
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
  if (online && pending.length === 0 && !lowBandwidth) return null;

  if (!online) {
    return (
      <div className="conn-bar conn-bar-off">
        <strong>{L("مفيش إنترنت", "No internet")}</strong>
        <span>{L("اللي بتعمله بيتحفظ هنا وهيتزامن أول ما النت يرجع.", "What you do is saved here and syncs as soon as you're back online.")}</span>
        {pending.length > 0 && <span>• {L(`${pending.length} عملية مستنية`, `${pending.length} changes waiting`)}</span>}
      </div>
    );
  }

  if (pending.length > 0) {
    return (
      <div className={`conn-bar ${syncState === "error" ? "conn-bar-off" : ""}`}>
        <strong>{syncState === "syncing" ? L("بزامن…", "Syncing…") : L("فيه بيانات مستنية المزامنة", "Some changes are waiting to sync")}</strong>
        <span>{L(`${pending.length} عملية`, `${pending.length} changes`)}</span>
        <button type="button" className="chip" onClick={() => flush()}>{L("زامن دلوقتي", "Sync now")}</button>
      </div>
    );
  }

  return (
    <div className="conn-bar conn-bar-ok">
      <strong>{L("وضع الإنترنت الضعيف شغّال", "Low-bandwidth mode is on")}</strong>
      <span>{L("الصور والحركات مخفّفة عشان الصفحات تفتح أسرع.", "Images and animation are trimmed so pages open faster.")}</span>
    </div>
  );
}
