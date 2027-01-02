"use client";

import { useEffect, useId, useRef, useState } from "react";
import { mapText } from "@/content/yanthram/map";
import type { Lang } from "@/content/yanthram/owner-form";

// Choosing a place on Google Maps: the pin stays in the middle and the map moves under it.
// Without GOOGLE_MAPS_KEY the forms do not show this at all, and the chat asks for the place.

export interface Place { lat: number; lng: number }

/** The small part of Google's library used here. */
interface GoogleMap {
  setCenter(p: Place): void;
  panTo(p: Place): void;
  setZoom(z: number): void;
  getZoom(): number | undefined;
  getCenter(): { lat(): number; lng(): number } | undefined;
  addListener(event: string, run: (e: { latLng?: { lat(): number; lng(): number } }) => void): void;
}
interface Prediction {
  text: { toString(): string };
  toPlace(): { location?: { lat(): number; lng(): number } | null; fetchFields(o: { fields: string[] }): Promise<unknown> };
}
interface Places {
  AutocompleteSessionToken: new () => object;
  AutocompleteSuggestion: { fetchAutocompleteSuggestions(r: Record<string, unknown>): Promise<{ suggestions: { placePrediction: Prediction | null }[] }> };
}
interface Maps {
  Map: new (el: HTMLElement, o: Record<string, unknown>) => GoogleMap;
}
type Win = Window & { google?: { maps?: { importLibrary(name: string): Promise<unknown> } }; gm_authFailure?: () => void; yanthramMapReady?: () => void };

const KERALA = { center: { lat: 10.5, lng: 76.3 }, zoom: 7, area: { west: 74.5, south: 8, east: 77.8, north: 13 } };
const EXACT = 14; // zoomed out further than this, the middle of the map is not a place

