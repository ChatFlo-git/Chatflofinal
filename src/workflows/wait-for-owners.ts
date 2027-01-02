import { sleep } from "workflow";
import { CALL_AFTER_MINUTES, LIST_AFTER_MINUTES } from "@/content/yanthram/jobs";
import { alertFounder, showAvailable } from "@/lib/server/jobs";

/** The two timers of one request. Both steps do nothing when it is no longer needed, so running one twice is harmless. */
export async function waitForOwners(clientId: number, requestId: number) {
  "use workflow";
  await sleep(CALL_AFTER_MINUTES * 60_000);
  if (!(await callList(clientId, requestId))) return;
  await sleep((LIST_AFTER_MINUTES - CALL_AFTER_MINUTES) * 60_000);
  await machineList(clientId, requestId);
}

async function callList(clientId: number, requestId: number) {
  "use step";
  return alertFounder(clientId, requestId);
}

async function machineList(clientId: number, requestId: number) {
  "use step";
  await showAvailable(clientId, requestId);
}
