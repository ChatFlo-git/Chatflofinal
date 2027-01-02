import { sql } from "./db";
import { start } from "workflow/api";
import { send, type OutgoingMessage } from "./messaging";
import { sealNumber } from "./form-link";
import { bookingStep, firstAfterResult, openBookingQuestion, startBooking } from "./booking";
import { answerJob, listAgain, openJobQuestion, openRequest, pickMachine, runDue } from "./jobs";
import { ownerAction, ownerMenu } from "./owner-menu";
import { movedPlace, nextOwnerQuestion, orNothing, ownerPlace } from "./owner-setup";
import { isMissingTable } from "./owners";
import { isLang, ownerForms, type Lang } from "@/content/yanthram/owner-form";
import { asksForDeletion, asksForLanguage, chat, intendedRole, isGreeting, languageMenu, namedLanguage, numberedLanguage, switchesRole, type Role } from "@/content/yanthram/chat";
import { machinesAskedFor } from "@/content/yanthram/booking";
import { site } from "@/content/site";
import { waitForOwners } from "@/workflows/wait-for-owners";

// Opening menu for rental clients on WhatsApp: language → customer or owner →
// the booking steps (booking.ts), or the registration form and the owner's machines
// (owner-setup.ts). After that a person takes over in /admin.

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
    const done = await step(m, slug);
    await runDue(m.clientId);
    return done;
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

  // "Is your machine free?" can reach an owner who never chatted, so this comes before the language and role.
  const job = tap === "job" ? /^(yes|no)-(\d{1,15})$/.exec(value) : null;
  if (job) {
    const r = await answerJob(m.clientId, Number(job[2]), job[1] === "yes", m.from);
    if (r) {
      await sql`UPDATE rental.chat_state SET language = COALESCE(language, ${r.lang}), role = COALESCE(role, 'owner'), updated_at = now() WHERE contact_id = ${m.contactId}`;
      await say(r.message);
      await r.update();
      return true;
    }
  }

  if (asksForLanguage(text) || (tap === "lang" && value === "menu")) {
    await askLanguage(say, !before.language);
    return true;
  }

  if (tap === "lang" && value === "more") {
    await say(otherLanguagesMessage()); // a button in messages sent before 2 January 2027
    return true;
  }

  const numbered = m.replyId ? null : numberedLanguage(text);
  const language = tap === "lang" && isLang(value) ? value : namedLanguage(text) ?? (numbered && (await languageWasAsked(m.contactId)) ? numbered : null);
  const tappedRole: Role | null = tap === "role" && (value === "customer" || value === "owner") ? value : null;
  const askedFor = m.replyId ? [] : machinesAskedFor(text); // the website's "I need a JCB"
  const typedRole = askedFor.length ? "customer" : before.role ? switchesRole(text) : intendedRole(text);
  const wanted = tappedRole ?? (language ? null : typedRole);
  const now: State = { language: language ?? before.language, role: wanted ?? before.role };
  if (now.language !== before.language || now.role !== before.role) {
    await sql`
      UPDATE rental.chat_state SET language = ${now.language}, role = ${now.role}, asks = 0, asked_at = NULL, updated_at = now()
      WHERE contact_id = ${m.contactId}`;
  }

  // They went on to something else, so a pin sent later is not the new place of a machine.
  if (greeting || wanted) await orNothing(sql`UPDATE rental.chat_state SET moving_machine_id = NULL WHERE contact_id = ${m.contactId} AND moving_machine_id IS NOT NULL`);

  // Started before the language question, so a machine named in the first message is not lost.
  if (wanted === "customer") await startBooking(m.clientId, m.contactId, askedFor, text);

  if (!now.language) {
    if (await mayAsk(m.contactId, startOver)) await askLanguage(say, true);
    return true;
  }
  const who = { clientId: m.clientId, contactId: m.contactId, waId: m.from, slug, lang: now.language };
  // A registered owner's own menu, for everyone else the two choices.
  const mainMenu = async () => (await ownerMenu(who)) ?? roleMessage(who.lang);
  // busy, free and hold are buttons in messages sent before the calendar.
  if (tap === "own" || tap === "busy" || tap === "free" || tap === "hold") {
    for (const message of (await ownerAction(who, tap === "own" ? value : "calendar")) ?? [await mainMenu()]) await say(message);
    return true;
  }
  if (tap === "form") {
    await say(await ownerMessage(m, slug, now.language));
    return true;
  }
  if (!now.role) {
    if (language || (await mayAsk(m.contactId, startOver))) await say(await mainMenu());
    return true;
  }
  // An owner telling us where a machine is kept.
  if (now.role === "owner" && (m.pin || tap === "place")) {
    const moved = m.pin ? await movedPlace(m.clientId, m.contactId, m.from, now.language, m.pin) : null;
    const answer = moved ?? (await ownerPlace(m.clientId, m.from, now.language, m.pin, tap === "place" ? value : null));
    if (answer) {
      await say(answer);
      return true;
    }
  }
  // A customer choosing one of the machines shown.
  const pick = tap === "pick" ? /^(\d{1,15})-(\d{1,15})$/.exec(value) : null;
  if (pick) {
    const answer = await pickMachine(m.clientId, m.contactId, Number(pick[1]), Number(pick[2]), now.language);
    if (answer) {
      for (const message of answer) await say(message);
      return true;
    }
  }
  if (tap === "list" && /^\d{1,15}$/.test(value)) {
    const answer = await listAgain(m.clientId, m.contactId, Number(value), now.language);
    if (answer) {
      for (const message of answer) await say(message);
      return true;
    }
  }
  /** Sends the answer of a booking step; with the last one, all owners nearby are asked. */
  const sendStep = async (answer: NonNullable<Awaited<ReturnType<typeof bookingStep>>>) => {
    for (const message of answer.messages) await say(message);
    if (!answer.completed) return;
    const { first, ask } = await openRequest(m.clientId, answer.completed, now.language!);
    for (const message of first) await say(message);
    if (!ask) return;
    await ask();
    // Without the timer, runDue does its work at the next message or visit to /admin.
    await start(waitForOwners, [m.clientId, answer.completed]).catch((e) => console.error("[rental-chat] timer not started", (e as Error).message));
  };
  // A customer's tap or pin. What they type is looked at further down, after checking nobody is chatting with them.
  const booked = () => bookingStep(m.clientId, m.contactId, now.language!, { tap, value: value ?? "", pin: m.pin, text: m.replyId ? "" : (m.text ?? "") });
  if (now.role === "customer" && (m.pin || tap === "mc" || tap === "day")) {
    const answer = await booked();
    if (answer) {
      await sendStep(answer);
      return true;
    }
  }
  // Both known. A chosen language, a tap, a menu word or a website text gets the next step.
  if (language || wanted) {
    const open = now.role === "customer" ? await openBookingQuestion(m.contactId, now.language) : typedRole === "owner" && !language ? null : await openOwnerQuestion(m, now.language);
    if (wanted === "customer") {
      await say(open ?? { type: "text", text: chat[now.language].customer });
    } else if (wanted === "owner") {
      // "register" always opens the form, so another machine can be added; the button shows their menu if they have machines.
      await say(open ?? (tappedRole ? await ownerMenu(who) : null) ?? (await ownerMessage(m, slug, now.language)));
    } else {
      // Only the language changed. Someone new who came to register goes straight on.
      const goOn = !before.language && now.role === "owner" && !(await ownerMenu(who));
      await say(open ?? (goOn ? await ownerMessage(m, slug, now.language) : await mainMenu()));
    }
    return true;
  }
  // Anything else gets the menu again, except in the middle of a conversation.
  if (!greeting) {
    const [last] = await sql<{ person: boolean; asked: boolean; thanked: boolean }[]>`
      SELECT COALESCE(bool_or(sent_by = 'dashboard' AND created_at > now() - interval '30 minutes'), false) AS person,
             COALESCE((array_agg(body ORDER BY created_at DESC, id DESC))[1] = ${chat[now.language].customer}, false) AS asked,
             COALESCE((array_agg(body ORDER BY created_at DESC, id DESC))[1] = ${chat[now.language].customerReceived}
               AND max(created_at) > now() - interval '5 minutes', false) AS thanked
      FROM messages WHERE contact_id = ${m.contactId} AND direction = 'out' AND status <> 'failed' AND created_at > now() - interval '24 hours'`;
    if (last.person) return false; // someone is answering them from /admin
    const answer = now.role === "customer" ? await booked() : null;
    if (answer) {
      if (answer.moved || (await mayAsk(m.contactId, startOver))) await sendStep(answer);
      return true;
    }
    if (last.asked || (now.role === "customer" && (await firstAfterResult(m.contactId)))) {
      if (await mayAsk(m.contactId, startOver)) await say({ type: "text", text: chat[now.language].customerReceived });
      return true;
    }
    if (last.thanked) return false; // still sending details
  }
  const unfinished = now.role === "owner" && !greeting ? await openOwnerQuestion(m, now.language) : null;
  if (await mayAsk(m.contactId, startOver)) await say(unfinished ?? (await mainMenu()));
  return true;
}

