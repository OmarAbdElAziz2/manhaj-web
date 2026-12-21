"use client";

import { AppShell } from "@/components/AppShell";

export default function LearnLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
