import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLang, ownerForms, type Lang } from "@/content/yanthram/owner-form";
import { openNumber } from "@/lib/server/form-link";
import { formClient } from "@/lib/server/owners";

export type ManageProps = { params: Promise<{ client: string }>; searchParams: Promise<{ lang?: string; n?: string | string[]; m?: string | string[] }> };

export const manageMetadata = { title: { absolute: "Your machines | Yanthram" }, robots: { index: false, follow: false }, referrer: "strict-origin" } satisfies Metadata;

/** Who a calendar or edit link belongs to. `waId` is null when the link is wrong or older than a day. */
export async function openManageLink({ params, searchParams }: ManageProps) {
  const slug = (await params).client;
  const form = Object.hasOwn(ownerForms, slug) ? ownerForms[slug] : null;
  if (!form) notFound();
  const { lang, n, m } = await searchParams;
  const clientId = typeof n === "string" ? await formClient(form.wabaId) : null;
  const waId = clientId ? openNumber(clientId, n, undefined, "owner-manage") : null;
  return { slug, form, clientId, waId, sealed: String(n), machineId: Number(m), lang: (isLang(lang) ? lang : "ml") as Lang };
}
