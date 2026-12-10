import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL("../../" + specifier.slice(2) + ".ts", import.meta.url).href, context);
    }
    if (specifier.startsWith(".") && context.parentURL) {
      const source = new URL(specifier + ".ts", context.parentURL);
      if (source.protocol === "file:" && existsSync(source)) return nextResolve(source.href, context);
    }
    return nextResolve(specifier, context);
  },
});

const {
  computeAllKeyringLookupHmacs,
  computeEnquiryHmacs,
  decryptJson,
  encryptJson,
  EnquiryCryptoError,
  enquiryNoteAad,
  enquiryPiiAad,
  maskPhone,
  normalizePhoneForHmac,
} = await import("../../lib/cms/enquiry-crypto.ts");
const { prepareEnquiryRotationBatch } = await import("../../lib/cms/enquiry-backfill.ts");
const { createEnquiryRepository } = await import("../../lib/cms/enquiries.ts");
const { testAuth, actorId } = await import("./test-auth.mjs");

const key1 = randomBytes(32).toString("base64");
const key2 = randomBytes(32).toString("base64");
const hmac1 = randomBytes(32).toString("base64");
const hmac2 = randomBytes(32).toString("base64");

const envV1 = {
  CMS_ENQUIRY_ENCRYPTION_KEYS: JSON.stringify({ k1: key1 }),
  CMS_ENQUIRY_ACTIVE_KEY_ID: "k1",
  CMS_ENQUIRY_HMAC_KEYS: JSON.stringify({ h1: hmac1 }),
  CMS_ENQUIRY_ACTIVE_HMAC_KEY_ID: "h1",
};

const envRotated = {
  CMS_ENQUIRY_ENCRYPTION_KEYS: JSON.stringify({ k1: key1, k2: key2 }),
  CMS_ENQUIRY_ACTIVE_KEY_ID: "k2",
  CMS_ENQUIRY_HMAC_KEYS: JSON.stringify({ h1: hmac1, h2: hmac2 }),
  CMS_ENQUIRY_ACTIVE_HMAC_KEY_ID: "h2",
};

test("S3 encryption: roundtrip, unique IVs, tamper rejection, AAD binding, and key validation", () => {
  const enqId = randomUUID();
  const aad = enquiryPiiAad(enqId);
  const payload = { name: "Synthetic Lead", phone: "+919876543210", email: "lead@example.test" };

  const e1 = encryptJson(payload, aad, envV1);
  const e2 = encryptJson(payload, aad, envV1);
  assert.equal(e1.v, 1);
  assert.equal(e1.kid, "k1");
  assert.notEqual(e1.iv, e2.iv);
  assert.notEqual(e1.ct, e2.ct);
  assert.deepEqual(decryptJson(e1, aad, envV1), payload);

  // Tampered ciphertext rejected
  const ctBuf = Buffer.from(e1.ct, "base64url");
  ctBuf[0] ^= 0xff;
  assert.throws(
    () => decryptJson({ ...e1, ct: ctBuf.toString("base64url") }, aad, envV1),
    (err) => err instanceof EnquiryCryptoError && err.code === "auth_failed",
  );

  // Tampered auth tag rejected
  const tagBuf = Buffer.from(e1.tag, "base64url");
  tagBuf[0] ^= 0xff;
  assert.throws(
    () => decryptJson({ ...e1, tag: tagBuf.toString("base64url") }, aad, envV1),
    (err) => err instanceof EnquiryCryptoError && err.code === "auth_failed",
  );

  // Wrong AAD (e.g. swapped record ID) rejected
  assert.throws(
    () => decryptJson(e1, enquiryPiiAad(randomUUID()), envV1),
    (err) => err instanceof EnquiryCryptoError && err.code === "auth_failed",
  );

  // Wrong key rejected
  assert.throws(
    () => decryptJson(e1, aad, { ...envV1, CMS_ENQUIRY_ENCRYPTION_KEYS: JSON.stringify({ k1: key2 }) }),
    (err) => err instanceof EnquiryCryptoError && err.code === "auth_failed",
  );

  // Missing or invalid keyring fails closed
  assert.throws(() => encryptJson(payload, aad, {}), (err) => err instanceof EnquiryCryptoError && err.code === "config");
  assert.throws(
    () => encryptJson(payload, aad, { CMS_ENQUIRY_ENCRYPTION_KEYS: JSON.stringify({ k1: "too-short" }), CMS_ENQUIRY_ACTIVE_KEY_ID: "k1" }),
    (err) => err instanceof EnquiryCryptoError && err.code === "config",
  );

  // Historical key remains decryptable after rotation
  assert.deepEqual(decryptJson(e1, aad, envRotated), payload);
});

