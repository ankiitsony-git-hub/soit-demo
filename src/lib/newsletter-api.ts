import { NextResponse } from "next/server";


const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_REQUESTS_PER_WINDOW = 10;

// Rate limit subscription requests per client IP.
export function checkNewsletterRateLimit(ip: string): boolean {
  const now = Date.now();
  const record = rateLimitMap.get(ip);

  // Periodic pruning of expired entries
  if (rateLimitMap.size > 500) {
    for (const [key, value] of rateLimitMap.entries()) {
      if (now > value.resetTime) {
        rateLimitMap.delete(key);
      }
    }
  }

  if (!record || now > record.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }

  if (record.count >= MAX_REQUESTS_PER_WINDOW) {
    return false;
  }

  record.count += 1;
  return true;
}

// Extract client IP address from standard proxy headers.
export function getClientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "127.0.0.1"
  );
}


// Authenticate callers that require strict NEWSLETTER_ADMIN_KEY authorization.
export function verifyAdminAuthorization(request: Request): boolean {
  const adminKey = process.env.NEWSLETTER_ADMIN_KEY;

  if (!adminKey || !adminKey.trim()) {
    return false;
  }

  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }

  const token = authHeader.substring(7).trim();
  return token === adminKey.trim();
}

// Authenticate automated requests from Google Apps Script or admin operators.
export function verifyNewsletterAutomationAuth(request: Request): boolean {
  const adminKey = process.env.NEWSLETTER_ADMIN_KEY;
  const scriptSecret = process.env.NEWSLETTER_APPS_SCRIPT_SECRET;
  const validSecrets = [adminKey, scriptSecret].filter(
    (k): k is string => Boolean(k && k.trim().length > 0)
  );

  if (validSecrets.length === 0) {
    return false;
  }

  const customHeader = request.headers.get("x-apps-script-secret")?.trim();
  if (customHeader && validSecrets.includes(customHeader)) {
    return true;
  }

  const authHeader = request.headers.get("authorization")?.trim();
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.substring(7).trim();
    if (validSecrets.includes(token)) {
      return true;
    }
  }

  return false;
}


const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

// Verify that an email string has valid RFC-compliant syntax and length.
export function isValidEmailFormat(email: string): boolean {
  return EMAIL_REGEX.test(email) && email.length <= 254;
}

// Safely derive origin URL for links embedded in emails.
export function deriveRequestOrigin(request: Request): string {
  let requestOrigin = "";
  try {
    const parsed = new URL(request.url);
    requestOrigin = parsed.origin;
  } catch {
    requestOrigin = "";
  }

  return (
    process.env.EVENT_APP_ORIGIN ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (requestOrigin &&
    !requestOrigin.includes("://localhost") &&
    !requestOrigin.includes("://127.0.0.1")
      ? requestOrigin
      : "https://soitrgpv.ac.in")
  );
}

// Return standard unauthorized error response.
export function unauthorizedApiResponse(
  message = "Unauthorized. Please provide a valid Bearer token in the Authorization header."
) {
  return NextResponse.json({ success: false, message }, { status: 401 });
}

// Return standard server or client error response.
export function errorApiResponse(
  err: unknown,
  fallbackMessage = "An unexpected error occurred.",
  status = 500
) {
  const message = err instanceof Error ? err.message : fallbackMessage;
  return NextResponse.json({ success: false, message }, { status });
}
