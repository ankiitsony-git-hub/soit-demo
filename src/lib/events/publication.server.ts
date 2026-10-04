import type { RequestRecord } from "./types";
import { requiredSetting } from "./config.server";
import { eventFromApprovedRequest } from "../calendar/events";
import { addPublishedEvent } from "../calendar/sheets.server";

export async function publishApprovedEvent(record: RequestRecord): Promise<string> {
  if (record.status !== "Approved" || record.publication?.status !== "queued") {
    throw new Error("Publication requires a queued approval.");
  }
  const sheet = requiredSetting("EVENT_SPREADSHEET_ID");
  const id = await addPublishedEvent(sheet, eventFromApprovedRequest(record.id, record.event));
  return id;
}
