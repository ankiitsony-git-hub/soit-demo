import { NextResponse } from "next/server";
import { WorkflowError } from "@/lib/events/types";
import { readSession } from "./security";

export const privateHeaders = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

export function errorResponse(error: unknown) {
  const status = error instanceof WorkflowError ? error.status : 503;
  const message = error instanceof WorkflowError ? error.message : "The event service is temporarily unavailable. Please retry using the same form.";
  return NextResponse.json(
    { success: false, message },
    { status, headers: { ...privateHeaders, ...(status === 429 ? { "Retry-After": "3600" } : {}) } }
  );
}

export function checkOrigin(request: Request, origin: string) {
  if (request.headers.get("origin") !== origin) throw new WorkflowError(403, "Invalid request origin.");
}

export async function jsonBody(request: Request): Promise<Record<string, unknown>> {
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") throw new WorkflowError(415, "Expected JSON.");
  const reader = request.body?.getReader();
  if (!reader) throw new WorkflowError(400, "Request body is required.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 16_384) { await reader.cancel(); throw new WorkflowError(413, "Request is too large."); }
      chunks.push(value);
    }
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
    return value;
  } catch (error) {
    if (error instanceof WorkflowError) throw error;
    throw new WorkflowError(400, "Invalid request body.");
  }
}

export function sessionFromRequest(request: Request, secret: string) {
  const value = request.headers.get("cookie")?.split(";").map(part => part.trim()).find(part => part.startsWith("soit_event_session="))?.slice("soit_event_session=".length);
  const session = value ? readSession(value, secret) : undefined;
  if (!session) throw new WorkflowError(401, "Open your email link again to start a review session.");
  return session;
}
