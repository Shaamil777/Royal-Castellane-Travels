import "server-only";

import { randomUUID } from "node:crypto";
import { enquiryStatuses, isEnquiryDate, isEnquiryStatus, type EnquirySource, type EnquiryStatus } from "../enquiry";
import { checkCmsAccess } from "./access";
import type { AuthProvider } from "./auth/provider";
import { isRevision, object, uuid } from "./content-validation";
import {
  computeAllKeyringLookupHmacs,
  decryptJson,
  encryptJson,
  enquiryNoteAad,
  enquiryPiiAad,
  isEncryptedEnvelope,
  maskPhone,
  normalizePhoneForHmac,
  type EnquiryPiiPayload,
} from "./enquiry-crypto";
import { recordStructuredSecurityAudit } from "./durable-security";

export type EnquirySummary = {
  id: string; name: string; phone: string; destination: string | null; status: EnquiryStatus;
  source: EnquirySource; received_at: string; is_read?: boolean;
};
export type NotificationEntry = {
  id: string;
  kind: "enquiry_received";
  enquiry_id: string;
  reference_code: string;
  source: EnquirySource;
  created_at: string;
  enquiry_status: EnquiryStatus;
  is_read: boolean;
  read_at: string | null;
};
export type EmailOutboxEntry = {
  id: string;
  event_type: string;
  enquiry_id: string;
  reference_code: string;
  source: EnquirySource;
  status: "pending" | "processing" | "sent" | "failed";
  attempts: number;
  max_attempts: number;
  next_attempt_at: string;
  last_error: string | null;
  created_at: string;
  sent_at: string | null;
};
export type EnquiryDetail = EnquirySummary & {
  email: string | null; travel_date: string | null; travellers: number | null; message: string | null;
  revision: number; updated_at: string;
};
type Note = { id: string; body: string; actor_name: string; created_at: string };
type Change = { revision: number; previous_status: EnquiryStatus; status: EnquiryStatus; actor_name: string; created_at: string };
export type EnquiryPage = { entries: EnquirySummary[]; more: boolean };
export type EnquiryFilters = { status: EnquiryStatus | null; from: string | null; to: string | null; search: string | null; page: number };
type Failure = "unauthenticated" | "forbidden" | "invalid" | "conflict" | "missing" | "unavailable";

export class EnquiryError extends Error {
  readonly code: Failure;
  constructor(code: Failure) {
    super("Enquiry operation failed");
    this.code = code;
  }
}

export function parseEnquiryPage(value: string) {
  return /^\d{1,5}$/.test(value) && Number(value) >= 1 && Number(value) <= 10000 ? Number(value) : null;
}

export function parseEnquiryFilters(form: URLSearchParams): EnquiryFilters | null {
  const keys = ["status", "from", "to", "search", "page"];
  if ([...form.keys()].some((key) => !keys.includes(key) || form.getAll(key).length !== 1)) return null;
  const status = form.get("status") || null;
  const from = form.get("from") || null;
  const to = form.get("to") || null;
  const search = form.get("search")?.trim().normalize("NFC") || null;
  const page = parseEnquiryPage(form.get("page") ?? "1");
  if (page === null || (status && !isEnquiryStatus(status)) || (from && !isEnquiryDate(from)) ||
      (to && !isEnquiryDate(to)) || (from && to && from > to) ||
      (search && (search.length > 120 || /[\x00-\x1f\x7f]/.test(search)))) return null;
  return { status: status as EnquiryStatus | null, from, to, search, page };
}

type RpcName =
  | "cms_enquiry_list_v2"
  | "cms_enquiry_detail"
  | "cms_enquiry_status"
  | "cms_enquiry_note_v2"
  | "cms_enquiry_unread_count"
  | "cms_enquiry_mark_read"
  | "cms_enquiry_delete"
  | "cms_notification_list"
  | "cms_notification_mark_read"
  | "cms_email_outbox_list";
type Rpc = (name: RpcName, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { code?: string } | null }>;
const errors: Readonly<Record<string, Failure>> = {
  "42501": "forbidden", "40001": "conflict", "23505": "conflict", "P0002": "missing", "22023": "invalid",
};
const timestamp = (value: unknown) => typeof value === "string" && Number.isFinite(Date.parse(value));
const nullableText = (value: unknown) => value === null || typeof value === "string";
const safePhone = (value: unknown) => typeof value === "string" && /^\+?[0-9]{7,15}$/.test(value);
const safeEmail = (value: unknown) => typeof value === "string" &&
  /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}$/.test(value);

