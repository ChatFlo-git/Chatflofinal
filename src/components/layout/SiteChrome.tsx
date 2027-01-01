"use client";

import { usePathname } from "next/navigation";

/** ChatFlo's own menu, footer and chat button: hidden on forms that clients' customers fill in. */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  return usePathname().startsWith("/forms/") ? null : children;
}
