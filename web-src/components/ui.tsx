"use client";

import React from "react";
import Link from "next/link";
import { useT } from "@/lib/i18n/provider";

type Variant = "primary" | "ghost" | "soft" | "danger";

export function Button({
  variant = "primary",
  size,
  className = "",
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "lg" }) {
  const cls = ["btn", `btn-${variant}`, size === "sm" ? "btn-sm" : size === "lg" ? "btn-lg" : "", className].filter(Boolean).join(" ");
  return <button className={cls} {...rest}>{children}</button>;
}

export function LinkButton({
  href,
  variant = "primary",
  size,
  className = "",
  children,
}: { href: string; variant?: Variant; size?: "sm" | "lg"; className?: string; children: React.ReactNode }) {
  const cls = ["btn", `btn-${variant}`, size === "sm" ? "btn-sm" : size === "lg" ? "btn-lg" : "", className].filter(Boolean).join(" ");
  return <Link href={href} className={cls}>{children}</Link>;
}

export function Card({ className = "", children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`card ${className}`} {...rest}>{children}</div>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, accent }: { label: string; value: React.ReactNode; hint?: string; accent?: boolean }) {
  return (
    <div className="stat-card">
      <div className="label">{label}</div>
      <div className="value tabular" style={accent ? { color: "var(--brand)" } : undefined}>{value}</div>
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

export function Badge({ tone = "default", children }: { tone?: "default" | "brand" | "ok" | "warn" | "danger" | "accent"; children: React.ReactNode }) {
  return <span className={`badge ${tone !== "default" ? `badge-${tone}` : ""}`}>{children}</span>;
}

export function Loading({ text = "بيحمّل…" }: { text?: string }) {
  // هيكل عظمي بدل سبينر: الصفحة بتبان فورًا والشكل قريب من المحتوى النهائي
  return (
    <div className="stack" aria-busy="true" aria-live="polite" style={{ minHeight: 220 }}>
      <div className="row-between" style={{ marginBottom: ".4rem" }}>
        <div className="skeleton" style={{ width: 180, height: 22, borderRadius: 8 }} />
        <div className="skeleton" style={{ width: 90, height: 30, borderRadius: 10 }} />
      </div>
      <div className="skeleton" style={{ width: "60%", height: 14, borderRadius: 6 }} />
      <div style={{ display: "grid", gap: ".6rem", marginTop: ".8rem" }}>
        <div className="skeleton" style={{ height: 64, borderRadius: 12 }} />
        <div className="skeleton" style={{ height: 64, borderRadius: 12 }} />
        <div className="skeleton" style={{ height: 64, borderRadius: 12 }} />
      </div>
      <span className="tiny muted" style={{ marginTop: ".4rem" }}>{text}</span>
    </div>
  );
}


export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="empty-box">
      <strong>{title}</strong>
      {children && <div>{children}</div>}
      {action && <div style={{ marginTop: ".9rem" }}>{action}</div>}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error-box row-between">
      <span>{message}</span>
      {onRetry && <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>إعادة المحاولة</button>}
    </div>
  );
}

export function Notice({ tone = "ok", children }: { tone?: "ok" | "error" | "warn"; children: React.ReactNode }) {
  const cls = tone === "error" ? "error-box" : tone === "warn" ? "warn-box" : "ok-box";
  return <div className={cls}>{children}</div>;
}

export function Field({
  label,
  hint,
  error,
  children,
}: { label?: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="field-wrap">
      {label && <span className="field-label">{label}</span>}
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`field ${props.className || ""}`} />;
}
export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`field ${props.className || ""}`} />;
}
export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`field ${props.className || ""}`} />;
}

export function ProgressBar({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, Number(value || 0)));
  return <div className="progress"><span style={{ width: `${v}%` }} /></div>;
}

export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
}: { tabs: { id: T; label: string }[]; active: T; onChange: (id: T) => void }) {
  return (
    <div className="tabs">
      {tabs.map((t) => (
        <button key={t.id} type="button" className={`tab ${active === t.id ? "active" : ""}`} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Avatar({ name, accent }: { name?: string; accent?: boolean }) {
  const ch = (name || "؟").trim().charAt(0) || "؟";
  return <span className={`avatar ${accent ? "avatar-accent" : ""}`}>{ch}</span>;
}

export function Logo({ small }: { small?: boolean }) {
  const { locale } = useT();
  return (
    <Link href="/" className="row" style={{ gap: ".55rem" }}>
      <span className="logo-mark" style={small ? { width: 32, height: 32, fontSize: ".95rem", borderRadius: 10 } : undefined}>{locale === "ar" ? "م" : "M"}</span>
      <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.25 }}>
        <strong style={{ fontSize: small ? ".95rem" : "1.05rem" }}>{locale === "ar" ? "منهاج" : "Manhaj"}</strong>
        {!small && <span className="tiny muted">{locale === "ar" ? "أكاديمية المدرس" : "Teacher academy"}</span>}
      </span>
    </Link>
  );
}
