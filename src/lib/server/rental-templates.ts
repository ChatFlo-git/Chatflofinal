import { createTemplate, listTemplates, type NewTemplate } from "./graph";
import { jobTemplates } from "./jobs";
import { ownerTemplates } from "./owners";

// Every message a rental client needs Meta's approval for. All other messages answer
// someone who wrote in the last 24 hours and need none.
export const rentalTemplates: NewTemplate[] = [...ownerTemplates, ...jobTemplates];

/** Sends the ones Meta does not have yet, so pressing the button twice does no harm. */
export async function submitRentalTemplates(wabaId: string, token: string) {
  const there = await listTemplates(wabaId, token);
  const results: { name: string; language: string; ok: boolean; status?: string; error?: string }[] = [];
  for (const t of rentalTemplates) {
    const old = there.find((x) => x.name === t.name && x.language === t.language);
    if (old) {
      results.push({ name: t.name, language: t.language, ok: old.status !== "REJECTED", status: old.status, ...(old.status === "REJECTED" ? { error: "REJECTED" } : {}) });
      continue;
    }
    try {
      const r = await createTemplate(wabaId, token, t);
      results.push({ name: t.name, language: t.language, ok: true, status: r.status });
    } catch (e) {
      results.push({ name: t.name, language: t.language, ok: false, error: (e as Error).message });
    }
  }
  return results;
}
