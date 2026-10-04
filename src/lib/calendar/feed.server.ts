import { cacheLife } from "next/cache";
import { requiredSetting } from "../events/config.server";
import { readPublishedEvents } from "./sheets.server";
import type { CalendarEvent } from "./events";

export const CALENDAR_CACHE_TTL_SECONDS = 60;
export const CALENDAR_RETRY_SECONDS = 30;
type Snapshot = { events: readonly CalendarEvent[]; fetchedAt: string };
type FeedResult = { success: true; snapshot: Snapshot } | { success: false };

export function publicCalendarConfig() {
  const sheet = requiredSetting("EVENT_SPREADSHEET_ID");
  if (!/^[a-zA-Z0-9_-]+$/.test(sheet)) throw new Error("Invalid public calendar configuration.");
  return { sheet };
}

async function readCachedFeed(sheet: string): Promise<FeedResult> {
  "use cache: remote";
  // Next 16.2.3 accepts equal revalidate/expire: no stale-while-revalidate window.
  // Remote storage is platform-provided; next start falls back to native memory.
  cacheLife({ stale: 0, revalidate: CALENDAR_CACHE_TTL_SECONDS, expire: CALENDAR_CACHE_TTL_SECONDS });
  try {
    const events = await readPublishedEvents(sheet);
    return { success: true, snapshot: { events, fetchedAt: new Date().toISOString() } };
  } catch {
    // Cache a safe failure value for the existing request-driven retry backoff.
    // Never retain or log provider exceptions, private rows or credentials.
    cacheLife({ stale: 0, revalidate: CALENDAR_RETRY_SECONDS, expire: CALENDAR_RETRY_SECONDS });
    console.warn("Calendar upstream refresh failed; retry available after 30 seconds.");
    return { success: false };
  }
}

export async function getCalendarFeed(): Promise<Snapshot> {
  const result = await readCachedFeed(publicCalendarConfig().sheet);
  if (!result.success) throw new Error("Calendar refresh temporarily unavailable.");
  return result.snapshot;
}