function decryptEnquiryRow(row: Record<string, unknown>): EnquiryPiiPayload | null {
  if (typeof row.id !== "string" || !uuid(row.id)) return null;
  if (isEncryptedEnvelope(row.pii_ciphertext)) {
    const dec = decryptJson<EnquiryPiiPayload>(row.pii_ciphertext, enquiryPiiAad(row.id));
    if (
      !object(dec) || typeof dec.name !== "string" || !safePhone(dec.phone) ||
      (dec.email !== null && !safeEmail(dec.email)) ||
      !nullableText(dec.destination) ||
      (dec.travel_date !== null && !isEnquiryDate(dec.travel_date)) ||
      (dec.travellers !== null && (!Number.isInteger(dec.travellers) || dec.travellers < 1 || dec.travellers > 50)) ||
      !nullableText(dec.message)
    ) {
      return null;
    }
    return dec;
  }
  // Pre-backfill legacy plaintext fallback (never written by new S3 intake)
  if (typeof row.name === "string" && typeof row.phone === "string" && safePhone(row.phone) && nullableText(row.destination)) {
    return {
      name: row.name,
      phone: row.phone,
      email: typeof row.email === "string" ? row.email : null,
      destination: typeof row.destination === "string" || row.destination === null ? row.destination : null,
      travel_date: typeof row.travel_date === "string" ? row.travel_date : null,
      travellers: typeof row.travellers === "number" ? row.travellers : null,
      message: typeof row.message === "string" ? row.message : null,
    };
  }
  return null;
}

function decryptNoteBody(row: Record<string, unknown>, enquiryId: string): string | null {
  if (typeof row.id !== "string" || !uuid(row.id)) return null;
  if (isEncryptedEnvelope(row.body_ciphertext)) {
    const dec = decryptJson<unknown>(row.body_ciphertext, enquiryNoteAad(row.id, enquiryId));
    return typeof dec === "string" ? dec : null;
  }
  return typeof row.body === "string" ? row.body : null;
}

function isChange(data: unknown): data is Change {
  return object(data) && isRevision(data.revision) && isEnquiryStatus(data.previous_status) &&
    isEnquiryStatus(data.status) && typeof data.actor_name === "string" && timestamp(data.created_at);
}

