"use client";

import { useRef, useState } from "react";
import { mapText } from "@/content/yanthram/map";
import { ownerMenu } from "@/content/yanthram/owner-menu";
import { strings, type Lang, type Strings } from "@/content/yanthram/owner-form";
import { MapPicker } from "../MapPicker";
import { backToChat, FormHeader, machineErrors, MachineFields, machinePayload, showFirstError, type Errors, type MachineState } from "../owner/OwnerForm";

export function EditMachine({ slug, brand, whatsapp, sealed, mapsKey, machine, initialLang, thisYear }: {
  slug: string; brand: string; whatsapp: string; sealed: string; mapsKey: string | null; machine: { id: number; state: MachineState }; initialLang: Lang; thisYear: number;
}) {
  const [lang, setLang] = useState(initialLang);
  const t = strings[lang];
  const o = ownerMenu[lang];
  const [m, setM] = useState(machine.state);
  const [errors, setErrors] = useState<Record<string, keyof Strings>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "failed" | "done">("idle");
  const [returning, setReturning] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const shown: Errors = Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, t[v]]));

  const set = (p: Partial<MachineState>) => {
    setM((x) => ({ ...x, ...p }));
    const keys = Object.keys(p);
    setErrors((x) => Object.fromEntries(Object.entries(x).filter(([k]) => !keys.includes(k) && !(k === "rateHour" && keys.some((y) => y.startsWith("rate"))))));
  };

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e = machineErrors(m, "");
    delete e.typeOther;
    setErrors(e);
    if (Object.keys(e).length) return showFirstError(formRef.current, e);
    setStatus("sending");
    try {
      const res = await fetch(`/api/forms/${slug}/manage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sealed, action: "edit", machineId: machine.id, machine: machinePayload(m) }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus("done");
      window.scrollTo(0, 0);
      setReturning(backToChat(whatsapp, () => setReturning(false)));
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div lang={lang} className="min-h-screen bg-[#F7F4EE] pb-16 text-[#161616]">
      <FormHeader brand={brand} lang={lang} setLang={setLang}>{status !== "done" && <h1 className="mt-5 text-2xl font-bold leading-snug">{o.pageEdit}</h1>}</FormHeader>
      {status === "done" ? (
        <div role="status" className="mx-auto max-w-xl px-4 pt-10">
          <h1 className="text-2xl font-bold">✅ {o.saved}</h1>
          {returning && <p className="mt-3 text-base text-[#524F4A]">{o.returning}</p>}
          <a href={`https://wa.me/${whatsapp}`} className="mt-6 flex min-h-14 items-center justify-center rounded-xl bg-[#F5B800] px-6 text-center text-lg font-bold">{t.back}</a>
        </div>
      ) : (
        <form ref={formRef} onSubmit={submit} noValidate className="mx-auto max-w-xl space-y-6 px-4 pt-6">
          <section className="rounded-2xl border border-[#e0dace] bg-[#fdfcf9] p-4">
            <MachineFields t={t} lang={lang} m={m} prefix="" errors={shown} set={set} thisYear={thisYear} fixedType />
            {mapsKey && (
              <div className="mt-5">
                <h2 className="text-base font-semibold">📍 {mapText[lang].title}</h2>
                <div className="mt-2"><MapPicker mapsKey={mapsKey} lang={lang} value={m.place} onChange={(place) => set({ place })} /></div>
              </div>
            )}
          </section>
          <div role="alert">
            {Object.keys(errors).length > 0 && <p className="font-medium text-red-700">{t.errCheck}</p>}
            {status === "failed" && <p className="font-medium text-red-700">{t.errFailed}</p>}
          </div>
          <button disabled={status === "sending"} className="min-h-14 w-full rounded-xl bg-[#F5B800] px-4 text-lg font-bold disabled:opacity-60">{status === "sending" ? t.sending : o.save}</button>
        </form>
      )}
    </div>
  );
}
