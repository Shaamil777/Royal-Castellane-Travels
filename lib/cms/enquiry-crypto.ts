import "server-only";

import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import type { EnquirySource } from "../enquiry";
import { uuid } from "./content-validation";

export const ENCRYPTION_ENVELOPE_VERSION = 1;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;
const KEY_ID_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/;

export type EncryptedEnvelope = {
  v: 1;
  kid: string;
  iv: string;
  tag: string;
  ct: string;
};

export type EnquiryPiiPayload = {
  name: string;
  phone: string;
  email: string | null;
  destination: string | null;
  travel_date: string | null;
  travellers: number | null;
  message: string | null;
};

export class EnquiryCryptoError extends Error {
  readonly code: "config" | "invalid" | "auth_failed";
  constructor(code: "config" | "invalid" | "auth_failed") {
    super("Enquiry cryptographic operation failed");
    this.code = code;
  }
}

type Keyring = {
  activeKeyId: string;
  keys: Map<string, Buffer>;
};

function decodeKeyMaterial(raw: unknown): Buffer | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let buf: Buffer;
  if (/^[a-f0-9]{64}$/i.test(trimmed)) {
    buf = Buffer.from(trimmed, "hex");
  } else {
    buf = Buffer.from(trimmed, "base64");
  }
  return buf.length === KEY_BYTES ? buf : null;
}

function parseKeyring(rawKeys: string | undefined, activeId: string | undefined): Keyring | null {
  if (!rawKeys || !activeId || !KEY_ID_PATTERN.test(activeId.trim())) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawKeys);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const keys = new Map<string, Buffer>();
  for (const [kid, val] of Object.entries(parsed)) {
    if (!KEY_ID_PATTERN.test(kid)) return null;
    const keyBuf = decodeKeyMaterial(val);
    if (!keyBuf) return null;
    keys.set(kid, keyBuf);
  }
  const normalizedActive = activeId.trim();
  if (!keys.has(normalizedActive)) return null;
  return { activeKeyId: normalizedActive, keys };
}

export function readEncryptionKeyring(env: NodeJS.ProcessEnv = process.env): Keyring | null {
  return parseKeyring(env.CMS_ENQUIRY_ENCRYPTION_KEYS, env.CMS_ENQUIRY_ACTIVE_KEY_ID);
}

export function readHmacKeyring(env: NodeJS.ProcessEnv = process.env): Keyring | null {
  return parseKeyring(env.CMS_ENQUIRY_HMAC_KEYS, env.CMS_ENQUIRY_ACTIVE_HMAC_KEY_ID);
}

export function isEncryptedEnvelope(value: unknown): value is EncryptedEnvelope {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  return (
    obj.v === ENCRYPTION_ENVELOPE_VERSION &&
    typeof obj.kid === "string" &&
    KEY_ID_PATTERN.test(obj.kid) &&
    typeof obj.iv === "string" &&
    typeof obj.tag === "string" &&
    typeof obj.ct === "string"
  );
}

export function enquiryPiiAad(enquiryId: string): string {
  if (!uuid(enquiryId)) throw new EnquiryCryptoError("invalid");
  return `rc:enquiries:pii:v1:${enquiryId.toLowerCase()}`;
}

export function enquiryNoteAad(noteId: string, enquiryId: string): string {
  if (!uuid(noteId) || !uuid(enquiryId)) throw new EnquiryCryptoError("invalid");
  return `rc:enquiry_notes:body:v1:${noteId.toLowerCase()}:${enquiryId.toLowerCase()}`;
}

export function encryptJson(
  payload: unknown,
  aad: string,
  env: NodeJS.ProcessEnv = process.env,
): EncryptedEnvelope {
  const keyring = readEncryptionKeyring(env);
  if (!keyring) throw new EnquiryCryptoError("config");
  const key = keyring.keys.get(keyring.activeKeyId)!;
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const ct = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    v: ENCRYPTION_ENVELOPE_VERSION,
    kid: keyring.activeKeyId,
    iv: iv.toString("base64url"),
    tag: tag.toString("base64url"),
    ct: ct.toString("base64url"),
  };
}

