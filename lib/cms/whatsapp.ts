/**
 * Normalizes Indian and international phone numbers for WhatsApp `wa.me` click-to-chat URLs.
 * Returns digits-only E.164 (without leading '+') or null if invalid.
 */
export function normalizeWhatsAppNumber(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let digits = trimmed.replace(/\D+/g, "");
  if (digits.startsWith("00") && digits.length > 9) {
    digits = digits.slice(2);
  }

  // 10-digit Indian mobile number (starts with 6-9) -> prepend country code 91
  if (/^[6-9]\d{9}$/.test(digits)) {
    return "91" + digits;
  }

  // 11-digit Indian mobile number with leading trunk 0 -> replace 0 with 91
  if (/^0[6-9]\d{9}$/.test(digits)) {
    return "91" + digits.slice(1);
  }

  // Standard E.164 digit length (8-15 digits, cannot start with 0)
  if (/^[1-9]\d{7,14}$/.test(digits)) {
    return digits;
  }

  return null;
}

export function buildWhatsAppUrl(
  rawPhone: string | null | undefined,
  greeting?: string | null,
): string | null {
  const digits = normalizeWhatsAppNumber(rawPhone);
  if (!digits) return null;
  const text = typeof greeting === "string" ? greeting.trim() : "";
  return text ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : `https://wa.me/${digits}`;
}
