/**
 * Enquiry form helpers: field configuration types, validation and submission. They know nothing
 * about the page layout, so any form (home booking card, contact page, a future CRM-backed form)
 * can reuse them. The endpoint itself lives in content/agency.ts (`enquiryEndpoint`).
 */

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
  /** Replaces the default messages. */
  messages?: Readonly<{ required?: string; invalid?: string }>;
}>;

export type SubmitResult = "unavailable" | "sent" | "failed";

export const isEndpointConfigured = (endpoint: string): boolean => endpoint.trim().length > 0;

/**
 * Posts the form to `endpoint`. With no endpoint it returns "unavailable" without touching the
 * network, so a form can never claim success when nothing was sent.
 */
export async function submitEnquiry(endpoint: string, form: HTMLFormElement): Promise<SubmitResult> {
  if (!isEndpointConfigured(endpoint)) return "unavailable";
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      body: new FormData(form),
      headers: { Accept: "application/json" },
    });
    return response.ok ? "sent" : "failed";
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
export function validateField(field: EnquiryField, rawValue: string, today: string = localToday()): string | null {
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
      return value >= today ? null : (invalid ?? "Please choose today or a later date.");
    case "number": {
      const count = Number(value);
      const withinRange = Number.isInteger(count) && count >= (field.min ?? 1) && (field.max === undefined || count <= field.max);
      return withinRange ? null : (invalid ?? `Please enter a whole number from ${field.min ?? 1} to ${field.max ?? 99}.`);
    }
    default:
      return field.maxLength && value.length > field.maxLength ? (invalid ?? `Please keep this under ${field.maxLength} characters.`) : null;
  }
}
