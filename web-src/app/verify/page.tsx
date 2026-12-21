"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { Badge, Card, Input, Loading, PageHeader } from "@/components/ui";

export default function VerifyPage() {
  const [code, setCode] = useState("");
  const [state, setState] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const check = async (value: string) => {
    if (!value.trim()) return;
    setBusy(true); setError(""); setState(null);
    try { setState(await api<any>(`/public/verify?code=${encodeURIComponent(value.trim())}`)); }
    catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const c = p.get("code") || "";
    if (c) { setCode(c); check(c); }
  }, []);

  return (
    <div className="stack" style={{ maxWidth: 720, margin: "2rem auto", padding: "0 1rem" }}>
      <PageHeader title="تحقق من شهادة" subtitle="اكتب رقم الشهادة اللي مكتوب عليها، أو امسح كود QR اللي عليها." />
      <Card>
        <div className="row" style={{ gap: ".4rem" }}>
          <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="MH-XXXX-XXXX" dir="ltr" onKeyDown={(e) => e.key === "Enter" && check(code)} />
          <button className="btn btn-primary" onClick={() => check(code)} disabled={busy}>{busy ? "بيتحقق…" : "تحقق"}</button>
        </div>
        {error && <p className="small" style={{ color: "var(--danger)" }}>{error}</p>}
        {busy && <Loading text="بيدور على الشهادة…" />}
        {state && !state.valid && (
          <div style={{ marginTop: "1rem", padding: "1rem", borderRadius: 12, background: "#fee2e2", color: "#991b1b" }}>
            <strong>مش لاقيين شهادة بالرقم ده.</strong>
            <p className="small" style={{ margin: ".3rem 0 0" }}>اتأكد من الرقم زي ما هو مكتوب على الشهادة، أو كلّم الأكاديمية اللي أصدرتها.</p>
          </div>
        )}
        {state?.valid && (
          <div style={{ marginTop: "1rem", padding: "1rem", borderRadius: 12, background: "#ecfdf5", border: "1px solid #a7f3d0" }}>
            <div className="row" style={{ gap: ".4rem", alignItems: "center" }}>
              <Badge tone="ok">شهادة صحيحة</Badge>
              <span className="small muted" dir="ltr">{state.certificate.serial}</span>
            </div>
            <h3 style={{ margin: ".5rem 0 .2rem" }}>{state.certificate.student}</h3>
            <p className="small" style={{ margin: 0 }}>
              {state.certificate.title} — {state.certificate.course || "—"}
            </p>
            <p className="small muted" style={{ margin: ".2rem 0 0" }}>
              {state.certificate.academy} · {state.certificate.issuedAt ? new Date(state.certificate.issuedAt).toLocaleDateString("ar-EG") : ""}
              {state.certificate.score ? ` · الدرجة ${state.certificate.score}` : ""}
            </p>
          </div>
        )}
        {state?.revoked && <p className="small" style={{ color: "var(--danger)" }}>الشهادة دي اتلغت من الأكاديمية.</p>}
      </Card>
    </div>
  );
}
