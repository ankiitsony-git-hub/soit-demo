export class WorkflowError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "WorkflowError";
  }
}

// A serialized read/write unit; the Sheets adapter is not a distributed transaction.
export interface Transaction {
  get<T>(path: string): Promise<T | undefined>;
  set(path: string, value: unknown): void;
}

export interface WorkflowStore {
  transaction<T>(run: (transaction: Transaction) => Promise<T>): Promise<T>;
}

export type Purpose = "verify" | "review";

export type ReviewSession = {
  id: string;
  purpose: Purpose;
  tokenHash: string;
  csrf: string;
  exp: number;
};

export type EventRequest = {
  name: string;
  email: string;
  title: string;
  description: string;
  organizer: string;
  coordinatorPhone?: string;
  consentVersion?: string;
  coordinatorName?: string; // Required for new requests; absent on historical records.
  location: string;
  start: string;
  end: string;
  registrationUrl: string;
  documentUrl?: string;
  category: "soit-event";
};

export type RequestStatus = "Awaiting verification" | "Pending" | "Approved" | "Rejected";
export type MailState = "queued" | "sending" | "sent" | "unknown" | "skipped";

export type Reviewer = { id: string; name: string; email: string };
export type ReviewerDelivery = Reviewer & { state: MailState; messageId?: string };
export type ReviewAcknowledgment = { reviewerId: string; acknowledgment: string };
export type ReviewDecision = ReviewAcknowledgment & {
  reviewerName: string; at: number; action: "Approved" | "Rejected"; attribution: "self-declared";
};

export type RequestRecord = {
  consent?: { version: string; acceptedAt: number };
  reviewRecipients?: ReviewerDelivery[];
  decision?: ReviewDecision;
  id: string;
  event: EventRequest;
  createdAt: number;
  status: RequestStatus;
  row: number;
  verifyNonce: string;
  reviewNonce: string;
  verifyHash: string;
  reviewHash: string;
  verifyExpires: number;
  reviewExpires: number;
  revision: number;
  syncedRevision: number;
  mail: { verify: MailState; review: MailState };
  mailIds: Partial<Record<Purpose, string>>;
  publication?: { status: "queued" | "published" | "committed"; eventId?: string; sha?: string };
  decisionNotification?: MailState;
  syncLease?: { id: string; until: number };
  audit: { at: number; action: string; actor: string; reason?: string }[];
};

export type LimitsConfig = {
  emailPerDay: number;
  ipPerHour: number;
  totalPerDay: number;
};

export type WorkflowOptions = {
  secret: string;
  origin: string;
  reviewer: string;
  reviewers?: Reviewer[];
  allowed?: string[];
  requireVerification?: boolean;
  limits?: LimitsConfig;
  now?: () => number;
};

export type Effects = {
  publish?(record: RequestRecord): Promise<string>;
  writeSheet(record: RequestRecord): Promise<void>;
  send(record: RequestRecord, purpose: Purpose, url: string, recipient?: string): Promise<string>;
  notifyUser?(record: RequestRecord, type: "event_approved" | "event_rejected"): Promise<void>;
};


export type EventConfig = {
  origin: string;
  local: boolean;
  secret: string;
  sheet: string;
  from: string;
  reviewer: string;
  reviewers?: Reviewer[];
  allowed: string[];
  requireVerification: boolean;
  limits: LimitsConfig;
};
