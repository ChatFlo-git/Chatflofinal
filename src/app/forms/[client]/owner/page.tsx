import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLang, ownerForms } from "@/content/yanthram/owner-form";
import { openNumber } from "@/lib/server/form-link";
import { formClient } from "@/lib/server/owners";
import { OwnerForm } from "./OwnerForm";

type Props = { params: Promise<{ client: string }>; searchParams: Promise<{ lang?: string; n?: string | string[] }> };

const find = (slug: string) => (Object.hasOwn(ownerForms, slug) ? ownerForms[slug] : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const form = find((await params).client);
  return form ? { title: { absolute: `Register your machine | ${form.brand}` }, description: `Machine owner registration for ${form.brand}.`, robots: { index: false, follow: false } } : {};
}

/** Public form for machine owners. `?lang=ml` opens it in that language; `n` is the number sealed into the chat button. */
export default async function OwnerFormPage({ params, searchParams }: Props) {
  const slug = (await params).client;
  const form = find(slug);
  if (!form) notFound();
  const { lang, n } = await searchParams;
  // Any problem with the link just means the form asks for the number.
  const clientId = typeof n === "string" ? await formClient(form.wabaId).catch(() => null) : null;
  const number = clientId ? openNumber(clientId, n) : null;
  const chatNumber = number ? { sealed: n as string, last4: number.slice(-4) } : null;
  return <OwnerForm slug={slug} brand={form.brand} whatsapp={form.whatsapp} privacyUrl={form.privacyUrl} mapsKey={process.env.GOOGLE_MAPS_KEY || null} chatNumber={chatNumber} initialLang={isLang(lang) ? lang : "ml"} thisYear={new Date().getFullYear()} />;
}
