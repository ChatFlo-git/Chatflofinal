import { sql } from "./db";
import { send, type OutgoingMessage } from "./messaging";
import { sealNumber } from "./form-link";
import { nextOwnerQuestion, ownerPlace } from "./owner-setup";
import { isMissingTable } from "./owners";
import { isLang, ownerForms, type Lang } from "@/content/yanthram/owner-form";
import { asksForDeletion, asksForLanguage, chat, intendedRole, isGreeting, languageMenu, namedLanguage, switchesRole, type Role } from "@/content/yanthram/chat";
import { site } from "@/content/site";

// Opening menu for rental clients on WhatsApp: language → customer or owner →
// what to send us, or the registration form. After that a person takes over in /admin.

// Menus without a single tap. Only there so that two robots cannot answer each other for ever.
const MAX_ASKS = 30;
const DAY = 24 * 3600 * 1000;

interface Incoming {
  clientId: number;
  wabaId: string;
  phoneNumberId: string;
  from: string;
  contactId: number;
  type: string;
  text: string | null;
  /** id of the list row or button they tapped. */
  replyId: string | null;
  /** The place they sent, if this message is a location. */
  pin: { latitude: number; longitude: number } | null;
  optedOut: boolean;
  previousInbound: Date | null;
}
interface State {
  language: Lang | null;
  role: Role | null;
}

/** Returns true when it dealt with the message; otherwise the client's own auto-replies run. */
export async function handleRentalChat(m: Incoming): Promise<boolean> {
  const slug = Object.keys(ownerForms).find((s) => ownerForms[s].wabaId === m.wabaId);
  if (!slug || m.type === "reaction" || m.type === "unsupported" || m.type === "system") return false;
  try {
    return await step(m, slug);
  } catch (e) {
    if (isMissingTable(e)) {
      console.error("[rental-chat] database tables missing: run db/schema.sql");
      return false;
    }
    // A menu that could not be sent must not stop the rest of the webhook.
    console.error("[rental-chat] failed", (e as Error).message);
    return true;
  }
}

async function step(m: Incoming, slug: string): Promise<boolean> {
  const text = (m.text ?? "").trim().toLowerCase();
  if (asksForDeletion(text)) return false;
  const [tap, value] = (m.replyId ?? "").split(":");
  const greeting = isGreeting(text);
  const startOver = !m.previousInbound || Date.now() - m.previousInbound.getTime() > DAY;

  // "ok" or "thanks" right after STOP must not start the menu again.
  if (m.optedOut && !greeting && !m.replyId && !asksForLanguage(text) && !namedLanguage(text) && !intendedRole(text)) return false;

  await sql`INSERT INTO rental.chat_state (contact_id, client_id) VALUES (${m.contactId}, ${m.clientId}) ON CONFLICT (contact_id) DO NOTHING`;
  const [before] = await sql<State[]>`SELECT language, role FROM rental.chat_state WHERE contact_id = ${m.contactId}`;
  const say = (message: OutgoingMessage) => send({ clientId: m.clientId, phoneNumberId: m.phoneNumberId, to: m.from, message, sentBy: "auto_reply" });

  if (asksForLanguage(text)) {
    await say(languageMessage());
    return true;
  }

  const language = tap === "lang" && isLang(value) ? value : namedLanguage(text);
  const tappedRole: Role | null = tap === "role" && (value === "customer" || value === "owner") ? value : null;
  const typedRole = before.role ? switchesRole(text) : intendedRole(text);
  const wanted = tappedRole ?? (language ? null : typedRole);
  const now: State = { language: language ?? before.language, role: wanted ?? before.role };
  if (now.language !== before.language || now.role !== before.role) {
    await sql`
      UPDATE rental.chat_state SET language = ${now.language}, role = ${now.role}, asks = 0, asked_at = NULL, updated_at = now()
      WHERE contact_id = ${m.contactId}`;
  }

  if (!now.language) {
    if (await mayAsk(m.contactId, startOver)) await say(languageMessage());
    return true;
  }
  if (!now.role) {
    if (language || (await mayAsk(m.contactId, startOver))) await say(roleMessage(now.language));
    return true;
  }
  // An owner telling us where a machine is kept.
  if (now.role === "owner" && (m.pin || tap === "place")) {
    const answer = await ownerPlace(m.clientId, m.from, now.language, m.pin, tap === "place" ? value : null);
    if (answer) {
      await say(answer);
      return true;
    }
  }
  // Both known. A tap, a change, a menu word or a website text gets the next step.
  if (language || tappedRole || now.role !== before.role || typedRole) {
    if (now.role === "customer") {
      await say({ type: "text", text: chat[now.language].customer });
    } else {
      // "register" always opens the form, so another machine can be added; otherwise finish what is missing first.
      const unfinished = typedRole ? null : await nextOwnerQuestion(m.clientId, m.from, now.language);
      await say(unfinished ?? (await ownerMessage(m, slug, now.language)));
    }
    return true;
  }
  // Anything else gets the two buttons again, except in the middle of a conversation.
  if (!greeting) {
    const [last] = await sql<{ person: boolean; asked: boolean; thanked: boolean }[]>`
      SELECT COALESCE(bool_or(sent_by = 'dashboard' AND created_at > now() - interval '30 minutes'), false) AS person,
             COALESCE((array_agg(body ORDER BY created_at DESC, id DESC))[1] = ${chat[now.language].customer}, false) AS asked,
             COALESCE((array_agg(body ORDER BY created_at DESC, id DESC))[1] = ${chat[now.language].customerReceived}
               AND max(created_at) > now() - interval '5 minutes', false) AS thanked
      FROM messages WHERE contact_id = ${m.contactId} AND direction = 'out' AND status <> 'failed' AND created_at > now() - interval '24 hours'`;
    if (last.person) return false; // someone is answering them from /admin
    if (last.asked) {
      if (await mayAsk(m.contactId, startOver)) await say({ type: "text", text: chat[now.language].customerReceived });
      return true;
    }
    if (last.thanked) return false; // still sending details
  }
  const unfinished = now.role === "owner" && !greeting ? await nextOwnerQuestion(m.clientId, m.from, now.language) : null;
  if (await mayAsk(m.contactId, startOver)) await say(unfinished ?? roleMessage(now.language));
  return true;
}

