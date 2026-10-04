"use client";

import { useEffect, useRef, useState } from "react";
import type { EventRequest, ReviewDecision } from "@/lib/events/types";

type Details = { reviewers?: { id: string; name: string }[]; decision?: ReviewDecision; success: boolean; message?: string; id: string; event: EventRequest; status: string; publication?: { status: "queued" | "published" | "committed" }; purpose: "verify" | "review"; csrf: string };
export default function EventReviewPage() {
  const [details, setDetails] = useState<Details>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reviewerId, setReviewerId] = useState("");
  const [acknowledgment, setAcknowledgment] = useState("");
  const [reason, setReason] = useState("");
  const [confirmation, setConfirmation] = useState<"approve" | "reject" | null>(null);
  const initial = useRef<Promise<Details> | null>(null);
  useEffect(() => {
    let active = true;
    if (!initial.current) {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const token = params.get("token");
      // The email token is a fragment: it never enters access logs or referrers.
      window.history.replaceState(null, "", "/events/review");
      initial.current = fetch("/api/event-requests/session", token ? {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: params.get("id"), purpose: params.get("purpose"), token }),
      } : { cache: "no-store" }).then(async response => {
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || "Unable to open request.");
        return data;
      });
    }
    initial.current.then(data => { if (active) setDetails(data); }).catch(error => { if (active) setError(error instanceof Error ? error.message : "Unable to open request."); });
    return () => { active = false; };
  }, []);
  const pendingReview = details?.status === "Pending";
  const requestId = details?.id;
  useEffect(() => {
    if (!pendingReview || !requestId) return;
    let active = true;
    let fetching = false;
    const refresh = async () => {
      if (document.visibilityState === "hidden" || fetching) return;
      fetching = true;
      try {
        const response = await fetch("/api/event-requests/session", { cache: "no-store" });
        const next = await response.json();
        if (active && response.ok && next.success) setDetails(next);
      } catch { /* Keep the current view; the server checks status again on decision. */ }
      finally { fetching = false; }
    };
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [pendingReview, requestId]);
  async function decide(decision: "verify" | "approve" | "reject") {
    if (!details || busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/event-requests/decision", {
        method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-Token": details.csrf },
        body: JSON.stringify({ decision, reason, reviewerId, acknowledgment }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        if (response.status === 409) {
          const current = await fetch("/api/event-requests/session", { cache: "no-store" });
          if (current.ok) setDetails(await current.json());
        }
        throw new Error(data.message || "Unable to save decision.");
      }
      setConfirmation(null);
      setDetails({ ...details, status: data.status, decision: data.decision, publication: decision === "approve" ? details.publication ?? { status: "queued" } : details.publication });
    } catch (error) { setError(error instanceof Error ? error.message : "Unable to save decision."); }
    finally { setBusy(false); }
  }
  const canVerify = details?.purpose === "verify" && details.status === "Awaiting verification";
  const canReview = details?.purpose === "review" && details.status === "Pending";
  const signatureValid = Boolean(reviewerId && acknowledgment.trim().replace(/\s+/g, " ").toLowerCase() === details?.reviewers?.find(item => item.id === reviewerId)?.name.toLowerCase());
  return <section className="section-container py-10">
    <div className="mx-auto max-w-3xl rounded-lg bg-white p-6 shadow-md">
      <h1 className="text-primary mb-4 text-3xl font-semibold">{details?.purpose === "verify" ? "Verify your event request" : "Event request review"}</h1>
      {error && <p role="alert" className="
        mb-4 rounded-lg bg-red-50 p-4 text-red-700
      ">{error}</p>}
      {!details && !error && <p role="status">Opening request…</p>}
      {details && <>
        <p className="text-sm text-gray-600">Request ID: {details.id}</p>
        <p role="status" className="text-primary mt-2 font-semibold">{details.status}</p>
        {details.decision && <p role="status" className="
          mt-2 text-sm font-semibold
        ">This event is {details.decision.action.toLowerCase()} by {details.decision.reviewerName} on {new Date(details.decision.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST.</p>}
        {details.status === "Approved" && <p className="
          mt-2 text-sm text-gray-600
        ">{["published", "committed"].includes(details.publication?.status ?? "") ? "Your approval is recorded. The calendar will show the published event after its next refresh." : details.publication ? "Your approval is recorded. Publication is in progress. Refresh this page to check again; contact the Website Team if it remains pending." : "This earlier approval has not been queued for automatic publication."}</p>}
        <h2 className="mt-6 text-2xl font-semibold wrap-break-word">{details.event.title}</h2>
        <p className="mt-4 wrap-break-word whitespace-pre-line text-gray-700">{details.event.description}</p>
        <dl className="my-6 space-y-3 text-sm text-gray-700">
          <div><dt className="font-semibold">Organizing organization / club</dt><dd>{details.event.organizer}</dd></div>
          <div><dt className="font-semibold">Location</dt><dd>{details.event.location}</dd></div>
          <div><dt className="font-semibold">Start</dt><dd>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(details.event.start))} IST</dd></div>
          <div><dt className="font-semibold">End</dt><dd>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(details.event.end))} IST</dd></div>
          {details.event.coordinatorName && <div><dt className="font-semibold">Event coordinator / person in charge</dt><dd>{details.event.coordinatorName}</dd></div>}
          {details.event.coordinatorPhone && <div><dt className="font-semibold">Coordinator contact number</dt><dd>{details.event.coordinatorPhone}</dd></div>}
          <div><dt className="font-semibold">Submitted by</dt><dd>{details.event.name} ({details.event.email})</dd></div>
          {details.event.registrationUrl && <div><dt className="font-semibold">Registration link supplied by requester</dt><dd><a className="
            break-all underline
          " href={details.event.registrationUrl} target="_blank" rel="noopener noreferrer">{details.event.registrationUrl}</a></dd></div>}
          {details.event.documentUrl && <div><dt className="font-semibold">Supporting Document / Official Circular</dt><dd><a className="
            break-all underline text-primary font-medium
          " href={details.event.documentUrl} target="_blank" rel="noopener noreferrer">View Supporting Document ({details.event.documentUrl})</a></dd></div>}
        </dl>
        {canReview && <fieldset disabled={busy} className="mb-4 space-y-3">
          <legend className="mb-2 font-semibold">Reviewer acknowledgment</legend>
          <label className="block text-sm">Your reviewer name *
            <select value={reviewerId} onChange={e => { setReviewerId(e.target.value); setAcknowledgment(""); }} className="
              mt-2 w-full rounded-lg border border-gray-300 px-3 py-2
            ">
              <option value="">Select your name</option>
              {details.reviewers?.map(reviewer => <option key={reviewer.id} value={reviewer.id}>{reviewer.name}</option>)}
            </select>
          </label>
          <label className="block text-sm">Type your full name to sign this decision *
            <input value={acknowledgment} onChange={e => setAcknowledgment(e.target.value)} maxLength={120} autoComplete="off" className="
              mt-2 w-full rounded-lg border border-gray-300 px-3 py-2
            " />
          </label>
          <p className="text-sm text-gray-600">By signing, you confirm you are the selected reviewer and have reviewed this request. This shared link records a self-declared acknowledgment; it does not verify your identity.</p>
        </fieldset>}
        {canReview && <label className="mb-4 block text-sm font-medium">Review note (optional)
          <textarea value={reason} onChange={e => setReason(e.target.value)} maxLength={1000} rows={3} className="
            mt-2 w-full rounded-lg border border-gray-300 px-3 py-2
          " />
        </label>}
        <div className="flex flex-wrap gap-3">
          {canVerify && <button type="button" disabled={busy} className="
            btn-primary
            disabled:opacity-50
          " onClick={() => decide("verify")}>Confirm my email and request review</button>}
          {canReview && <>
            <button type="button" disabled={busy} className="
              btn-primary
              disabled:opacity-50
            " onClick={() => setConfirmation("approve")}>Approve</button>
            <button type="button" disabled={busy} className="
              rounded-lg border border-red-300 px-5 py-3 text-red-700
              disabled:opacity-50
            " onClick={() => setConfirmation("reject")}>Reject</button>
          </>}
        </div>
        {confirmation && canReview && <div className="
          mt-4 rounded-lg border border-gray-300 p-4
        " role="group" aria-label="Confirm review decision">
          <p>{confirmation === "approve" ? "Approve and publish these event details? Please check the title, description, dates and link before confirming." : "Reject this request? It will not be published."} This decision cannot be changed from this page.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className="
              btn-primary
              disabled:opacity-50
            " disabled={busy || !signatureValid} onClick={() => decide(confirmation)}>Confirm {confirmation === "approve" ? "approval" : "rejection"}</button>
            <button type="button" className="
              rounded-lg border border-gray-300 px-4 py-2
            " disabled={busy} onClick={() => setConfirmation(null)}>Go back</button>
          </div>
        </div>}
        {details.status === "Rejected" && <p className="
          mt-4 text-sm text-gray-600
        ">This request has been rejected and will not be published.</p>}
        {details.purpose === "verify" && details.status === "Pending" && <p className="
          mt-4 text-sm text-gray-600
        ">Your email is verified. The request is awaiting review; you can close this page.</p>}
        {!canVerify && !canReview && <a href="/calendars" className="
          mt-4 inline-block underline
        ">View calendar</a>}
        {busy && <p role="status" className="mt-4 text-sm">Saving…</p>}
        <p className="mt-6 text-sm text-gray-600">Approved event details will be published on the website. Submitter contact details and your review note remain private.</p>
      </>}
    </div>
  </section>;
}