export function decryptJson<T = unknown>(
  envelope: unknown,
  aad: string,
  env: NodeJS.ProcessEnv = process.env,
): T {
  if (!isEncryptedEnvelope(envelope)) throw new EnquiryCryptoError("invalid");
  const keyring = readEncryptionKeyring(env);
  if (!keyring) throw new EnquiryCryptoError("config");
  const key = keyring.keys.get(envelope.kid);
  if (!key) throw new EnquiryCryptoError("auth_failed");

  const iv = Buffer.from(envelope.iv, "base64url");
  const tag = Buffer.from(envelope.tag, "base64url");
  const ct = Buffer.from(envelope.ct, "base64url");
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
    throw new EnquiryCryptoError("invalid");
  }

  try {
    const decipher = createDecipheriv("aes-256-gcm", key, iv, { authTagLength: TAG_BYTES });
    decipher.setAuthTag(tag);
    decipher.setAAD(Buffer.from(aad, "utf8"));
    const plaintext = Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
    return JSON.parse(plaintext) as T;
  } catch {
    throw new EnquiryCryptoError("auth_failed");
  }
}

export function normalizePhoneForHmac(phone: string): string {
  let digits = phone.trim().replace(/\D/g, "");
  if (digits.startsWith("00") && digits.length > 9) {
    digits = digits.slice(2);
  }
  return digits;
}

function hmacDigest(key: Buffer, domain: string, value: string): string {
  return createHmac("sha256", key).update(`${domain}:${value}`, "utf8").digest("hex");
}

export function computeEnquiryHmacs(
  input: {
    name: string;
    phone: string;
    email: string | null;
    destination: string | null;
    travelDate: string | null;
    travellers: number | null;
    message: string | null;
    source: EnquirySource;
  },
  env: NodeJS.ProcessEnv = process.env,
): { hmacKeyId: string; fingerprintHmac: string; phoneHmac: string; emailHmac: string | null } {
  const keyring = readHmacKeyring(env);
  if (!keyring) throw new EnquiryCryptoError("config");
  const key = keyring.keys.get(keyring.activeKeyId)!;
  const canonicalPhone = normalizePhoneForHmac(input.phone);
  const canonicalEmail = input.email ? input.email.trim().toLowerCase() : null;
  const canonicalFingerprint = JSON.stringify([
    input.name,
    canonicalPhone,
    canonicalEmail,
    input.destination,
    input.travelDate,
    input.travellers,
    input.message,
    input.source,
  ]);
  return {
    hmacKeyId: keyring.activeKeyId,
    fingerprintHmac: hmacDigest(key, "rc-enquiry-fingerprint-v1", canonicalFingerprint),
    phoneHmac: hmacDigest(key, "rc-enquiry-phone-v1", canonicalPhone),
    emailHmac: canonicalEmail ? hmacDigest(key, "rc-enquiry-email-v1", canonicalEmail) : null,
  };
}

export function computeAllKeyringLookupHmacs(
  domain: "rc-enquiry-phone-v1" | "rc-enquiry-email-v1",
  normalizedValue: string,
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  const keyring = readHmacKeyring(env);
  if (!keyring) throw new EnquiryCryptoError("config");
  const digests: string[] = [];
  for (const key of keyring.keys.values()) {
    digests.push(hmacDigest(key, domain, normalizedValue));
  }
  return digests;
}

export function maskPhone(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length <= 4) return "****";
  const prefix = trimmed.startsWith("+") ? trimmed.slice(0, 3) + " " : "";
  const tail = trimmed.slice(-4);
  return `${prefix}${"*".repeat(Math.max(4, trimmed.length - prefix.length - 4))}${tail}`;
}
