"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { LOCALES, isRTL, translate, type Locale } from "./index";

const KEY = "mh_locale";

type Ctx = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  dir: "rtl" | "ltr";
};

const LocaleContext = createContext<Ctx | null>(null);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("ar");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY) as Locale | null;
      if (saved && LOCALES.includes(saved)) setLocaleState(saved);
    } catch {}
  }, []);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try { localStorage.setItem(KEY, l); } catch {}
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = locale;
    document.documentElement.dir = isRTL(locale) ? "rtl" : "ltr";
    try {
      const base = document.title.replace(/\s+—\s+(أكاديمية المدرس|Teacher academy)$/, "");
      document.title = locale === "ar" ? `${base || "منهاج"} — أكاديمية المدرس` : `${base && base !== "منهاج" && base !== "Manhaj" ? base : "Manhaj"} — Teacher academy`;
    } catch {}
  }, [locale]);

  const value = useMemo<Ctx>(() => ({
    locale,
    setLocale,
    dir: isRTL(locale) ? "rtl" : "ltr",
    t: (key, vars) => translate(locale, key, vars),
  }), [locale, setLocale]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useT() {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    return {
      locale: "ar" as Locale,
      setLocale: () => {},
      dir: "rtl" as const,
      t: (key: string, vars?: Record<string, string | number>) => translate("ar", key, vars),
    };
  }
  return ctx;
}
