"use client";

import { useId, useRef, useState } from "react";
import { mapText } from "@/content/yanthram/map";
import { MapPicker, type Place } from "../MapPicker";
import { ownerMenu } from "@/content/yanthram/owner-menu";
import {
  LANGS, LANG_NAMES, MAX_MACHINES, OLDEST_YEAR, OTHER, categories, districts, indianMobile, machines, strings, type Lang, type Strings,
} from "@/content/yanthram/owner-form";

export interface MachineState {
  key: number; category: string; typeCode: string; typeOther: string; company: string; companyOther: string; model: string; modelOther: string; year: string;
  rateHour: string; rateDay: string; rateTrip: string; operator: string; travel: string; transportCharge: string;
  place: Place | null; samePlace: boolean;
}
const blank = (key: number): MachineState => ({
  key, category: "", typeCode: "", typeOther: "", company: "", companyOther: "", model: "", modelOther: "", year: "",
  rateHour: "", rateDay: "", rateTrip: "", operator: "", travel: "", transportCharge: "", place: null, samePlace: false,
});

const box = "mt-1 block min-h-12 w-full rounded-xl border bg-white px-3 py-2 text-base text-[#161616] outline-none focus:border-[#161616] focus:ring-2 focus:ring-[#F5B800]";
const border = (err?: string) => (err ? "border-red-600" : "border-[#c9c4ba]");
const label = "block text-base font-semibold text-[#161616]";

export type Errors = Record<string, string>;

function Err({ id, text }: { id: string; text?: string }) {
  return text ? <p id={id} className="mt-1 text-sm font-medium text-red-700">{text}</p> : null;
}

function Input({ t, name, title, value, onChange, error, hint, optional, ...rest }: {
  t: Strings; name: string; title: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; optional?: boolean;
} & Pick<React.InputHTMLAttributes<HTMLInputElement>, "inputMode" | "autoComplete" | "maxLength" | "type">) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={label}>{title}{optional && <span className="font-normal text-[#524F4A]"> ({t.optional})</span>}</label>
      <input id={id} data-field={name} className={`${box} ${border(error)}`} value={value} onChange={(e) => onChange(e.target.value)} placeholder={hint} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-e` : undefined} {...rest} />
      <Err id={`${id}-e`} text={error} />
    </div>
  );
}

function Select({ t, name, title, value, onChange, error, options }: {
  t: Strings; name: string; title: string; value: string; onChange: (v: string) => void; error?: string; options: { value: string; label: string }[];
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={label}>{title}</label>
      <select id={id} data-field={name} className={`${box} ${border(error)}`} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-e` : undefined}>
        <option value="">{t.choose}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <Err id={`${id}-e`} text={error} />
    </div>
  );
}