test("S3 HMAC: deterministic matching, domain separation, phone normalization, and keyring lookup", () => {
  assert.equal(normalizePhoneForHmac("+91 98765-43210"), "919876543210");
  assert.equal(normalizePhoneForHmac("0091 9876543210"), "919876543210");

  const baseInput = {
    name: "Synthetic Lead",
    phone: "+91 98765 43210",
    email: "Lead@Example.Test",
    destination: "Kerala",
    travelDate: "2026-12-20",
    travellers: 2,
    message: "Trip note",
    source: "contact",
  };

  const hA = computeEnquiryHmacs(baseInput, envV1);
  const hB = computeEnquiryHmacs({ ...baseInput, phone: "00919876543210", email: "lead@example.test" }, envV1);
  assert.equal(hA.fingerprintHmac, hB.fingerprintHmac);
  assert.equal(hA.phoneHmac, hB.phoneHmac);
  assert.equal(hA.emailHmac, hB.emailHmac);
  assert.notEqual(hA.phoneHmac, hA.fingerprintHmac);

  const hOther = computeEnquiryHmacs(baseInput, envRotated);
  assert.notEqual(hA.phoneHmac, hOther.phoneHmac);

  const lookupDigests = computeAllKeyringLookupHmacs("rc-enquiry-phone-v1", "919876543210", envRotated);
  assert.equal(lookupDigests.length, 2);
  assert.equal(lookupDigests.includes(hA.phoneHmac), true);
  assert.equal(lookupDigests.includes(hOther.phoneHmac), true);
});

test("S3 backfill & key rotation: legacy plaintext -> k1 -> k2 re-encryption and HMAC rotation", () => {
  const enqId = randomUUID();
  const noteId = randomUUID();
  const legacyRow = {
    id: enqId,
    request_id: randomUUID(),
    pii_ciphertext: null,
    pii_key_id: null,
    name: "Legacy Traveler",
    phone: "+919876500001",
    email: "legacy@example.test",
    destination: "Munnar",
    travel_date: "2026-12-25",
    travellers: 4,
    message: "Legacy request",
    source: "contact",
  };
  const legacyNote = {
    id: noteId,
    enquiry_id: enqId,
    body: "Call after 5 PM",
    body_ciphertext: null,
    body_key_id: null,
  };

  // Step 1: Backfill legacy plaintext with k1/h1
  const batch1 = prepareEnquiryRotationBatch([legacyRow], [legacyNote], envV1);
  assert.equal(batch1.enquiryUpdates[0].pii_key_id, "k1");
  assert.equal(batch1.enquiryUpdates[0].hmac_key_id, "h1");
  assert.equal(batch1.noteUpdates[0].body_key_id, "k1");

  // Step 2: Rotate from k1/h1 -> k2/h2 using historical + active keyring
  const encryptedRow = {
    ...legacyRow,
    name: null,
    phone: null,
    email: null,
    destination: null,
    travel_date: null,
    travellers: null,
    message: null,
    pii_ciphertext: batch1.enquiryUpdates[0].pii_ciphertext,
    pii_key_id: "k1",
  };
  const encryptedNote = {
    ...legacyNote,
    body: null,
    body_ciphertext: batch1.noteUpdates[0].body_ciphertext,
    body_key_id: "k1",
  };
  const batch2 = prepareEnquiryRotationBatch([encryptedRow], [encryptedNote], envRotated);
  assert.equal(batch2.enquiryUpdates[0].pii_key_id, "k2");
  assert.equal(batch2.enquiryUpdates[0].hmac_key_id, "h2");
  assert.equal(batch2.noteUpdates[0].body_key_id, "k2");
  assert.equal(
    decryptJson(batch2.enquiryUpdates[0].pii_ciphertext, enquiryPiiAad(enqId), envRotated).phone,
    "+919876500001",
  );
  assert.equal(decryptJson(batch2.noteUpdates[0].body_ciphertext, enquiryNoteAad(noteId, enqId), envRotated), "Call after 5 PM");
});