/** What this owner still has to answer: a job first, then where a machine is kept. */
const openOwnerQuestion = async (m: Incoming, lang: Lang) =>
  (await openJobQuestion(m.clientId, m.from, lang)) ?? (await nextOwnerQuestion(m.clientId, m.from, lang));

/** At most MAX_ASKS in a row, and once when several messages arrive together. */
async function mayAsk(contactId: number, startOver: boolean) {
  const rows = await sql`
    UPDATE rental.chat_state SET asks = CASE WHEN ${startOver} THEN 1 ELSE asks + 1 END, asked_at = now(), updated_at = now()
    WHERE contact_id = ${contactId} AND (${startOver} OR asks < ${MAX_ASKS})
      AND (asked_at IS NULL OR asked_at < now() - interval '10 seconds')
    RETURNING contact_id`;
  return rows.length > 0;
}

/** A number means a language only when the language menu was the last thing we sent. */
async function languageWasAsked(contactId: number) {
  const [last] = await sql<{ body: string | null }[]>`
    SELECT body FROM messages WHERE contact_id = ${contactId} AND direction = 'out' AND status <> 'failed' ORDER BY created_at DESC, id DESC LIMIT 1`;
  return !!last?.body && (last.body.includes(languageMenu.body) || last.body.includes(languageMenu.second));
}

