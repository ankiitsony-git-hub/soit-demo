import { NextResponse } from "next/server";
import { getCalendarFeed, CALENDAR_RETRY_SECONDS } from "@/lib/calendar/feed.server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

export async function GET() {
  try {
    const feed = await getCalendarFeed();
    return NextResponse.json({ success: true, source: "sheets", ...feed }, { headers });
  } catch {
    // Do not expose private Google errors, spreadsheet contents or credentials.
    return NextResponse.json({ success: false, message: "Calendar updates are temporarily unavailable. Please try again shortly." },
      { status: 503, headers: { ...headers, "Retry-After": String(CALENDAR_RETRY_SECONDS) } });
  }
}