test("S3 authorized decryption: anonymous & viewer denied; editor gets masked list and full detail phone", async (t) => {
  const prev = Object.fromEntries(Object.keys(envV1).map((k) => [k, process.env[k]]));
  t.after(() => {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
  Object.assign(process.env, envV1);

  const enqId = randomUUID();
  const noteId = randomUUID();
  const piiCipher = encryptJson(
    {
      name: "Authorized Customer",
      phone: "+919876543210",
      email: "cust@example.test",
      destination: "Alleppey",
      travel_date: "2026-12-28",
      travellers: 2,
      message: "Houseboat enquiry",
    },
    enquiryPiiAad(enqId),
    envV1,
  );
  const noteCipher = encryptJson("Internal follow-up note", enquiryNoteAad(noteId, enqId), envV1);

  const fakeRpc = async (name) => {
    if (name === "cms_enquiry_list_v2") {
      return {
        data: [
          {
            id: enqId,
            pii_ciphertext: piiCipher,
            pii_key_id: "k1",
            status: "new",
            source: "contact",
            received_at: "2026-12-07T10:00:00Z",
          },
        ],
        error: null,
      };
    }
    if (name === "cms_enquiry_detail") {
      return {
        data: {
          enquiry: {
            id: enqId,
            pii_ciphertext: piiCipher,
            pii_key_id: "k1",
            status: "new",
            source: "contact",
            received_at: "2026-12-07T10:00:00Z",
            revision: 0,
            updated_at: "2026-12-07T10:00:00Z",
          },
          notes: [
            {
              id: noteId,
              body_ciphertext: noteCipher,
              body_key_id: "k1",
              actor_name: "Editor",
              created_at: "2026-12-07T10:05:00Z",
            },
          ],
          history: [],
        },
        error: null,
      };
    }
    return { data: null, error: null };
  };

  // Anonymous & Viewer denied
  await assert.rejects(
    () =>
      createEnquiryRepository(
        testAuth({ token: null, profile: { id: actorId, display_name: "Ed", role: "editor", is_active: true } }),
        fakeRpc,
      ).detail(enqId, 1),
    (err) => err.code === "unauthenticated",
  );
  await assert.rejects(
    () =>
      createEnquiryRepository(
        testAuth({ profile: { id: actorId, display_name: "Vw", role: "viewer", is_active: true } }),
        fakeRpc,
      ).list({ status: null, from: null, to: null, search: null, page: 1 }),
    (err) => err.code === "forbidden",
  );

  // Editor receives masked phone in list and full decrypted phone in detail
  const repo = createEnquiryRepository(
    testAuth({ profile: { id: actorId, display_name: "Ed", role: "editor", is_active: true } }),
    fakeRpc,
  );
  const listPage = await repo.list({ status: null, from: null, to: null, search: null, page: 1 });
  assert.equal(listPage.entries[0].phone, maskPhone("+919876543210"));
  assert.equal(listPage.entries[0].phone.includes("987654"), false);

  const detail = await repo.detail(enqId, 1);
  assert.equal(detail.enquiry.phone, "+919876543210");
  assert.equal(detail.enquiry.email, "cust@example.test");
  assert.equal(detail.notes[0].body, "Internal follow-up note");
});
