"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { Badge, Card, Input, Loading, PageHeader } from "@/components/ui";
import { useT } from "@/lib/i18n/provider";

export default function VerifyPage() {
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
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
      <PageHeader title={L("تحقق من شهادة", "Verify a certificate")} subtitle={L("اكتب رقم الشهادة اللي مكتوب عليها، أو امسح كود QR اللي عليها.", "Type the certificate number printed on it, or scan its QR code.")} />
      <Card>
        <div className="row" style={{ gap: ".4rem" }}>
          <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="MH-XXXX-XXXX" dir="ltr" onKeyDown={(e) => e.key === "Enter" && check(code)} />
          <button className="btn btn-primary" onClick={() => check(code)} disabled={busy}>{busy ? L("بيتحقق…", "Checking…") : L("تحقق", "Verify")}</button>
        </div>
        {error && <p className="small" style={{ color: "var(--danger)" }}>{error}</p>}
        {busy && <Loading text={L("بيدور على الشهادة…", "Looking up the certificate…")} />}
        {state && !state.valid && (
          <div style={{ marginTop: "1rem", padding: "1rem", borderRadius: 12, background: "#fee2e2", color: "#991b1b" }}>
            <strong>{L("مش لاقيين شهادة بالرقم ده.", "We can't find a certificate with that number.")}</strong>
            <p className="small" style={{ margin: ".3rem 0 0" }}>{L("اتأكد من الرقم زي ما هو مكتوب على الشهادة، أو كلّم الأكاديمية اللي أصدرتها.", "Check the number exactly as printed on the certificate, or contact the academy that issued it.")}</p>
          </div>
        )}
        {state?.valid && (
          <div style={{ marginTop: "1rem", padding: "1rem", borderRadius: 12, background: "#ecfdf5", border: "1px solid #a7f3d0" }}>
            <div className="row" style={{ gap: ".4rem", alignItems: "center" }}>
              <Badge tone="ok">{L("شهادة صحيحة", "Valid certificate")}</Badge>
              <span className="small muted" dir="ltr">{state.certificate.serial}</span>
            </div>
            <h3 style={{ margin: ".5rem 0 .2rem" }}>{state.certificate.student}</h3>
            <p className="small" style={{ margin: 0 }}>
              {state.certificate.title} — {state.certificate.course || "—"}
            </p>
            <p className="small muted" style={{ margin: ".2rem 0 0" }}>
              {state.certificate.academy} · {state.certificate.issuedAt ? new Date(state.certificate.issuedAt).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-GB") : ""}
              {state.certificate.score ? L(` · الدرجة ${state.certificate.score}`, ` · mark ${state.certificate.score}`) : ""}
            </p>
          </div>
        )}
        {state?.revoked && <p className="small" style={{ color: "var(--danger)" }}>{L("الشهادة دي اتلغت من الأكاديمية.", "This certificate was revoked by the academy.")}</p>}
      </Card>
    </div>
  );
}
