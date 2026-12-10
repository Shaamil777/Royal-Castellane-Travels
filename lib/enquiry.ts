export type EnquiryFieldType = "text" | "tel" | "email" | "date" | "number" | "textarea";

export type EnquiryField = Readonly<{
  /** Name of the submitted value. Keep stable: a CRM will map on it. */
  name: string;
  label: string;
  type: EnquiryFieldType;
  required?: boolean;
  autoComplete?: string;
  placeholder?: string;
  /** "half" fields sit side by side from tablet width up. Default "full". */
  width?: "half" | "full";
  inputMode?: "text" | "tel" | "email" | "numeric";
  /** Number bounds, used for `type: "number"`. */
  min?: number;
  max?: number;
  maxLength?: number;
  /** Rows for `type: "textarea"`. */
  rows?: number;
  /** Optional helper guidance shown beneath the field. */
  helper?: string;
  /** Replaces the default messages. */
  messages?: Readonly<{ required?: string; invalid?: string }>;
}>;

export type SubmitResult = "unavailable" | "sent" | "failed" | "rejected";
export type EnquirySource = "contact" | "homepage-booking";
export const enquiryStatuses = ["new", "read", "handled", "archived"] as const;
export type EnquiryStatus = typeof enquiryStatuses[number];
export const enquiryStatusLabels = { new: "New", read: "Read", handled: "Handled", archived: "Archived" } as const;
export const enquirySourceLabels = { contact: "Contact page", "homepage-booking": "Homepage booking" } as const;
export function isEnquiryStatus(value: unknown): value is EnquiryStatus {
  return enquiryStatuses.some((status) => status === value);
}

export function isEnquiryDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "2000-01-01") return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const indiaDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });
export function enquiryToday(): string {
  const date = indiaDate.formatToParts(new Date());
  return ["year", "month", "day"].map((part) => date.find(({ type }) => type === part)?.value).join("-");
}

export async function submitEnquiry(data: Record<string, FormDataEntryValue>, requestId: string): Promise<SubmitResult> {
  try {
    const response = await fetch("/api/enquiry", {
      method: "POST",
      credentials: "same-origin",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, requestId }),
      signal: AbortSignal.timeout(15_000),
    });
    if (response.status === 503) return "unavailable";
    if ([400, 409, 413, 415].includes(response.status)) return "rejected";
    return response.status === 201 && (await response.json()).ok === true ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

const pad = (value: number) => String(value).padStart(2, "0");

/** Today's date in the visitor's time zone, as YYYY-MM-DD (the format of `<input type="date">`). */
export const localToday = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_CHARACTERS = /^[+\d][\d\s().-]*$/;

/** Returns an error message for one field, or null when the value is acceptable. */
export function validateField(field: EnquiryField, rawValue: string): string | null {
  const value = rawValue.trim();
  const invalid = field.messages?.invalid;

  if (!value) {
    return field.required ? (field.messages?.required ?? "Please complete this field.") : null;
  }

  switch (field.type) {
    case "email":
      return EMAIL.test(value) ? null : (invalid ?? "Please enter a valid email address.");
    case "tel": {
      const digits = value.replace(/\D/g, "").length;
      return PHONE_CHARACTERS.test(value) && digits >= 7 && digits <= 15
        ? null
        : (invalid ?? "Please enter a valid phone number, using digits and an optional + at the start.");
    }
    case "date":
      return isEnquiryDate(value) ? null : (invalid ?? "Please choose a valid travel date.");
    case "number": {
      const count = Number(value);
      const withinRange = Number.isInteger(count) && count >= (field.min ?? 1) && (field.max === undefined || count <= field.max);
      return withinRange ? null : (invalid ?? `Please enter a whole number from ${field.min ?? 1} to ${field.max ?? 99}.`);
    }
    default:
      return field.maxLength && value.length > field.maxLength ? (invalid ?? `Please keep this under ${field.maxLength} characters.`) : null;
  }
}
