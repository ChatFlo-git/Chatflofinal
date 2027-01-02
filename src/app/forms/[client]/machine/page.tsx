import { editableMachine } from "@/lib/server/owner-menu";
import { Expired } from "../Expired";
import { manageMetadata, openManageLink, type ManageProps } from "../manage";
import { EditMachine } from "./EditMachine";

export const dynamic = "force-dynamic";
export const metadata = manageMetadata;

/** Edit one machine, opened from the button in the chat. */
export default async function MachinePage(props: ManageProps) {
  const { slug, form, clientId, waId, sealed, machineId, lang } = await openManageLink(props);
  const machine = clientId && waId && Number.isInteger(machineId) ? await editableMachine(clientId, waId, machineId) : null;
  if (!machine) return <Expired brand={form.brand} whatsapp={form.whatsapp} initialLang={lang} />;
  return <EditMachine slug={slug} brand={form.brand} whatsapp={form.whatsapp} sealed={sealed} mapsKey={process.env.GOOGLE_MAPS_KEY || null} machine={machine} initialLang={lang} thisYear={new Date().getFullYear()} />;
}
