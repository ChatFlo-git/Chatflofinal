import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/server/auth";
import { listTemplates, type Template } from "@/lib/server/graph";
import { rentalTemplates } from "@/lib/server/rental-templates";
import { getClient, getClientToken } from "@/lib/server/tenants";
import { isLang, LANG_NAMES, ownerForms } from "@/content/yanthram/owner-form";
import { RentalTemplatesButton } from "../../../ui";

export const dynamic = "force-dynamic";

const ABOUT: Record<string, { title: string; when: string }> = {
  owner_approved: { title: "Owner is approved", when: "Sent to the owner when you click Approve." },
  job_offer: { title: "New job for an owner", when: "Sent to all owners nearby when a customer needs a machine." },
  machine_chosen: { title: "Your machine was chosen", when: "Sent to the owner when the customer chooses their machine." },
  machines_ready: { title: "Machines are available", when: "Sent to the customer when an owner is available." },
  owners_to_call: { title: "Owners to call", when: "Sent to you, 5 minutes after a request, with the owners who have not answered." },
};
const STATUS: Record<string, string> = { APPROVED: "✅ Approved", PENDING: "⏳ Meta is checking", REJECTED: "❌ Rejected", PAUSED: "Paused by Meta", DISABLED: "Disabled by Meta" };

export default async function TemplatesPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const id = Number((await params).id);
  const client = Number.isInteger(id) ? await getClient(id) : null;
  if (!client || !Object.values(ownerForms).some((f) => f.wabaId === client.waba_id)) notFound();
  let there: Template[] = [];
  let problem: string | null = null;
  try {
    there = await listTemplates(client.waba_id, await getClientToken(id));
  } catch (e) {
    problem = (e as Error).message;
  }
  const at = (name: string, language: string) => there.find((t) => t.name === name && t.language === language);
  const names = [...new Set(rentalTemplates.map((t) => t.name))];

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/admin/clients/${id}`} className="text-sm text-brand-700 hover:underline">← {client.name}</Link>
        <h1 className="mt-2 text-3xl font-bold text-ink-900">Messages for approval</h1>
        <p className="mt-1 mb-4 text-sm text-ink-600">
          These are used only when a person last wrote to you more than 24 hours ago. All other messages, such as the language menu, need no approval. Check the wording first: changing it later means a new approval. The numbers in brackets are filled in when a message is sent.
        </p>
        {problem
          ? <p className="rounded-xl bg-red-50 p-4 text-red-800">Could not read the templates from Meta: {problem}</p>
          : <RentalTemplatesButton clientId={id} missing={rentalTemplates.filter((t) => !at(t.name, t.language)).length} />}
      </div>
      {names.map((name) => (
        <section key={name} className="rounded-2xl border border-ink-200 p-5">
          <h2 className="text-lg font-bold text-ink-900">{ABOUT[name]?.title ?? name}</h2>
          <p className="text-sm text-ink-600">{ABOUT[name]?.when} <span className="font-mono text-xs">{name}</span></p>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {rentalTemplates.filter((t) => t.name === name).map((t) => {
              const meta = at(t.name, t.language);
              const buttons = t.components.find((c) => c.type === "BUTTONS")?.buttons ?? [];
              return (
                <li key={t.language} className="rounded-lg bg-ink-100 p-3 text-sm text-ink-800">
                  <p className="mb-2 flex justify-between gap-2 font-semibold">
                    <span>{isLang(t.language) ? LANG_NAMES[t.language] : t.language}</span>
                    <span>{meta ? STATUS[meta.status] ?? meta.status : "Not sent yet"}</span>
                  </p>
                  <p lang={t.language} className="whitespace-pre-line">{t.components.find((c) => c.type === "BODY")?.text}</p>
                  {buttons.length > 0 && <p lang={t.language} className="mt-2 font-semibold">{buttons.map((b) => `[ ${b.text} ]`).join("  ")}</p>}
                  {meta?.status === "REJECTED" && <p className="mt-2 font-semibold text-red-700">Reason: {meta.rejected_reason ?? "not given"}</p>}
                  {meta && meta.category !== t.category && <p className="mt-2 text-red-700">Meta changed the type to {meta.category.toLowerCase()}, which costs more.</p>}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
