import { after, NextResponse } from "next/server";
import {
  clientAddress,
  eventRuntime,
  parseEventRequest,
  WorkflowError,
  checkOrigin,
  errorResponse,
  jsonBody,
  privateHeaders,
} from "@/lib/events";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    checkOrigin(request, new URL(process.env.EVENT_APP_ORIGIN || request.url).origin);
    const body = await jsonBody(request);
    let event;
    try {
      event = parseEventRequest(body);
    } catch (error) {
      if (error instanceof WorkflowError) throw error;
      throw new WorkflowError(400, "Check the event details, email, dates, and HTTPS registration link.");
    }
    const { config, workflow } = eventRuntime();
    const ip = clientAddress(request, config.local);
    const result = await workflow.create(event, request.headers.get("idempotency-key") ?? "", ip);
    after(async () => {
      await workflow.deliver(result.id).catch(() => console.error("Event delivery pending; run the event repair command."));
    });
    const message = config.requireVerification
      ? "Request saved. Check your email to verify it before admin review. Delivery may take a moment."
      : "Event request saved. An email notification is queued for the reviewer. Please keep your request ID.";
    return NextResponse.json({ success: true, requestId: result.id, message }, { status: 202, headers: privateHeaders });
  } catch (error) {
    return errorResponse(error);
  }
}
