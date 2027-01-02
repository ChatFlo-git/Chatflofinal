import { dayIn } from "@/lib/server/days";
import { calendarMachines } from "@/lib/server/owner-menu";
import { Expired } from "../Expired";
import { manageMetadata, openManageLink, type ManageProps } from "../manage";
import { Calendar } from "./Calendar";

export const dynamic = "force-dynamic";
export const metadata = manageMetadata;

/** An owner's calendar, opened from the button in the chat (or from /admin). */
export default async function CalendarPage(props: ManageProps) {
  const { slug, form, clientId, waId, sealed, lang } = await openManageLink(props);
  const list = clientId && waId ? await calendarMachines(clientId, waId) : [];
  if (!list.length) return <Expired brand={form.brand} whatsapp={form.whatsapp} initialLang={lang} />;
  return <Calendar slug={slug} brand={form.brand} whatsapp={form.whatsapp} sealed={sealed} machines={list} today={dayIn(0)} initialLang={lang} />;
}
