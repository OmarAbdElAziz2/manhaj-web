"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { THEMES } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, Notice, PageHeader } from "@/components/ui";
import { Guard } from "@/components/Guard";

export default function ThemesPage() {
  const { ready, authed, denied } = useRequireAuth(["teacher"]);
  const [tenant, setTenant] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<any>("/tenant");
      setTenant(res.tenant || null);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready && authed) load();
  }, [ready, authed, load]);

  const pick = async (themeId: string) => {
    setNotice(null);
    setBusy(themeId);
    try {
      const res = await api<any>("/tenant", { method: "PATCH", body: { theme: themeId } });
      if (res.tenant) setTenant(res.tenant);
      setNotice({ tone: "ok", text: "القالب اتغير واتحفظ على السيرفر." });
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  };

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel="المدرس">{null}</Guard>;
  }
  if (loading) return <Loading text="بجيب قالب أكاديميتك…" />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  const current = tenant?.theme || "noor";

  return (
    <div className="stack">
      <PageHeader
        title="القوالب"
        subtitle="اختار شكل متجر الأكاديمية — نفس الهوية البصرية لكل الصفحات"
        actions={<Link href="/dashboard/builder/" className="btn btn-ghost btn-sm">باني الموقع</Link>}
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      {!tenant && (
        <EmptyState title="مفيش أكاديمية مرتبطة بالحساب">سجّل دخول بحساب مدرس تابع لأكاديمية عشان تختار القالب.</EmptyState>
      )}

      {tenant && (
        <div className="grid-2">
          {THEMES.map((theme) => {
            const active = current === theme.id;
            return (
              <Card key={theme.id} className={`theme-card ${active ? "current" : ""}`}>
                <div className="row-between" style={{ alignItems: "flex-start" }}>
                  <div>
                    <div className="row" style={{ marginBottom: ".3rem" }}>
                      <h3 className="card-title" style={{ marginBottom: 0 }}>{theme.name}</h3>
                      {active && <Badge tone="brand">القالب الحالي</Badge>}
                    </div>
                    <p className="small muted">{theme.desc}</p>
                  </div>
                  <div className="row" style={{ gap: ".3rem" }}>
                    {theme.colors.map((c) => <span key={c} className="swatch" style={{ background: c }} title={c} />)}
                  </div>
                </div>
                <div className="row" style={{ marginTop: ".8rem" }}>
                  <Button
                    size="sm"
                    variant={active ? "soft" : "primary"}
                    disabled={active || busy === theme.id}
                    onClick={() => pick(theme.id)}
                  >
                    {active ? "مفعّل" : busy === theme.id ? "بيتحفظ…" : "استخدم القالب"}
                  </Button>
                  <span className="tiny muted">أكواد الهوية: <span className="code-inline">{theme.colors.join(" · ")}</span></span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
