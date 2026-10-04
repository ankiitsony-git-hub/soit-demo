import { after, NextResponse } from "next/server";
import {
  eventRuntime,
  WorkflowError,
  checkOrigin,
  errorResponse,
  jsonBody,
  privateHeaders,
  sessionFromRequest,
  equal,
} from "@/lib/events";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const { config, workflow } = eventRuntime();
    checkOrigin(request, config.origin);
    const session = sessionFromRequest(request, config.secret);
    if (!equal(request.headers.get("x-csrf-token") ?? "", session.csrf)) {
      throw new WorkflowError(403, "Invalid review session.");
    }
    const body = await jsonBody(request);
    if (!["verify", "approve", "reject"].includes(String(body.decision)) || typeof body.reason !== "string") {
      throw new WorkflowError(400, "Invalid decision.");
    }
    const result = await workflow.decide(session, body.decision as "verify" | "approve" | "reject", body.reason.trim(), { reviewerId: typeof body.reviewerId === "string" ? body.reviewerId : "", acknowledgment: typeof body.acknowledgment === "string" ? body.acknowledgment : "" });
    after(async () => {
      await workflow.deliver(result.id).catch(() => console.error("Event register sync pending; run the event repair command."));
    });
    return NextResponse.json({ success: true, ...result }, { headers: privateHeaders });
  } catch (error) {
    return errorResponse(error);
  }
}
