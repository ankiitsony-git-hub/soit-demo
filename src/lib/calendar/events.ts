import type { EventRequest } from "@/lib/events/types";

export type Branch = "all" | "aiml" | "csbs" | "csds" | "cse" | "it";
export type Semester = "all" | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type EventCategory = "student-council" | "academic" | "institute" | "external-event" | "internship";

/** Public, editorial content only. Never add submitter emails or approval tokens. */
export type CalendarEvent = {
  id: string;
  title: string;
  description: string;
  category: EventCategory;
  start: string; // ISO 8601 with explicit offset, e.g. 2026-10-25T11:00:00+05:30
  end: string;
  location: string;
  organizer: string;
  branch: Branch;
  semester: Semester;
  status: "scheduled" | "cancelled";
  registrationUrl?: string;
};

export function validateEvents(events: readonly CalendarEvent[]): readonly CalendarEvent[] {
  if (!Array.isArray(events)) throw new Error("Events must be an array");
  const ids = new Set<string>();
  for (const event of events) {
    if (!event || typeof event !== "object" || typeof event.id !== "string" ||
      !["student-council", "academic", "institute", "external-event", "internship"].includes(event.category) ||
      !["all", "aiml", "csbs", "csds", "cse", "it"].includes(event.branch) ||
      !["all", 1, 2, 3, 4, 5, 6, 7, 8].includes(event.semester) ||
      !["scheduled", "cancelled"].includes(event.status)) throw new Error("Invalid public event");
    if (!event.id.trim() || ids.has(event.id)) throw new Error("Event IDs must be unique and nonempty");
    ids.add(event.id);
    for (const value of [event.title, event.description, event.location, event.organizer]) {
      if (typeof value !== "string" || !value.trim()) throw new Error(`Missing public event text: ${event.id}`);
    }
    const zoned = /(?:Z|[+-]\d{2}:\d{2})$/;
    if (!zoned.test(event.start) || !zoned.test(event.end) || !Number.isFinite(Date.parse(event.start)) ||
      !Number.isFinite(Date.parse(event.end)) || Date.parse(event.end) <= Date.parse(event.start)) {
      throw new Error(`Invalid event dates: ${event.id}`);
    }
    if (event.registrationUrl) {
      const url = new URL(event.registrationUrl);
      if (url.protocol !== "https:" || url.username || url.password) throw new Error(`Invalid event link: ${event.id}`);
    }
  }
  return [...events].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}

export function filterEvents(events: readonly CalendarEvent[], category: "all" | EventCategory, branch: Branch, semester: Semester) {
  return events.filter(event =>
    (category === "all" || event.category === category) &&
    (branch === "all" || event.branch === "all" || event.branch === branch) &&
    (semester === "all" || event.semester === "all" || event.semester === semester));
}

/** Explicit public-field allowlist: never spread private request or audit data. */
export function eventFromApprovedRequest(id: string, event: EventRequest): CalendarEvent {
  const published: CalendarEvent = {
    id: `request-${id}`,
    title: event.title,
    description: event.description,
    category: "institute",
    start: event.start,
    end: event.end,
    location: event.location,
    organizer: event.organizer,
    branch: "all",
    semester: "all",
    status: "scheduled",
    ...(event.registrationUrl ? { registrationUrl: event.registrationUrl } : {}),
  };
  validateEvents([published]);
  return published;
}
