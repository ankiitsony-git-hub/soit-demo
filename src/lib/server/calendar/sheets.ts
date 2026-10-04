import { googleRequest } from "../events/sheets";
import { validateEvents, type CalendarEvent } from "@/lib/calendar/events";

export const publishedEventHeaders = ["ID", "Title", "Description", "Category", "Start", "End", "Location", "Organizer", "Branch", "Semester", "Status", "Registration URL", "Published"];
type Cell = string | number | boolean;
type SheetValues = { values?: Cell[][] };
type SheetRequest = typeof googleRequest;
const queues = new Map<string, Promise<unknown>>();

function endpoint(sheet: string) {
  if (!/^[a-zA-Z0-9_-]+$/.test(sheet)) throw new Error("Invalid calendar spreadsheet ID.");
  return `https://sheets.googleapis.com/v4/spreadsheets/${sheet}`;
}

/** Only these fields can enter the public API; never serialize a request record. */
export function eventsFromRows(rows: Cell[][]): readonly CalendarEvent[] {
  if (JSON.stringify(rows[0]) !== JSON.stringify(publishedEventHeaders)) {
    throw new Error("PublishedEvents headers do not match the calendar schema.");
  }
  const ids = new Set<string>();
  const events: CalendarEvent[] = [];
  for (const row of rows.slice(1)) {
    if (!row.some(value => String(value).trim())) continue;
    const text = (index: number) => String(row[index] ?? "").trim();
    const id = text(0);
    if (id && ids.has(id)) throw new Error("Duplicate public event ID.");
    if (id) ids.add(id);
    const published = text(12).toLowerCase();
    if (!["", "false", "true"].includes(published)) throw new Error("Published must be TRUE or FALSE.");
    if (published !== "true") continue; // Team drafts remain private until explicitly published.
    const registrationUrl = text(11);
    events.push({
      id, title: text(1), description: text(2), category: text(3) as CalendarEvent["category"],
      start: text(4), end: text(5), location: text(6), organizer: text(7),
      branch: text(8) as CalendarEvent["branch"],
      semester: (text(9) === "all" ? "all" : Number(text(9))) as CalendarEvent["semester"],
      status: text(10) as CalendarEvent["status"],
      ...(registrationUrl ? { registrationUrl } : {}),
    });
  }
  return validateEvents(events);
}

export function eventToRow(event: CalendarEvent): Cell[] {
  validateEvents([event]);
  return [event.id, event.title, event.description, event.category, event.start, event.end,
    event.location, event.organizer, event.branch, event.semester, event.status, event.registrationUrl ?? "", true];
}

async function readTabRows(sheet: string, tab: string, request: SheetRequest): Promise<Cell[][]> {
  const result = await request<SheetValues>(`${endpoint(sheet)}/values/${tab}!A:M?valueRenderOption=UNFORMATTED_VALUE`, "GET");
  return result.values ?? [];
}

export async function readPublishedEvents(sheet: string, request: SheetRequest = googleRequest) {
  const primaryRows = await readTabRows(sheet, "PublishedEvents", request);
  const primaryEvents = eventsFromRows(primaryRows);
  let bufferRows: Cell[][] = [];
  try {
    bufferRows = await readTabRows(sheet, "PublishedEvents_2", request);
  } catch {
    return primaryEvents;
  }
  if (bufferRows.length > 1) {
    const bufferEvents = eventsFromRows(bufferRows);
    const seen = new Set(primaryEvents.map(e => e.id));
    for (const event of bufferEvents) {
      if (seen.has(event.id)) throw new Error("Duplicate public event ID across tabs.");
      seen.add(event.id);
    }
    return [...primaryEvents, ...bufferEvents];
  }
  return primaryEvents;
}

/** Serialized within this writer process; retries never overwrite team edits or hidden events. */
export async function addPublishedEvent(sheet: string, event: CalendarEvent, request: SheetRequest = googleRequest): Promise<string> {
  const values = eventToRow(event);
  const previous = queues.get(sheet) ?? Promise.resolve();
  const operation = previous.catch(() => undefined).then(async () => {
    const rows = await readTabRows(sheet, "PublishedEvents", request);
    eventsFromRows(rows); // Refuse to write to an invalid register.
    if (rows.slice(1).some(row => String(row[0] ?? "").trim() === event.id)) return event.id;
    // Empty checkboxes may read as FALSE all the way to the bottom of the grid.
    // Allocate by actual content, including incomplete team drafts without an ID.
    const empty = rows.findIndex((row, index) => index > 0 &&
      !row.slice(0, 12).some(value => String(value).trim()) && String(row[12] ?? "").toLowerCase() !== "true");
    const row = empty === -1 ? rows.length + 1 : empty + 1;
    if (row <= 10000) {
      await request(`${endpoint(sheet)}/values/PublishedEvents!A${row}:M${row}?valueInputOption=RAW`, "PUT", { values: [values] });
      return event.id;
    }

    // PublishedEvents is full; overflow to buffer tab PublishedEvents_2.
    const bufferRows = await readTabRows(sheet, "PublishedEvents_2", request);
    if (bufferRows.length) eventsFromRows(bufferRows);
    if (bufferRows.slice(1).some(r => String(r[0] ?? "").trim() === event.id)) return event.id;

    const bufferEmpty = bufferRows.findIndex((r, index) => index > 0 &&
      !r.slice(0, 12).some(value => String(value).trim()) && String(r[12] ?? "").toLowerCase() !== "true");
    const bufferRow = bufferEmpty === -1 ? bufferRows.length + 1 : bufferEmpty + 1;
    if (bufferRow > 10000) throw new Error("Public calendar needs archival before adding more events.");
    await request(`${endpoint(sheet)}/values/PublishedEvents_2!A${bufferRow}:M${bufferRow}?valueInputOption=RAW`, "PUT", { values: [values] });
    return event.id;
  });
  queues.set(sheet, operation);
  try { return await operation; }
  finally { if (queues.get(sheet) === operation) queues.delete(sheet); }
}
