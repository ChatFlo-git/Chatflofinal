"use client";

import { useEffect, useId, useState } from "react";
import { ownerMenu } from "@/content/yanthram/owner-menu";
import { strings, type Lang } from "@/content/yanthram/owner-form";
import type { CalendarMachine } from "@/lib/server/owner-menu";
import { backToChat, FormHeader } from "../owner/OwnerForm";

const MONTHS = 12; // as far as a booking can be made

const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

export function Calendar({ slug, brand, whatsapp, sealed, machines, today, initialLang }: {
  slug: string; brand: string; whatsapp: string; sealed: string; machines: CalendarMachine[]; today: string; initialLang: Lang;
}) {
  const [lang, setLang] = useState(initialLang);
  const t = ownerMenu[lang];
  const [list, setList] = useState(machines);
  const [changed, setChanged] = useState<number[]>([]);
  const [id, setId] = useState(machines[0].id);
  const [month, setMonth] = useState(0);
  const [status, setStatus] = useState<"idle" | "sending" | "saved" | "failed">("idle");
  const [returning, setReturning] = useState(false);
  const selectId = useId();
  const m = list.find((x) => x.id === id)!;

  useEffect(() => {
    if (!changed.length) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed.length]);

  const change = (p: Partial<CalendarMachine>) => {
    setList((x) => x.map((y) => (y.id === id ? { ...y, ...p } : y)));
    setChanged((x) => (x.includes(id) ? x : [...x, id]));
    setStatus("idle");
  };
  const toggle = (day: string) => change({ busy: m.busy.includes(day) ? m.busy.filter((d) => d !== day) : [...m.busy, day] });

  async function save() {
    setStatus("sending");
    try {
      const res = await fetch(`/api/forms/${slug}/manage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sealed, action: "calendar", machines: list.filter((x) => changed.includes(x.id)).map(({ id, allBusy, busy }) => ({ id, allBusy, busy })) }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setChanged([]);
      setReturning(backToChat(whatsapp, () => setReturning(false)));
      setStatus("saved");
    } catch {
      setStatus("failed");
    }
  }

  const [ty, tm] = today.split("-").map(Number);
  const first = new Date(Date.UTC(ty, tm - 1 + month, 1));
  const [y, mo] = [first.getUTCFullYear(), first.getUTCMonth()];
  const cells = [...Array<null>(first.getUTCDay()).fill(null), ...Array.from({ length: new Date(Date.UTC(y, mo + 1, 0)).getUTCDate() }, (_, i) => iso(y, mo, i + 1))];
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(`${lang}-IN`, { timeZone: "UTC", ...o });
  const weekday = fmt({ weekday: "short" });
  const full = fmt({ weekday: "long", day: "numeric", month: "long" });
  const arrow = "flex size-12 items-center justify-center rounded-xl border border-[#c9c4ba] bg-white text-2xl disabled:opacity-30";

  return (
    <div lang={lang} className="min-h-screen bg-[#F7F4EE] pb-32 text-[#161616]">
      <FormHeader brand={brand} lang={lang} setLang={setLang}>
        <h1 className="mt-5 text-2xl font-bold leading-snug">{t.pageCalendar}</h1>
        <p className="mt-1 text-base text-white/85">{t.tapDays}</p>
      </FormHeader>
      <div className="mx-auto max-w-xl space-y-5 px-4 pt-6">
        <div>
          <label htmlFor={selectId} className="block text-base font-semibold">{strings[lang].machine}</label>
          <select id={selectId} className="mt-1 block min-h-12 w-full rounded-xl border border-[#c9c4ba] bg-white px-3 py-2 text-base" value={id} onChange={(e) => setId(Number(e.target.value))}>
            {list.map((x, i) => <option key={x.id} value={x.id}>{list.length > 1 ? `${i + 1}. ` : ""}{x.label[lang]}</option>)}
          </select>
        </div>

        <label className="flex min-h-12 items-center gap-3 rounded-xl border border-[#c9c4ba] bg-white px-3 py-2 text-base">
          <input type="checkbox" className="size-6 shrink-0 accent-[#b42318]" checked={m.allBusy} onChange={(e) => change({ allBusy: e.target.checked })} />
          <span>{t.allBusy}</span>
        </label>

        <div className="rounded-2xl border border-[#e0dace] bg-[#fdfcf9] p-3">
          <div className="flex items-center justify-between">
            <button type="button" className={arrow} aria-label={t.previous} disabled={month === 0} onClick={() => setMonth(month - 1)}>‹</button>
            <h2 aria-live="polite" className="text-lg font-bold">{fmt({ month: "long", year: "numeric" }).format(first)}</h2>
            <button type="button" className={arrow} aria-label={t.following} disabled={month === MONTHS - 1} onClick={() => setMonth(month + 1)}>›</button>
          </div>
          <div aria-hidden="true" className="mt-3 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-[#524F4A]">
            {Array.from({ length: 7 }, (_, i) => <span key={i} className="truncate">{weekday.format(new Date(Date.UTC(2023, 0, 1 + i)))}</span>)}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((day, i) => {
              if (!day) return <span key={`x${i}`} />;
              const n = Number(day.slice(8));
              const booked = m.booked.includes(day);
              const busy = m.allBusy || m.busy.includes(day);
              const past = day < today;
              const name = `${full.format(new Date(`${day}T00:00:00Z`))}${past ? "" : `: ${booked ? t.booking : busy ? t.busy : t.free}`}`;
              return (
                <button key={day} type="button" aria-label={name} aria-pressed={busy} disabled={past || booked || m.allBusy} onClick={() => toggle(day)}
                  className={`flex aspect-square min-h-11 w-full items-center justify-center rounded-lg text-base font-semibold ${
                    past ? "text-[#b5afa3]" : booked ? "bg-[#1d4ed8] text-white" : busy ? "bg-[#b42318] text-white line-through" : "bg-[#dcefdc] text-[#14532d]"} ${day === today ? "ring-2 ring-[#161616]" : ""}`}>
                  {n}
                </button>
              );
            })}
          </div>
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <li><span className="mr-1 inline-block size-3 rounded-sm bg-[#8fc98f]" />{t.free}</li>
            <li><span className="mr-1 inline-block size-3 rounded-sm bg-[#b42318]" />{t.busy}</li>
            <li><span className="mr-1 inline-block size-3 rounded-sm bg-[#1d4ed8]" />{t.booking}</li>
          </ul>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-[#e0dace] bg-[#F7F4EE] p-3">
        <div className="mx-auto max-w-xl">
          <p role="status" className={`mb-2 text-center text-sm font-semibold ${status === "failed" ? "text-red-700" : status === "saved" ? "text-[#14532d]" : ""}`}>
            {status === "failed" ? strings[lang].errFailed : status === "saved" ? `✅ ${t.saved}${returning ? `. ${t.returning}` : ""}` : changed.length ? t.unsaved : ""}
          </p>
          {status === "saved" && !changed.length
            ? <a href={`https://wa.me/${whatsapp}`} className="flex min-h-14 items-center justify-center rounded-xl bg-[#F5B800] px-4 text-lg font-bold">{strings[lang].back}</a>
            : <button type="button" disabled={!changed.length || status === "sending"} onClick={() => void save()} className="min-h-14 w-full rounded-xl bg-[#F5B800] px-4 text-lg font-bold disabled:opacity-50">{status === "sending" ? strings[lang].sending : t.save}</button>}
        </div>
      </div>
    </div>
  );
}
