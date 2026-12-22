"use client";

import { AuthProvider } from "@/lib/auth";
import { LocaleProvider } from "@/lib/i18n/provider";
import { OfflineProvider, ServiceWorker } from "@/lib/offline";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <LocaleProvider>
      <OfflineProvider>
        <AuthProvider>{children}</AuthProvider>
        <ServiceWorker />
      </OfflineProvider>
    </LocaleProvider>
  );
}
