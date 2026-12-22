"use client";

import { AuthProvider } from "@/lib/auth";
import { LocaleProvider } from "@/lib/i18n/provider";

export function Providers({ children }: { children: React.ReactNode }) {
  return <LocaleProvider>
      <AuthProvider>{children}</AuthProvider>
    </LocaleProvider>;
}