/** At most MAX_ASKS in a row, and once when several messages arrive together. */
async function mayAsk(contactId: number, startOver: boolean) {
  const rows = await sql`
    UPDATE rental.chat_state SET asks = CASE WHEN ${startOver} THEN 1 ELSE asks + 1 END, asked_at = now(), updated_at = now()
    WHERE contact_id = ${contactId} AND (${startOver} OR asks < ${MAX_ASKS})
      AND (asked_at IS NULL OR asked_at < now() - interval '10 seconds')
    RETURNING contact_id`;
  return rows.length > 0;
}

function languageMessage(): OutgoingMessage {
  return {
    type: "interactive",
    summary: `${languageMenu.header}\n${languageMenu.body}`,
    interactive: {
      type: "list",
      header: { type: "text", text: languageMenu.header },
      body: { text: languageMenu.body },
      action: {
        button: languageMenu.button,
        sections: [{ title: "Language", rows: languageMenu.rows.map((r) => ({ id: `lang:${r.lang}`, title: r.title })) }],
      },
    },
  };
}

function roleMessage(lang: Lang): OutgoingMessage {
  const t = chat[lang];
  return {
    type: "interactive",
    summary: `${t.roleQuestion}\n[${t.needMachine}] [${t.ownMachine}]`,
    interactive: {
      type: "button",
      body: { text: t.roleQuestion },
      action: {
        buttons: [
          { type: "reply", reply: { id: "role:customer", title: t.needMachine } },
          { type: "reply", reply: { id: "role:owner", title: t.ownMachine } },
        ],
      },
    },
  };
}

async function ownerMessage(m: Incoming, slug: string, lang: Lang): Promise<OutgoingMessage> {
  const t = chat[lang];
  const [registered] = await sql`SELECT 1 FROM rental.machine_owners WHERE client_id = ${m.clientId} AND wa_id = ${m.from}`;
  const body = registered ? t.ownerRegistered : t.owner;
  return {
    type: "interactive",
    summary: `${body}\n[${t.ownerButton}]`,
    interactive: {
      type: "cta_url",
      body: { text: body },
      action: { name: "cta_url", parameters: { display_text: t.ownerButton, url: `${site.url}/forms/${slug}/owner?lang=${lang}&n=${encodeURIComponent(sealNumber(m.clientId, m.from))}` } },
    },
  };
}
