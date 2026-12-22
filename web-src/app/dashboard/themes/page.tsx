"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { THEMES } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorBox, Loading, Notice, PageHeader } from "@/components/ui";
import { Guard } from "@/components/Guard";
import { useT } from "@/lib/i18n/provider";

const THEME_EN: Record<string, { name: string; desc: string }> = {
  noor: { name: "Noor", desc: "Warm paper and calm green — the default for teachers" },
  ufuq: { name: "Ufuq", desc: "Dark with a lemon edge — good for late-night revision" },
  mursa: { name: "Mursa", desc: "Navy and coral — suits centres" },
  sahra: { name: "Sahra", desc: "Editorial sand — wide print and sharp edges" },
  layl: { name: "Layl", desc: "Black and gold — for premium plans" },
  ward: { name: "Ward", desc: "Soft pink — suits the preparatory stage" },
  nil: { name: "Nil", desc: "Aqua green and turquoise — light and fast" },
  qasr: { name: "Qasr", desc: "Royal purple — for premium content" },
  hadid: { name: "Hadid", desc: "Industrial grey — serious and neutral" },
  bahr: { name: "Bahr", desc: "Light sky blue — friendly for primary school" },
};

export default function ThemesPage() {
  const { ready, authed, denied } = useRequireAuth(["teacher"]);
  const { locale } = useT();
  const L = (a: string, e: string) => (locale === "ar" ? a : e);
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
      setNotice({ tone: "ok", text: L("القالب اتغير واتحفظ على السيرفر.", "The template was changed and saved on the server.") });
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy("");
    }
  };

  if (!ready || !authed || denied) {
    return <Guard ready={ready} authed={authed} denied={denied} roleLabel={L("المدرس", "Teacher")}>{null}</Guard>;
  }
  if (loading) return <Loading text={L("بجيب قالب أكاديميتك…", "Loading your academy's template…")} />;
  if (error) return <ErrorBox message={errorMessage(error)} onRetry={load} />;

  const current = tenant?.theme || "noor";

  return (
    <div className="stack">
      <PageHeader
        title={L("القوالب", "Templates")}
        subtitle={L("اختار شكل متجر الأكاديمية — نفس الهوية البصرية لكل الصفحات", "Pick the look of your academy's store — the same visual identity across every page")}
        actions={<Link href="/dashboard/builder/" className="btn btn-ghost btn-sm">{L("باني الموقع", "Site builder")}</Link>}
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      {!tenant && (
        <EmptyState title={L("مفيش أكاديمية مرتبطة بالحساب", "No academy linked to this account")}>{L("سجّل دخول بحساب مدرس تابع لأكاديمية عشان تختار القالب.", "Sign in with a teacher account that belongs to an academy to pick the template.")}</EmptyState>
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
                      <h3 className="card-title" style={{ marginBottom: 0 }}>{L(theme.name, THEME_EN[theme.id]?.name || theme.name)}</h3>
                      {active && <Badge tone="brand">{L("القالب الحالي", "Current template")}</Badge>}
                    </div>
                    <p className="small muted">{L(theme.desc, THEME_EN[theme.id]?.desc || theme.desc)}</p>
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
                    {active ? L("مفعّل", "In use") : busy === theme.id ? L("بيتحفظ…", "Saving…") : L("استخدم القالب", "Use this template")}
                  </Button>
                  <span className="tiny muted">{L("أكواد الهوية:", "Identity colours:")} <span className="code-inline">{theme.colors.join(" · ")}</span></span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
