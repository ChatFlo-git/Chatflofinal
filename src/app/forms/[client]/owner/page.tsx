import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLang, ownerForms } from "@/content/yanthram/owner-form";
import { OwnerForm } from "./OwnerForm";

type Props = { params: Promise<{ client: string }>; searchParams: Promise<{ lang?: string }> };

const find = (slug: string) => (Object.hasOwn(ownerForms, slug) ? ownerForms[slug] : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const form = find((await params).client);
  return form ? { title: { absolute: `Register your machine | ${form.brand}` }, description: `Machine owner registration for ${form.brand}.`, robots: { index: false, follow: false } } : {};
}

/** Public form for machine owners. `?lang=ml` opens it in that language. */
export default async function OwnerFormPage({ params, searchParams }: Props) {
  const slug = (await params).client;
  const form = find(slug);
  if (!form) notFound();
  const { lang } = await searchParams;
  return <OwnerForm slug={slug} brand={form.brand} whatsapp={form.whatsapp} privacyUrl={form.privacyUrl} initialLang={isLang(lang) ? lang : "ml"} thisYear={new Date().getFullYear()} />;
}
