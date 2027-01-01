import type { Lang } from "@/content/yanthram/owner-form";

// Days are always the day in India, as YYYY-MM-DD.

const DAY = 24 * 3600 * 1000;
export const dayIn = (days: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(Date.now() + days * DAY);

/** A real day, not in the past and not more than a year ahead. */
export function usableDay(v: string) {
  const d = new Date(`${v}T00:00:00Z`);
  return /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) && v >= dayIn(0) && v <= dayIn(365);
}

export const showDay = (day: string, lang: Lang, weekday = true) =>
  new Intl.DateTimeFormat(`${lang}-IN`, { timeZone: "UTC", day: "numeric", month: "short", ...(weekday ? { weekday: "short" } : {}) }).format(new Date(`${day}T00:00:00Z`));