export function createEnquiryRepository(auth: Pick<AuthProvider, "identify" | "findProfile">, rpc: Rpc) {
  async function call(write: boolean, name: RpcName, args: Record<string, unknown>) {
    const access = await checkCmsAccess(auth, write ? "enquiries:write" : "enquiries:read");
    if (access.status === 401) throw new EnquiryError("unauthenticated");
    if (access.status === 403) throw new EnquiryError("forbidden");
    if (access.status !== 200) throw new EnquiryError("unavailable");
    let response: Awaited<ReturnType<Rpc>>;
    try {
      response = await rpc(name, args);
    } catch {
      throw new EnquiryError("unavailable");
    }
    if (response.error) {
      const code = response.error.code;
      throw new EnquiryError(code && Object.hasOwn(errors, code) ? errors[code] : "unavailable");
    }
    return response.data;
  }

  return {
    async list(filters: EnquiryFilters): Promise<EnquiryPage> {
      const input = parseEnquiryFilters(new URLSearchParams({
        status: filters.status ?? "", from: filters.from ?? "", to: filters.to ?? "",
        search: filters.search ?? "", page: String(filters.page),
      }));
      if (!input) throw new EnquiryError("invalid");

      let phoneHmacs: string[] | null = null;
      let emailHmacs: string[] | null = null;
      let textSearch: string | null = null;

      if (input.search) {
        const digits = normalizePhoneForHmac(input.search);
        if (/^\+?[0-9 ()-]+$/.test(input.search) && digits.length >= 7 && digits.length <= 15) {
          try {
            phoneHmacs = computeAllKeyringLookupHmacs("rc-enquiry-phone-v1", digits);
          } catch {
            throw new EnquiryError("unavailable");
          }
        } else if (safeEmail(input.search)) {
          try {
            emailHmacs = computeAllKeyringLookupHmacs("rc-enquiry-email-v1", input.search.toLowerCase());
          } catch {
            throw new EnquiryError("unavailable");
          }
        } else {
          // Bounded in-memory substring filter after authorized decryption (HMAC cannot match arbitrary substrings in SQL).
          textSearch = input.search.toLowerCase();
        }
      }

      const data = await call(false, "cms_enquiry_list_v2", {
        p_status: input.status,
        p_from: input.from,
        p_to: input.to,
        p_phone_hmacs: phoneHmacs,
        p_email_hmacs: emailHmacs,
        p_page: textSearch ? 1 : input.page,
        p_limit: textSearch ? 100 : 21,
      });

      if (!Array.isArray(data) || data.length > 100) throw new EnquiryError("unavailable");

      const decoded: EnquirySummary[] = [];
      for (const row of data) {
        if (!object(row) || typeof row.id !== "string" || !uuid(row.id) || !isEnquiryStatus(row.status) || !timestamp(row.received_at) ||
            (row.source !== "contact" && row.source !== "homepage-booking") || typeof row.received_at !== "string") {
          throw new EnquiryError("unavailable");
        }
        let pii: EnquiryPiiPayload | null;
        try {
          pii = decryptEnquiryRow(row);
        } catch {
          throw new EnquiryError("unavailable");
        }
        if (!pii) throw new EnquiryError("unavailable");

        if (textSearch) {
          const hay = `${pii.name} ${pii.phone} ${pii.email ?? ""} ${pii.destination ?? ""}`.toLowerCase();
          if (!hay.includes(textSearch)) continue;
        }
        decoded.push({
          id: row.id,
          name: pii.name,
          phone: maskPhone(pii.phone),
          destination: pii.destination,
          status: row.status,
          source: row.source,
          received_at: row.received_at,
          ...("is_read" in row && typeof (row as { is_read?: unknown }).is_read === "boolean"
            ? { is_read: (row as { is_read: boolean }).is_read }
            : {}),
        });
      }

      if (textSearch) {
        const offset = (input.page - 1) * 20;
        return {
          entries: decoded.slice(offset, offset + 20),
          more: decoded.length > offset + 20,
        };
      }

      return {
        entries: decoded.slice(0, 20),
        more: data.length > 20,
      };
    },

    async detail(id: string, page: number) {
      if (!uuid(id) || !parseEnquiryPage(String(page))) throw new EnquiryError("invalid");
      const data = await call(false, "cms_enquiry_detail", { p_id: id, p_page: page });
      if (data === null) return null;
      if (!object(data) || !object(data.enquiry) || typeof data.enquiry.id !== "string" || data.enquiry.id !== id.toLowerCase() ||
          !isEnquiryStatus(data.enquiry.status) || !isRevision(data.enquiry.revision) ||
          typeof data.enquiry.received_at !== "string" || !timestamp(data.enquiry.received_at) ||
          typeof data.enquiry.updated_at !== "string" || !timestamp(data.enquiry.updated_at) ||
          (data.enquiry.source !== "contact" && data.enquiry.source !== "homepage-booking") ||
          !Array.isArray(data.notes) || data.notes.length > 21 ||
          !Array.isArray(data.history) || data.history.length > 21 || !data.history.every(isChange)) {
        throw new EnquiryError("unavailable");
      }

      let pii: EnquiryPiiPayload | null;
      try {
        pii = decryptEnquiryRow(data.enquiry);
      } catch {
        throw new EnquiryError("unavailable");
      }
      if (!pii) throw new EnquiryError("unavailable");

      const notes: Note[] = [];
      for (const note of data.notes.slice(0, 20)) {
        if (!object(note) || typeof note.id !== "string" || !uuid(note.id) || typeof note.actor_name !== "string" ||
            typeof note.created_at !== "string" || !timestamp(note.created_at)) {
          throw new EnquiryError("unavailable");
        }
        let body: string | null;
        try {
          body = decryptNoteBody(note, id);
        } catch {
          throw new EnquiryError("unavailable");
        }
        if (body === null) throw new EnquiryError("unavailable");
        notes.push({ id: note.id, body, actor_name: note.actor_name, created_at: note.created_at });
      }

      const enquiry: EnquiryDetail = {
        id: data.enquiry.id,
        name: pii.name,
        phone: pii.phone,
        email: pii.email,
        destination: pii.destination,
        travel_date: pii.travel_date,
        travellers: pii.travellers,
        message: pii.message,
        status: data.enquiry.status,
        source: data.enquiry.source,
        received_at: data.enquiry.received_at,
        revision: data.enquiry.revision,
        updated_at: data.enquiry.updated_at,
      };

      void recordStructuredSecurityAudit({
        eventType: "enquiry_detail_viewed",
        targetResource: "enquiry",
        outcome: "success",
        correlationId: id,
        sourceContext: "admin_enquiries",
      });

      return {
        enquiry,
        notes,
        history: data.history.slice(0, 20),
        more: data.notes.length > 20 || data.history.length > 20,
      };
    },

    async setStatus(id: string, revision: number, status: EnquiryStatus) {
      if (!uuid(id) || !isRevision(revision) || !enquiryStatuses.includes(status)) throw new EnquiryError("invalid");
      if (await call(true, "cms_enquiry_status", { p_id: id, p_revision: revision, p_status: status }) !== "saved") {
        throw new EnquiryError("unavailable");
      }
    },

    async addNote(id: string, body: string, requestId: string) {
      const text = body.trim().normalize("NFC");
      if (!uuid(id) || !uuid(requestId) || !text || text.length > 2000 ||
          /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text)) throw new EnquiryError("invalid");
      const noteId = randomUUID();
      let envelope: ReturnType<typeof encryptJson>;
      try {
        envelope = encryptJson(text, enquiryNoteAad(noteId, id));
      } catch {
        throw new EnquiryError("unavailable");
      }
      if (await call(true, "cms_enquiry_note_v2", {
        p_note_id: noteId,
        p_enquiry_id: id,
        p_body_ciphertext: envelope,
        p_body_key_id: envelope.kid,
        p_request_id: requestId,
      }) !== "saved") {
        throw new EnquiryError("unavailable");
      }
    },

    async unreadCount(): Promise<{ unreadEnquiries: number; unreadNotifications: number }> {
      const data = await call(false, "cms_enquiry_unread_count", {});
      if (!object(data)) return { unreadEnquiries: 0, unreadNotifications: 0 };
      return {
        unreadEnquiries: typeof data.unread_enquiries === "number" ? data.unread_enquiries : 0,
        unreadNotifications: typeof data.unread_notifications === "number" ? data.unread_notifications : 0,
      };
    },

    async markRead(id: string, read: boolean): Promise<void> {
      if (!uuid(id) || typeof read !== "boolean") throw new EnquiryError("invalid");
      await call(false, "cms_enquiry_mark_read", { p_enquiry_id: id, p_read: read });
    },

    async deleteEnquiry(id: string): Promise<void> {
      if (!uuid(id)) throw new EnquiryError("invalid");
      const data = await call(true, "cms_enquiry_delete", { p_enquiry_id: id });
      if (!object(data) || data.deleted !== true) throw new EnquiryError("unavailable");
    },

    async listNotifications(
      options: { unreadOnly?: boolean; limit?: number; offset?: number } = {},
    ): Promise<NotificationEntry[]> {
      const data = await call(false, "cms_notification_list", {
        p_unread_only: Boolean(options.unreadOnly),
        p_limit: options.limit ?? 30,
        p_offset: options.offset ?? 0,
      });
      return Array.isArray(data) ? (data as NotificationEntry[]) : [];
    },

    async markNotificationRead(id: string | null, read: boolean): Promise<void> {
      if (id !== null && !uuid(id)) throw new EnquiryError("invalid");
      await call(false, "cms_notification_mark_read", { p_notification_id: id, p_read: read });
    },

    async listEmailOutbox(limit = 20): Promise<EmailOutboxEntry[]> {
      const data = await call(false, "cms_email_outbox_list", { p_limit: limit });
      return Array.isArray(data) ? (data as EmailOutboxEntry[]) : [];
    },
  };
}

export type EnquiryRepository = ReturnType<typeof createEnquiryRepository>;
