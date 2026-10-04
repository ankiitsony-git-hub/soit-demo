import { JWT } from "google-auth-library";
import { serviceAccountConfig } from "./config.server";
import { WorkflowError, type RequestRecord, type Transaction, type WorkflowStore } from "./types";

export class GoogleServiceError extends Error {
  constructor(public status: number) { super("Google service request failed"); }
}

let cachedClient: JWT | undefined;

export function googleClient() {
  const { email, key } = serviceAccountConfig();
  if (!cachedClient || cachedClient.email !== email || cachedClient.key !== key) {
    cachedClient = new JWT({ email, key, scopes: ["https://www.googleapis.com/auth/spreadsheets"] });
  }
  return cachedClient;
}

export async function googleRequest<T>(url: string, method: "GET" | "POST" | "PUT", data?: unknown): Promise<T> {
  if (new URL(url).origin !== "https://sheets.googleapis.com") throw new GoogleServiceError(503);
  try {
    const result = await googleClient().request<T>({ url, method, data, timeout: 15_000, retry: false });
    return result.data;
  } catch (error) {
    const status = (error as { response?: { status?: number } }).response?.status ?? 503;
    // Never leak OAuth headers or Google response payloads into logs or public errors.
    throw new GoogleServiceError(status);
  }
}

export const requestHeaders = [
  "Request ID", "Created At", "Status", "Name", "Email", "Title",
  "Description", "Organizer", "Location", "Start", "End", "Registration URL",
  "Verification Email", "Review Email", "Revision", "Event Coordinator",
  "Coordinator Phone", "Consent Version", "Consent Accepted At", "Decision By",
  "Decision At", "Reviewer ID", "Typed Acknowledgment", "Reviewer Delivery",
  "Supporting Document"
];
export const auditHeaders = ["Request ID", "History"];

export const MAX_REQUEST_ROWS = 10000;

export function resolveRequestRow(row: number): { requestsTab: "Requests" | "Requests_2"; auditTab: "Audit" | "Audit_2"; sheetRow: number } {
  if (row <= MAX_REQUEST_ROWS) {
    return { requestsTab: "Requests", auditTab: "Audit", sheetRow: row };
  }
  return { requestsTab: "Requests_2", auditTab: "Audit_2", sheetRow: row - MAX_REQUEST_ROWS + 1 };
}

type SheetValues = { values?: string[][] };
export type SheetRequestFn = typeof googleRequest;

export async function writeRequestSheet(sheetId: string, record: RequestRecord, request: SheetRequestFn = googleRequest) {
  const event = record.event;
  const { requestsTab, auditTab, sheetRow } = resolveRequestRow(record.row);
  const occupied = await request<{ values?: string[][] }>(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${requestsTab}!A${sheetRow}`, "GET");
  if (occupied.values?.[0]?.[0] && occupied.values[0][0] !== record.id) throw new Error("Request register rows were moved; reconcile the sheet before syncing.");
  // Allocated row + RAW overwrites make retries idempotent and stop spreadsheet formulas.
  await request(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values:batchUpdate`, "POST", {
    valueInputOption: "RAW",
    data: [
      { range: `${requestsTab}!A${sheetRow}:Y${sheetRow}`, values: [[record.id, new Date(record.createdAt).toISOString(), record.status, event.name, event.email, event.title, event.description, event.organizer, event.location, event.start, event.end, event.registrationUrl, record.mail.verify, record.mail.review, record.revision, event.coordinatorName ?? "", event.coordinatorPhone ?? "", record.consent?.version ?? "", record.consent ? new Date(record.consent.acceptedAt).toISOString() : "", record.decision?.reviewerName ?? "", record.decision ? new Date(record.decision.at).toISOString() : "", record.decision?.reviewerId ?? "", record.decision?.acknowledgment ?? "", record.reviewRecipients ? JSON.stringify(record.reviewRecipients.map(({ id, state }) => ({ id, state }))) : "", event.documentUrl ?? ""]] },
      { range: `${auditTab}!A${sheetRow}:B${sheetRow}`, values: [[record.id, record.audit.map(entry => `${new Date(entry.at).toISOString()} | ${entry.action} | ${entry.actor}${entry.reason ? ` | ${entry.reason}` : ""}`).join("\n")]] },
    ],
  });
}

// Shared by runtime instances in this Node process only. This is NOT a distributed lock.

const queues = new Map<string, Promise<unknown>>();

export class SheetStore implements WorkflowStore {
  constructor(private sheet: string, private request: SheetRequestFn = googleRequest) {}

  private async read() {
    const result = await this.request<SheetValues>(`https://sheets.googleapis.com/v4/spreadsheets/${this.sheet}/values/State!A2:B50000`, "GET");
    const rows = result.values ?? [];
    const entries = new Map<string, { row: number; raw: string }>();
    rows.forEach(([key, raw], i) => {
      if (!key) return;
      if (!raw || entries.has(key)) throw new Error("Invalid or duplicate state rows; operator reconciliation required.");
      entries.set(key, { row: i + 2, raw });
    });
    return { entries, nextRow: rows.length + 2 };
  }

  async listRequests<T>(): Promise<T[]> {
    const { entries } = await this.read();
    return [...entries].filter(([key]) => key.startsWith("eventRequests/")).map(([, value]) => JSON.parse(value.raw) as T);
  }

  async transaction<T>(run: (transaction: Transaction) => Promise<T>): Promise<T> {
    const previous = queues.get(this.sheet) ?? Promise.resolve();
    const operation = previous.catch(() => undefined).then(async () => {
      const snapshot = await this.read();
      const writes = new Map<string, string>();
      const validate = (path: string) => {
        if (!/^[a-zA-Z]+\/[a-zA-Z0-9_-]+$/.test(path)) throw new Error("Invalid state key");
      };
      const result = await run({
        get: async <V>(path: string) => {
          validate(path);
          const raw = writes.get(path) ?? snapshot.entries.get(path)?.raw;
          return raw ? JSON.parse(raw) as V : undefined;
        },
        set: (path, value) => {
          validate(path);
          const raw = JSON.stringify(value);
          if (raw.length > 45000) throw new WorkflowError(503, "Request history needs operator maintenance.");
          writes.set(path, raw);
        },
      });
      if (!writes.size) return result;
      // Detect intervening edits. Sheets has no compare-and-swap: a race after
      // this check remains possible across processes. Deploy one writer only.
      const current = await this.read();
      if (JSON.stringify([...current.entries]) !== JSON.stringify([...snapshot.entries])) {
        throw new WorkflowError(409, "The request register changed. Please retry.");
      }
      let nextRow = snapshot.nextRow;
      const data = [...writes].map(([key, raw]) => {
        const row = snapshot.entries.get(key)?.row ?? nextRow++;
        if (row > 50000) throw new WorkflowError(503, "The request register needs maintenance.");
        return { range: `State!A${row}:B${row}`, values: [[key, raw]] };
      });
      await this.request(`https://sheets.googleapis.com/v4/spreadsheets/${this.sheet}/values:batchUpdate`, "POST", { valueInputOption: "RAW", data });
      return result;
    });
    queues.set(this.sheet, operation);
    try { return await operation; }
    finally { if (queues.get(this.sheet) === operation) queues.delete(this.sheet); }
  }
}
