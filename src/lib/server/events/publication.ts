import type { RequestRecord } from "@/lib/events/types";
import { requiredSetting } from "./config";
import { eventFromApprovedRequest } from "@/lib/calendar/events";
import { addPublishedEvent } from "../calendar/sheets";

export async function publishApprovedEvent(record: RequestRecord): Promise<string> {
  if (record.status !== "Approved" || record.publication?.status !== "queued") {
    throw new Error("Publication requires a queued approval.");
  }
  const sheet = requiredSetting("EVENT_SPREADSHEET_ID");
  const id = await addPublishedEvent(sheet, eventFromApprovedRequest(record.id, record.event));
  return id;
}
