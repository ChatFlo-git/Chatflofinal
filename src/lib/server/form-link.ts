import { decrypt, encrypt } from "./crypto";

// The registration button in the chat carries the owner's own number, sealed, so the form
// does not ask for it and it cannot be mistyped. The address bar never shows the number, and
// the page shows only its last digits: people forward links.

const DAY = 24 * 3600 * 1000;
/** "owner-manage" opens the calendar and the edit page, which change saved machines; a registration link must not. */
type Kind = "owner-form" | "owner-manage";

export const sealNumber = (clientId: number, waId: string, kind: Kind = "owner-form") => encrypt([kind, clientId, waId, Date.now()].join("|"));

/** The number inside the link, or null when it is missing, changed, too old or for another client. */
export function openNumber(clientId: number, sealed: unknown, maxAge = DAY, wanted: Kind = "owner-form"): string | null {
  if (typeof sealed !== "string" || !sealed || sealed.length > 400) return null;
  try {
    const [kind, client, waId, at] = decrypt(sealed).split("|");
    return kind === wanted && Number(client) === clientId && /^91[6-9]\d{9}$/.test(waId) && Date.now() - Number(at) < maxAge ? waId : null;
  } catch {
    return null;
  }
}