let loading: Promise<void> | null = null;
const refused = new Set<() => void>();
/** Loads Google's script once per page. */
function load(key: string, lang: Lang) {
  loading ??= new Promise<void>((ready, failed) => {
    const w = window as Win;
    w.yanthramMapReady = () => ready();
    // Google calls this when the key is wrong, not allowed here, or has no billing.
    w.gm_authFailure = () => { refused.forEach((f) => f()); failed(new Error("key refused")); };
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?${new URLSearchParams({ key, loading: "async", callback: "yanthramMapReady", v: "quarterly", region: "IN", language: lang, auth_referrer_policy: "origin" })}`;
    s.async = true;
    s.referrerPolicy = "strict-origin"; // the site name for the key check, never the private link in the address
    s.onerror = () => { loading = null; s.remove(); failed(new Error("not loaded")); };
    document.head.append(s);
  });
  return loading;
}

export function MapPicker({ mapsKey, lang, value, onChange }: { mapsKey: string; lang: Lang; value: Place | null; onChange: (p: Place | null) => void }) {
  const t = mapText[lang];
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<GoogleMap | null>(null);
  const places = useRef<Places | null>(null);
  const token = useRef<object | null>(null);
  const moved = useRef(false); // only a place they chose counts, not where the map happened to start
  const start = useRef(value);
  const change = useRef(onChange);
  const startLang = useRef(lang);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [note, setNote] = useState<"finding" | "notFound" | "zoom" | null>(null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Prediction[]>([]);
  const searchId = useId();

  useEffect(() => { change.current = onChange; });

  useEffect(() => {
    let gone = false;
    const fail = () => { if (!gone) { change.current(start.current); setState("failed"); } };
    refused.add(fail);
    (async () => {
      await load(mapsKey, startLang.current);
      const g = (window as Win).google!.maps!;
      const [maps, lib] = (await Promise.all([g.importLibrary("maps"), g.importLibrary("places")])) as [Maps, Places];
      if (gone || !box.current) return;
      places.current = lib;
      const m = new maps.Map(box.current, {
        center: start.current ?? KERALA.center, zoom: start.current ? 16 : KERALA.zoom,
        disableDefaultUI: true, zoomControl: true, clickableIcons: false, gestureHandling: "greedy",
      });
      map.current = m;
      m.addListener("dragstart", () => { moved.current = true; });
      m.addListener("click", (e) => { if (e.latLng) go({ lat: e.latLng.lat(), lng: e.latLng.lng() }); });
      m.addListener("idle", () => {
        const c = m.getCenter();
        if (!moved.current || !c) return;
        const inIndia = c.lat() >= 6 && c.lat() <= 38 && c.lng() >= 68 && c.lng() <= 98; // the server takes nothing else
        const exact = inIndia && (m.getZoom() ?? 0) >= EXACT;
        change.current(exact ? { lat: c.lat(), lng: c.lng() } : null);
        setNote((n) => (exact ? null : n === "finding" ? n : "zoom"));
      });
      setState("ready");
    })().catch(fail);
    return () => { gone = true; refused.delete(fail); };
  }, [mapsKey]);

  function go(p: Place) {
    const m = map.current;
    if (!m) return;
    moved.current = true;
    m.setCenter(p);
    if ((m.getZoom() ?? 0) < 16) m.setZoom(16);
  }

  // A new search after a short pause in typing.
  useEffect(() => {
    const text = q.trim();
    if (text.length < 3 || !places.current) return;
    let old = false;
    const wait = setTimeout(async () => {
      const lib = places.current!;
      token.current ??= new lib.AutocompleteSessionToken();
      try {
        const r = await lib.AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: text, includedRegionCodes: ["in"], locationBias: KERALA.area, language: lang, sessionToken: token.current });
        if (!old) setFound(r.suggestions.flatMap((s) => s.placePrediction ?? []).slice(0, 5));
      } catch {
        if (!old) setFound([]);
      }
    }, 400);
    return () => { old = true; clearTimeout(wait); };
  }, [q, lang]);

  async function choose(p: Prediction) {
    setQ("");
    setFound([]);
    token.current = null; // a search ends with the place that was chosen
    try {
      const place = p.toPlace();
      await place.fetchFields({ fields: ["location"] });
      if (place.location) go({ lat: place.location.lat(), lng: place.location.lng() });
    } catch {
      setNote("notFound");
    }
  }

  function here() {
    if (!navigator.geolocation) return setNote("notFound");
    setNote("finding");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setNote(null); go({ lat: coords.latitude, lng: coords.longitude }); },
      () => setNote("notFound"),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  if (state === "failed") return <p className="text-base text-[#524F4A]">{t.noMap}</p>;
  return (
    <div className="space-y-3">
      <button type="button" disabled={state !== "ready"} onClick={here} className="min-h-12 w-full rounded-xl border border-[#161616] bg-white px-4 text-base font-semibold disabled:opacity-50">📍 {note === "finding" ? t.finding : t.mine}</button>
      <div>
        <label htmlFor={searchId} className="sr-only">{t.search}</label>
        <input id={searchId} type="search" autoComplete="off" maxLength={80} disabled={state !== "ready"} value={q} onChange={(e) => { setQ(e.target.value); if (e.target.value.trim().length < 3) setFound([]); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (found[0]) void choose(found[0]); } }}
          placeholder={`🔍 ${t.search}`} className="block min-h-12 w-full rounded-xl border border-[#c9c4ba] bg-white px-3 py-2 text-base outline-none focus:border-[#161616] focus:ring-2 focus:ring-[#F5B800]" />
        {found.length > 0 && (
          <ul className="mt-2 divide-y divide-[#e6e1d6] overflow-hidden rounded-xl border border-[#c9c4ba] bg-white">
            {found.map((p, i) => <li key={i}><button type="button" className="block min-h-12 w-full px-4 py-2 text-left" onClick={() => void choose(p)}>{p.text.toString()}</button></li>)}
          </ul>
        )}
      </div>
      <div className="relative h-72 overflow-hidden rounded-xl border border-[#c9c4ba] bg-[#e6e1d6]">
        <div ref={box} className="absolute inset-0" />
        {state === "ready" && <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full text-4xl leading-none">📍</span>}
      </div>
      <p role="status" className="text-sm font-medium">
        {value ? <span className="text-[#14532d]">✅ {t.done}</span> : note === "notFound" ? <span className="text-red-700">{t.notFound}</span> : note === "zoom" ? <span className="text-red-700">{t.zoom}</span> : <span className="text-[#524F4A]">{t.move} {t.later}</span>}
      </p>
    </div>
  );
}
