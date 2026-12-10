import "server-only";

import type { EnquirySource } from "../enquiry";
import {
  computeEnquiryHmacs,
  decryptJson,
  encryptJson,
  enquiryNoteAad,
  enquiryPiiAad,
  isEncryptedEnvelope,
  type EnquiryPiiPayload,
} from "./enquiry-crypto";

export type LegacyOrEncryptedEnquiryRow = {
  id: string;
  request_id: string;
  pii_ciphertext: unknown;
  pii_key_id: string | null;
  name: string | null;
  phone: string | null;
  email: string | null;
  destination: string | null;
  travel_date: string | null;
  travellers: number | null;
  message: string | null;
  source: EnquirySource;
};

export type LegacyOrEncryptedNoteRow = {
  id: string;
  enquiry_id: string;
  body: string | null;
  body_ciphertext: unknown;
  body_key_id: string | null;
};

/**
 * Safely transforms a batch of legacy plaintext or historical-key encrypted enquiry/note rows
 * into fresh active-key AES-256-GCM envelopes + active-key HMACs, verifying round-trip decryption
 * before returning updates for persistence. Never logs plaintext PII or keys.
 */
export function prepareEnquiryRotationBatch(
  enquiries: readonly LegacyOrEncryptedEnquiryRow[],
  notes: readonly LegacyOrEncryptedNoteRow[],
  env: NodeJS.ProcessEnv = process.env,
) {
  const enquiryUpdates = enquiries.map((row) => {
    const aad = enquiryPiiAad(row.id);
    const pii: EnquiryPiiPayload = isEncryptedEnvelope(row.pii_ciphertext)
      ? decryptJson<EnquiryPiiPayload>(row.pii_ciphertext, aad, env)
      : {
          name: row.name ?? "",
          phone: row.phone ?? "",
          email: row.email ?? null,
          destination: row.destination ?? null,
          travel_date: row.travel_date ?? null,
          travellers: row.travellers ?? null,
          message: row.message ?? null,
        };

    const envelope = encryptJson(pii, aad, env);
    // Verify round-trip integrity before clearing plaintext or retiring old keys.
    const verified = decryptJson<EnquiryPiiPayload>(envelope, aad, env);
    if (verified.phone !== pii.phone || verified.name !== pii.name) {
      throw new Error("Enquiry backfill verification mismatch");
    }

    const hmacs = computeEnquiryHmacs(
      {
        name: pii.name,
        phone: pii.phone,
        email: pii.email,
        destination: pii.destination,
        travelDate: pii.travel_date,
        travellers: pii.travellers,
        message: pii.message,
        source: row.source,
      },
      env,
    );

    return {
      id: row.id,
      pii_ciphertext: envelope,
      pii_key_id: envelope.kid,
      fingerprint_hmac: hmacs.fingerprintHmac,
      phone_hmac: hmacs.phoneHmac,
      email_hmac: hmacs.emailHmac,
      hmac_key_id: hmacs.hmacKeyId,
    };
  });

  const noteUpdates = notes.map((row) => {
    const aad = enquiryNoteAad(row.id, row.enquiry_id);
    const body = isEncryptedEnvelope(row.body_ciphertext)
      ? decryptJson<string>(row.body_ciphertext, aad, env)
      : row.body ?? "";

    const envelope = encryptJson(body, aad, env);
    const verified = decryptJson<string>(envelope, aad, env);
    if (verified !== body) {
      throw new Error("Note backfill verification mismatch");
    }

    return {
      id: row.id,
      body_ciphertext: envelope,
      body_key_id: envelope.kid,
    };
  });

  return { enquiryUpdates, noteUpdates };
}