function Choice({ name, title, value, onChange, error, options }: {
  name: string; title: string; value: string; onChange: (v: string) => void; error?: string; options: { value: string; label: string }[];
}) {
  const id = useId();
  return (
    <fieldset aria-describedby={error ? `${id}-e` : undefined}>
      <legend className={label}>{title}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {options.map((o, i) => (
          <label key={o.value} className={`flex min-h-12 cursor-pointer items-center rounded-xl border px-4 text-base focus-within:ring-2 focus-within:ring-[#161616] ${value === o.value ? "border-[#161616] bg-[#F5B800] font-semibold" : `${border(error)} bg-white`}`}>
            <input type="radio" name={id} data-field={i === 0 ? name : undefined} className="sr-only" checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
      <Err id={`${id}-e`} text={error} />
    </fieldset>
  );
}

const RATES = [["rateHour", "hour"], ["rateDay", "day"], ["rateTrip", "trip"]] as const;

function Rate({ name, title, value, onChange, error }: { name: string; title: string; value: string; onChange: (v: string) => void; error?: string }) {
  const id = useId();
  return (
    <div>
      <div className="flex items-center gap-3">
        <label htmlFor={id} className="w-2/5 shrink-0 text-base">{title}</label>
        <div className="relative flex-1">
          <span aria-hidden="true" className="absolute inset-y-0 left-3 flex items-center text-[#524F4A]">₹</span>
          <input id={id} data-field={name} inputMode="numeric" autoComplete="off" maxLength={10} className={`${box} mt-0! pl-8! ${border(error)}`} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-e` : undefined} />
        </div>
      </div>
      <Err id={`${id}-e`} text={error} />
    </div>
  );
}

function search(q: string) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return machines
    .map((m) => ({ m, hay: `${Object.values(m.name).join(" ")} ${m.alt ?? ""}`.toLowerCase() }))
    .filter(({ hay }) => words.every((w) => hay.includes(w)))
    .slice(0, 8)
    .map(({ m }) => m);
}

export function MachineFields({ t, lang, m, prefix, errors, set, thisYear, fixedType }: {
  /** When editing a saved machine: its type cannot be changed. */
  fixedType?: boolean;
  t: Strings; lang: Lang; m: MachineState; prefix: string; errors: Errors; set: (p: Partial<MachineState>) => void; thisYear: number;
}) {
  const [q, setQ] = useState("");
  const searchId = useId();
  const type = machines.find((x) => x.code === m.typeCode);
  const company = type?.companies?.find((c) => c.name === m.company);
  const results = q.trim() ? search(q) : [];
  const pick = (typeCode: string) => {
    setQ("");
    set({ typeCode, category: machines.find((x) => x.code === typeCode)?.category ?? "", typeOther: "", company: "", companyOther: "", model: "", modelOther: "" });
  };
  const e = (k: string) => errors[`${prefix}${k}`];
  const f = (k: string) => `${prefix}${k}`;
  const other = { value: OTHER, label: t.other };

  return (
    <div className="space-y-5">
      {m.typeCode ? (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#161616] px-4 py-3 text-white">
          <span className="font-semibold">{type ? type.name[lang] : t.otherMachine}</span>
          {!fixedType && <button type="button" className="min-h-10 shrink-0 rounded-lg px-3 text-sm font-semibold text-[#F5B800] underline" onClick={() => pick("")}>{t.change}</button>}
        </div>
      ) : (
        <>
          <div>
            <label htmlFor={searchId} className={label}>{t.search}</label>
            <input id={searchId} data-field={f("typeCode")} type="search" autoComplete="off" className={`${box} ${border(e("typeCode"))}`} placeholder={t.searchHint} value={q} onChange={(ev) => setQ(ev.target.value)} aria-describedby={e("typeCode") ? `${searchId}-e` : undefined} />
            <Err id={`${searchId}-e`} text={e("typeCode")} />
            {results.length > 0 && (
              <ul className="mt-2 divide-y divide-[#e6e1d6] overflow-hidden rounded-xl border border-[#c9c4ba] bg-white">
                {results.map((x) => (
                  <li key={x.code}><button type="button" className="block min-h-12 w-full px-4 py-2 text-left hover:bg-[#F7F4EE]" onClick={() => pick(x.code)}>{x.name[lang]}</button></li>
                ))}
              </ul>
            )}
            {q.trim() && results.length === 0 && <p className="mt-2 text-sm text-[#524F4A]">{t.noMatch}</p>}
          </div>
          <Select t={t} name={f("category")} title={t.category} value={m.category} onChange={(category) => (category === OTHER ? pick(OTHER) : set({ category }))}
            options={[...categories.map((c) => ({ value: c.id, label: c.name[lang] })), { value: OTHER, label: t.otherMachine }]} />
          {m.category && (
            <Select t={t} name={f("type")} title={t.type} value="" onChange={pick}
              options={[...machines.filter((x) => x.category === m.category).map((x) => ({ value: x.code, label: x.name[lang] })), { value: OTHER, label: t.otherMachine }]} />
          )}
        </>
      )}

      {m.typeCode === OTHER && !fixedType && <Input t={t} name={f("typeOther")} title={t.typeMachine} value={m.typeOther} onChange={(typeOther) => set({ typeOther })} error={e("typeOther")} maxLength={80} />}
      {type?.companies && (
        <>
          <Select t={t} name={f("company")} title={t.company} value={m.company} onChange={(v) => set({ company: v, companyOther: "", model: "", modelOther: "" })} error={e("company")}
            options={[...type.companies.map((c) => ({ value: c.name, label: c.name })), other]} />
          {m.company === OTHER && <Input t={t} name={f("companyOther")} title={t.typeCompany} value={m.companyOther} onChange={(companyOther) => set({ companyOther })} error={e("companyOther")} maxLength={60} />}
          {company && company.models.length > 0 && (
            <Select t={t} name={f("model")} title={t.model} value={m.model} onChange={(model) => set({ model, modelOther: "" })} error={e("model")}
              options={[...company.models.map((x) => ({ value: x, label: x })), other]} />
          )}
          {m.company && (!company || company.models.length === 0 || m.model === OTHER) && (
            <Input t={t} name={f("modelOther")} title={t.typeModel} value={m.modelOther} onChange={(modelOther) => set({ modelOther })} error={e("modelOther")} maxLength={60} />
          )}
        </>
      )}

      {m.typeCode && (
        <>
          <Select t={t} name={f("year")} title={t.year} value={m.year} onChange={(year) => set({ year })} error={e("year")}
            options={[{ value: "unknown", label: t.notSure }, ...Array.from({ length: thisYear - OLDEST_YEAR + 1 }, (_, i) => String(thisYear - i)).map((y) => ({ value: y, label: y }))]} />
          <fieldset>
            <legend className={label}>{t.rate}</legend>
            <div className="mt-2 space-y-2">
              {RATES.map(([k, unit]) => <Rate key={k} name={f(k)} title={t[unit]} value={m[k]} onChange={(v) => set({ [k]: v })} error={e(k)} />)}
            </div>
          </fieldset>
          <Choice name={f("operator")} title={t.operator} value={m.operator} onChange={(operator) => set({ operator })} error={e("operator")}
            options={[{ value: "yes", label: t.yes }, { value: "no", label: t.no }]} />
          <Choice name={f("travel")} title={t.travel} value={m.travel} onChange={(travel) => set({ travel })} error={e("travel")}
            options={[{ value: "district", label: t.myDistrict }, { value: "nearby", label: t.nearby }, { value: "kerala", label: t.kerala }]} />
          <Input t={t} name={f("transportCharge")} title={t.transport} optional hint={t.transportHint} value={m.transportCharge} onChange={(transportCharge) => set({ transportCharge })} maxLength={80} />
        </>
      )}
    </div>
  );
}

const rupees = (v: string) => Number(v.replace(/[₹,\s]/g, ""));

/** The errors of one machine, as wording keys. */
export function machineErrors(m: MachineState, prefix: string) {
  const e: Record<string, keyof Strings> = {};
  const need = (k: keyof MachineState) => { if (!String(m[k]).trim()) e[`${prefix}${k}`] = "errRequired"; };
  need("typeCode");
  if (!m.typeCode) return e;
  if (m.typeCode === OTHER) need("typeOther");
  const companies = machines.find((x) => x.code === m.typeCode)?.companies;
  if (companies) {
    need("company");
    if (m.company === OTHER) need("companyOther");
    const models = companies.find((c) => c.name === m.company)?.models ?? [];
    if (models.length > 0) need("model");
    if (m.company && (models.length === 0 || m.model === OTHER)) need("modelOther");
  }
  const given = RATES.filter(([k]) => m[k].trim());
  if (given.length === 0) e[`${prefix}rateHour`] = "errRate";
  for (const [k] of given) if (!(rupees(m[k]) >= 1 && rupees(m[k]) <= 1_000_000)) e[`${prefix}${k}`] = "errAmount";
  for (const k of ["year", "operator", "travel"] as const) need(k);
  return e;
}

/** What the server expects for one machine. */
export const machinePayload = (m: MachineState, place = m.place) => ({
  place,
  typeCode: m.typeCode, typeOther: m.typeOther,
  company: m.company === OTHER ? m.companyOther : m.company,
  model: m.model && m.model !== OTHER ? m.model : m.modelOther,
  year: m.year === "unknown" ? null : Number(m.year),
  ...Object.fromEntries(RATES.map(([k]) => [k, m[k].trim() ? rupees(m[k]) : null])),
  operator: m.operator === "yes", travel: m.travel, transportCharge: m.transportCharge,
});

/** Moves to the first field with an error. */
export function showFirstError(form: HTMLFormElement | null, e: Record<string, unknown>) {
  const first = [...(form?.querySelectorAll<HTMLElement>("[data-field]") ?? [])].find((el) => e[el.dataset.field ?? ""]);
  first?.focus({ preventScroll: true });
  (first?.closest("fieldset") ?? first)?.scrollIntoView({ block: "center" });
}

/** Opens the chat by itself; true when it will try. Phones only. whatsapp:// (not wa.me) so that a blocked attempt leaves the page and its button in place.
 *  Browsers allow this only for about 5 seconds after a tap, and a slow save can use those up. So it goes at once, and if the page
 *  is still here, the next tap on an empty part of it opens the chat too. `stayed` is called when WhatsApp did not open. */
export function backToChat(whatsapp: string, stayed: () => void) {
  if (!/Android|iPhone|iPad/i.test(navigator.userAgent)) return false;
  const open = () => { window.location.href = `whatsapp://send?phone=${whatsapp}`; };
  const onTap = (e: PointerEvent) => {
    if (e.target instanceof Element && e.target.closest("a, button, input, select, label")) return;
    stop();
    open();
  };
  const onLeave = () => { if (document.hidden) stop(); };
  const timers = [
    setTimeout(open, 100), // after "saved" is on the screen
    setTimeout(() => { stayed(); document.addEventListener("pointerup", onTap); }, 2000),
    setTimeout(() => stop(), 60_000),
  ];
  const stop = () => {
    timers.forEach(clearTimeout);
    document.removeEventListener("pointerup", onTap);
    document.removeEventListener("visibilitychange", onLeave);
  };
  document.addEventListener("visibilitychange", onLeave);
  return true;
}

/** The dark top with the brand and the language buttons. */
export function FormHeader({ brand, lang, setLang, children }: { brand: string; lang: Lang; setLang: (l: Lang) => void; children?: React.ReactNode }) {
  return (
    <header className="bg-[#161616] text-white">
      <div className="mx-auto max-w-xl px-4 pb-6 pt-4">
        <p className="text-lg font-bold text-[#F5B800]">{brand}</p>
        <div role="group" aria-label="Language" className="mt-3 flex flex-wrap gap-2">
          {LANGS.map((l) => (
            <button key={l} type="button" lang={l} aria-pressed={l === lang} onClick={() => setLang(l)}
              className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${l === lang ? "bg-[#F5B800] text-[#161616]" : "bg-white/10 text-white"}`}>
              {LANG_NAMES[l]}
            </button>
          ))}
        </div>
        {children}
      </div>
    </header>
  );
}

export function OwnerForm({ slug, brand, whatsapp, privacyUrl, mapsKey, chatNumber, initialLang, thisYear }: {
  /** Set when the form was opened from the chat: the number is known and is not asked. */
  chatNumber: { sealed: string; last4: string } | null;
  /** Google Maps key, or null: then the form has no map and the chat asks for the place. */
  mapsKey: string | null;
  slug: string; brand: string; whatsapp: string; privacyUrl: string; initialLang: Lang; thisYear: number;
}) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const t = strings[lang];
  const [owner, setOwner] = useState({ name: "", whatsapp: "", altPhone: "", district: "", place: "" });
  const [fromChat, setFromChat] = useState(chatNumber);
  const [list, setList] = useState<MachineState[]>([blank(0)]);
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<Record<string, keyof Strings>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "failed" | "done">("idle");
  const [returning, setReturning] = useState(false);
  const nextKey = useRef(1);
  const submissionId = useRef("");
  const formRef = useRef<HTMLFormElement>(null);

  // Errors are kept as wording keys, so they follow a change of language.
  const shown: Errors = Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, t[v]]));
  const clear = (keys: string[]) => setErrors((x) => Object.fromEntries(Object.entries(x).filter(([k]) => !keys.includes(k))));
  const setO = (p: Partial<typeof owner>) => { setOwner((x) => ({ ...x, ...p })); clear(Object.keys(p)); };
  const setM = (key: number, p: Partial<MachineState>) => {
    setList((x) => x.map((m) => (m.key === key ? { ...m, ...p } : m)));
    // "Give at least one rate" shows on the hourly box, so any rate clears it.
    const keys = Object.keys(p);
    clear([...keys, ...(keys.some((k) => k.startsWith("rate")) ? ["rateHour"] : [])].map((k) => `m${key}.${k}`));
  };

  /** "Same place as machine 1" follows machine 1, also when that one is moved later. */
  const placeOf = (m: MachineState) => (m.samePlace && m !== list[0] && list[0].place ? list[0].place : m.place);

  function validate() {
    const e: Record<string, keyof Strings> = {};
    for (const k of ["name", "district", "place"] as const) if (!owner[k].trim()) e[k] = "errRequired";
    if (!fromChat && !indianMobile(owner.whatsapp)) e.whatsapp = "errPhone";
    if (owner.altPhone.trim() && !indianMobile(owner.altPhone)) e.altPhone = "errPhone";
    for (const m of list) {
      Object.assign(e, machineErrors(m, `m${m.key}.`));
    }
    if (!consent) e.consent = "errRequired";
    return e;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) {
      showFirstError(formRef.current, e);
      return;
    }
    setStatus("sending");
    // The same id goes with every retry, so a form that did arrive is not saved twice.
    submissionId.current ||= crypto.randomUUID();
    try {
      const res = await fetch(`/api/forms/${slug}/owner`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: submissionId.current, language: lang, consent, website, ...owner, sealed: fromChat?.sealed,
          machines: list.map((m) => machinePayload(m, placeOf(m))),
        }),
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
      <FormHeader brand={brand} lang={lang} setLang={setLang}>
        {status !== "done" && (
          <>
            <h1 className="mt-5 text-2xl font-bold leading-snug">{t.title}</h1>
            <p className="mt-1 text-base text-white/85">{t.intro}</p>
          </>
        )}
      </FormHeader>

      {status === "done" ? (
        <div role="status" className="mx-auto max-w-xl px-4 pt-10">
          <h1 className="text-2xl font-bold">✅ {t.doneTitle}</h1>
          <p className="mt-3 text-lg">{t.doneText}</p>
          {returning && <p className="mt-3 text-base text-[#524F4A]">{ownerMenu[lang].returning}</p>}
          <a href={`https://wa.me/${whatsapp}`} className="mt-6 flex min-h-14 items-center justify-center rounded-xl bg-[#F5B800] px-6 text-center text-lg font-bold text-[#161616]">{t.back}</a>
        </div>
      ) : (
        <form ref={formRef} onSubmit={submit} noValidate className="mx-auto max-w-xl space-y-6 px-4 pt-6">
          <section className="space-y-5 rounded-2xl border border-[#e0dace] bg-[#fdfcf9] p-4">
            <h2 className="text-xl font-bold">{t.yourDetails}</h2>
            <Input t={t} name="name" title={t.name} value={owner.name} onChange={(name) => setO({ name })} error={shown.name} autoComplete="name" maxLength={80} />
            {fromChat ? (
              <div>
                <p className={label}>{t.whatsapp}</p>
                <div className="mt-1 flex min-h-12 items-center justify-between gap-3 rounded-xl bg-[#ece7db] px-3">
                  <span className="text-base">✅ •••••• {fromChat.last4}</span>
                  <button type="button" className="min-h-10 px-2 text-sm font-semibold underline" onClick={() => setFromChat(null)}>{t.change}</button>
                </div>
              </div>
            ) : <Input t={t} name="whatsapp" title={t.whatsapp} value={owner.whatsapp} onChange={(v) => setO({ whatsapp: v })} error={shown.whatsapp} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} />}
            <Input t={t} name="altPhone" title={t.altPhone} optional value={owner.altPhone} onChange={(altPhone) => setO({ altPhone })} error={shown.altPhone} type="tel" inputMode="tel" autoComplete="off" maxLength={20} />
            <Select t={t} name="district" title={t.district} value={owner.district} onChange={(district) => setO({ district })} error={shown.district} options={districts.map((d) => ({ value: d.id, label: d.name[lang] }))} />
            <Input t={t} name="place" title={t.place} value={owner.place} onChange={(place) => setO({ place })} error={shown.place} maxLength={80} />
          </section>

          {list.map((m, i) => (
            <section key={m.key} className="space-y-5 rounded-2xl border border-[#e0dace] bg-[#fdfcf9] p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">{t.machine}{list.length > 1 ? ` ${i + 1}` : ""}</h2>
                {list.length > 1 && <button type="button" className="min-h-10 px-2 text-sm font-semibold text-red-700 underline" onClick={() => setList((x) => x.filter((y) => y.key !== m.key))}>{t.remove}</button>}
              </div>
              <MachineFields t={t} lang={lang} m={m} prefix={`m${m.key}.`} errors={shown} set={(p) => setM(m.key, p)} thisYear={thisYear} />
              {mapsKey && m.typeCode && (
                <div>
                  <h3 className={label}>📍 {mapText[lang].title}</h3>
                  {i > 0 && list[0].place && (
                    <label className="mt-2 flex min-h-12 items-center gap-3 text-base">
                      <input type="checkbox" className="size-6 shrink-0 accent-[#161616]" checked={m.samePlace} onChange={(e) => setM(m.key, { samePlace: e.target.checked })} />
                      {mapText[lang].same}
                    </label>
                  )}
                  {!(i > 0 && m.samePlace && list[0].place) && <div className="mt-2"><MapPicker mapsKey={mapsKey} lang={lang} value={m.place} onChange={(place) => setM(m.key, { place })} /></div>}
                </div>
              )}
            </section>
          ))}
          {list.length < MAX_MACHINES && (
            <button type="button" className="min-h-12 w-full rounded-xl border-2 border-dashed border-[#161616] px-4 font-semibold" onClick={() => { const key = nextKey.current++; setList((x) => [...x, blank(key)]); }}>
              + {t.add}
            </button>
          )}

          <div>
            <label className="flex items-start gap-3 text-base">
              <input type="checkbox" data-field="consent" className="mt-1 size-6 shrink-0 accent-[#161616]" checked={consent} onChange={(e) => { setConsent(e.target.checked); clear(["consent"]); if (e.target.checked) void fetch(`/api/forms/${slug}/owner`).catch(() => {}); /* wakes the server, so that sending is quick */ }} aria-invalid={Boolean(shown.consent)} aria-describedby={shown.consent ? "consent-e" : undefined} />
              <span>{t.consent}</span>
            </label>
            <a href={privacyUrl} target="_blank" rel="noopener" className="ml-9 inline-block py-1 text-sm font-semibold underline">{t.privacy}</a>
            <Err id="consent-e" text={shown.consent} />
          </div>

          <div aria-hidden="true" className="absolute -left-[9999px]">
            <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
          </div>

          <div role="alert">
            {Object.keys(errors).length > 0 && <p className="font-medium text-red-700">{t.errCheck}</p>}
            {status === "failed" && <p className="font-medium text-red-700">{t.errFailed}</p>}
          </div>
          <button disabled={status === "sending"} className="min-h-14 w-full rounded-xl bg-[#F5B800] px-4 text-lg font-bold text-[#161616] disabled:opacity-60">
            {status === "sending" ? t.sending : t.submit}
          </button>
        </form>
      )}
    </div>
  );
}