const languageButtons = (rows: typeof languageMenu.rows) => ({ buttons: rows.map((r) => ({ type: "reply", reply: { id: `lang:${r.lang}`, title: r.title } })) });

/** `welcome` for someone new; otherwise they asked to change the language. */
function languageMessage(welcome: boolean): OutgoingMessage {
  const list = languageMenu.rows.map((r, n) => `${n + 1}️⃣ ${r.title}${r.english ? ` (${r.english})` : ""}`).join("\n");
  const body = [welcome ? languageMenu.welcome : languageMenu.change, languageMenu.body, list, languageMenu.tap].join("\n\n");
  return {
    type: "interactive",
    summary: body,
    interactive: {
      type: "button",
      body: { text: body },
      footer: { text: languageMenu.later },
      action: languageButtons(languageMenu.rows.slice(0, 3)),
    },
  };
}

/** The buttons that do not fit under the first message. */
const otherLanguagesMessage = (): OutgoingMessage => ({
  type: "interactive",
  summary: `${languageMenu.second}\n${languageMenu.rows.slice(3).map((r) => `[${r.title}]`).join(" ")}`,
  interactive: { type: "button", body: { text: languageMenu.second }, action: languageButtons(languageMenu.rows.slice(3)) },
});

/** Both messages. The pause helps them arrive in this order: WhatsApp does not promise it. */
async function askLanguage(say: (m: OutgoingMessage) => Promise<unknown>, welcome: boolean) {
  await say(languageMessage(welcome));
  await new Promise((done) => setTimeout(done, 700));
  await say(otherLanguagesMessage());
}

function roleMessage(lang: Lang): OutgoingMessage {
  const t = chat[lang];
  const body = `👋 *${t.roleQuestion}*\n\n🚜 *${t.bookTitle}*\n${t.bookHint}\n\n🔑 *${t.registerTitle}*\n${t.registerHint}`;
  return {
    type: "interactive",
    summary: body,
    interactive: {
      type: "button",
      body: { text: body },
      action: {
        buttons: [
          { type: "reply", reply: { id: "role:customer", title: `🚜 ${t.bookButton}` } },
          { type: "reply", reply: { id: "role:owner", title: `🔑 ${t.registerButton}` } },
          { type: "reply", reply: { id: "lang:menu", title: `🌐 ${t.languageButton}` } },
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
