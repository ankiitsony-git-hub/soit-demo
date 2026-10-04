import { NextResponse } from "next/server";
import {
  eventRuntime,
  WorkflowError,
  checkOrigin,
  errorResponse,
  jsonBody,
  privateHeaders,
  sessionFromRequest,
  signSession,
} from "@/lib/events";


export async function POST(request: Request) {
  try {
    const { config, workflow } = eventRuntime();
    checkOrigin(request, config.origin);
    const body = await jsonBody(request);
    if (typeof body.id !== "string" || typeof body.token !== "string" || !["verify", "review"].includes(String(body.purpose))) {
      throw new WorkflowError(400, "Invalid review link.");
    }
    const payload = await workflow.exchange(body.id, body.purpose as "verify" | "review", body.token);
    const { cookie, session } = signSession(payload, config.secret);
    const response = NextResponse.json({ success: true, ...await workflow.details(session) }, { headers: privateHeaders });
    response.cookies.set("soit_event_session", cookie, {
      httpOnly: true,
      secure: !config.local,
      sameSite: "strict",
      path: "/api/event-requests",
      maxAge: Math.max(1, Math.floor((session.exp - Date.now()) / 1000)),
    });
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}

export async function GET(request: Request) {
  try {
    const { config, workflow } = eventRuntime();
    return NextResponse.json(
      { success: true, ...await workflow.details(sessionFromRequest(request, config.secret)) },
      { headers: privateHeaders }
    );
  } catch (error) {
    return errorResponse(error);
  }
}
