"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { externalWebsiteNotice } from "@/lib/events/policy";
import { filterEvents, validateEvents, type CalendarEvent, type Branch, type Semester, type EventCategory } from "@/lib/calendar/events";

const branchOptions: Array<{ value: Branch; label: string }> = [
  { value: "all", label: "All branches" },
  { value: "aiml", label: "CSE (AI & ML)" },
  { value: "csbs", label: "CSE (Business Systems)" },
  { value: "csds", label: "CSE (Data Science)" },
  { value: "cse", label: "Computer Science & Engineering" },
  { value: "it", label: "Information Technology" },
];

const semesterOptions: Array<{ value: Semester; label: string }> = [
  { value: "all", label: "All semesters" },
  { value: 1, label: "Sem 1" },
  { value: 2, label: "Sem 2" },
  { value: 3, label: "Sem 3" },
  { value: 4, label: "Sem 4" },
  { value: 5, label: "Sem 5" },
  { value: 6, label: "Sem 6" },
  { value: 7, label: "Sem 7" },
  { value: 8, label: "Sem 8" },
];

const categories: { value: "all" | EventCategory; label: string }[] = [
  { value: "all", label: "All events" },
  { value: "student-council", label: "Student Council" },
  { value: "academic", label: "Academic" },
  { value: "institute", label: "Institute" },
  { value: "external-event", label: "External events" },
  { value: "internship", label: "Internships" },
];

const formatDate = (value: string) => new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
}).format(new Date(value));

export default function CalendarsPage() {
  const [calendarEvents, setCalendarEvents] = useState<readonly CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch("/api/calendar-events", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Unable to refresh events. Any events shown may be out of date. Please reload the page to try again.");
        const data = await response.json();
        const events = validateEvents(data.events);
        if (!controller.signal.aborted) { setCalendarEvents(events); setError(""); }
      } catch {
        if (!controller.signal.aborted) setError("Unable to refresh events. Any events shown may be out of date. Please reload the page to try again.");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void refresh();
    return () => controller.abort();
  }, []);
  const [category, setCategory] = useState<"all" | EventCategory>("all");
  const [branch, setBranch] = useState<Branch>("all");
  const [semester, setSemester] = useState<Semester>("all");
  const events = useMemo(() => filterEvents(calendarEvents, category, branch, semester), [calendarEvents, category, branch, semester]);

  return (
    <main className="page-wrapper text-slate-900">
      <section className="
        section-container py-10
        md:py-14
      ">
        <div className="mx-auto flex max-w-7xl flex-col gap-8">
          <div className="
            overflow-hidden rounded-4xl border border-white/10 bg-white/95 p-6
            shadow-2xl shadow-slate-950/20
            md:p-10
          ">
            <div className="
              rounded-[1.6rem] bg-linear-to-br from-slate-950 via-slate-900
              to-slate-800 p-6 text-white
              md:p-8
            ">
              <h1 className="
                text-3xl font-semibold tracking-tight
                md:text-5xl
              ">SoIT Calendar &amp; Opportunities</h1>
              <p className="
                mt-4 max-w-2xl text-sm/7 text-slate-300
                md:text-lg
              ">
                Explore campus events, academic dates, and opportunities selected by the Website Team.
                All times are shown in Indian Standard Time (IST).
              </p>
              <Link href="/contact?mode=event#event-form" className="
                mt-6 inline-flex rounded-full bg-white px-5 py-3 text-sm
                font-semibold text-slate-950
              ">Submit Event</Link>
            </div>
          </div>
          <div className="
            rounded-[1.75rem] border border-slate-200 bg-white/90 p-5 shadow-lg
            shadow-slate-950/5
            md:p-6
          ">
            <h2 className="text-2xl font-semibold text-slate-950">Browse events</h2>
            <div className="mt-6 flex flex-wrap gap-3" aria-label="Event categories">
              {categories.map(option => (
                <button key={option.value} type="button" aria-pressed={category === option.value} onClick={() => setCategory(option.value)}
                  className={`
                    rounded-2xl border px-4 py-3 text-sm font-semibold
                    transition
                    ${category === option.value ? `
                      border-slate-950 bg-slate-950 text-white
                    ` : `
                      border-slate-200 bg-white text-slate-700
                      hover:bg-slate-50
                    `}
                  `}>
                  {option.label}
                </button>
              ))}
            </div>
            <div className="
              mt-6 grid gap-4
              md:grid-cols-2
            ">
              <label className="space-y-2"><span className="
                text-sm font-medium text-slate-700
              ">Branch</span>
                <select value={branch} onChange={e => setBranch(e.target.value as Branch)} className="
                  w-full rounded-2xl border border-slate-300 bg-white px-4 py-3
                  text-sm
                ">
                  {branchOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
              <label className="space-y-2"><span className="
                text-sm font-medium text-slate-700
              ">Semester</span>
                <select value={semester} onChange={e => setSemester(e.target.value === "all" ? "all" : Number(e.target.value) as Semester)} className="
                  w-full rounded-2xl border border-slate-300 bg-white px-4 py-3
                  text-sm
                ">
                  {semesterOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
            </div>
          </div>
          <aside id="external-website-notice" className="
            rounded-lg border border-slate-200 bg-white p-4 text-sm
            text-slate-600
          ">
            <h2 className="mb-2 font-semibold">External website notice</h2>
            <p>{externalWebsiteNotice}</p>
          </aside>
          {error && <p role="alert">{error}</p>}
          <p role="status" className="text-sm text-slate-600">{loading ? "Loading events… " : ""}{events.length} event{events.length === 1 ? "" : "s"}</p>
          <div className="
            grid gap-5
            md:grid-cols-2
            xl:grid-cols-3
          ">
            {events.map(event => (
              <article key={event.id} className="
                rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-sm
              ">
                <p className="text-sm font-semibold text-slate-600">{categories.find(c => c.value === event.category)?.label}</p>
                <h2 className="mt-3 text-xl font-semibold text-slate-950">{event.title}</h2>
                {event.status === "cancelled" && <p className="
                  mt-2 font-semibold text-red-700
                ">Cancelled</p>}
                <p className="mt-4 text-sm/7 whitespace-pre-line text-slate-600">{event.description}</p>
                <dl className="mt-4 space-y-3 text-sm text-slate-700">
                  <div><dt className="font-semibold">When (IST)</dt><dd><time dateTime={event.start}>{formatDate(event.start)}</time> – <time dateTime={event.end}>{formatDate(event.end)}</time></dd></div>
                  <div><dt className="font-semibold">Location</dt><dd>{event.location}</dd></div>
                  <div><dt className="font-semibold">Organizer</dt><dd>{event.organizer}</dd></div>
                </dl>
                {event.registrationUrl && event.status !== "cancelled" && <a aria-describedby="external-website-notice" href={event.registrationUrl} target="_blank" rel="noopener noreferrer" className="
                  mt-5 inline-flex rounded-full bg-slate-950 px-4 py-3 text-sm
                  font-semibold text-white
                ">Details / Registration<span className="sr-only"> (opens in a new tab)</span></a>}
              </article>
            ))}
          </div>
          {!loading && !error && events.length === 0 && <div className="
            rounded-[1.75rem] border border-dashed border-slate-300 bg-white/80
            px-6 py-10 text-center text-slate-600
          ">
            {calendarEvents.length === 0 ? "No events have been published yet. Check back for updates from the Website Team." : "No events match these filters. Try another category, branch, or semester."}
          </div>}
        </div>
      </section>
    </main>
  );
}
