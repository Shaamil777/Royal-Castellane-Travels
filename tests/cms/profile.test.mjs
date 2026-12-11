import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { actorId, testAuth } from "./test-auth.mjs";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && context.parentURL) {
      const source = new URL(specifier + ".ts", context.parentURL);
      if (source.protocol === "file:" && existsSync(source)) return nextResolve(source.href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { deriveFirstName, deriveInitials, resolveAdminProfile, validateProfileUpdate } = await import("../../lib/cms/profile.ts");
const { readSelfProfile, writeSelfProfile } = await import("../../lib/cms/profile-http.ts");

const origin = "https://cms.example.test";

test("resolveAdminProfile triggers first-login setup only when display name is missing or placeholder", () => {
  const newAdmin = resolveAdminProfile("Admin", { email: "john@royalcastellane.com" });
  assert.equal(newAdmin.needsProfileSetup, true);

  const emailPlaceholder = resolveAdminProfile("john@royalcastellane.com", { email: "john@royalcastellane.com" });
  assert.equal(emailPlaceholder.needsProfileSetup, true);

  const existingNamedAdmin = resolveAdminProfile("John Mathew", { email: "john@royalcastellane.com" });
  assert.equal(existingNamedAdmin.needsProfileSetup, false);
  assert.equal(existingNamedAdmin.displayName, "John Mathew");
  assert.equal(deriveFirstName(existingNamedAdmin.displayName), "John");
  assert.equal(deriveInitials(existingNamedAdmin.displayName), "JM");

  // Saved display name in user metadata persists even if email changes
  const completedAdmin = resolveAdminProfile("Admin", {
    email: "new-email@royalcastellane.com",
    userMetadata: {
      cms_display_name: "Sarah Thomas",
      cms_avatar_url: "https://res.cloudinary.com/demo/image/upload/sarah.webp",
      cms_profile_completed_at: "2026-12-09T10:00:00.000Z",
    },
  });
  assert.equal(completedAdmin.needsProfileSetup, false);
  assert.equal(completedAdmin.displayName, "Sarah Thomas");
  assert.equal(completedAdmin.avatarUrl, "https://res.cloudinary.com/demo/image/upload/sarah.webp");
});

test("validateProfileUpdate rejects privileged fields, XSS, and unsafe avatar URLs", () => {
  assert.equal(validateProfileUpdate({ displayName: "John Mathew", role: "super_admin" }).ok, false);
  assert.equal(validateProfileUpdate({ displayName: "John Mathew", id: actorId }).ok, false);
  assert.equal(validateProfileUpdate({ displayName: "John Mathew", is_active: true }).ok, false);
  assert.equal(validateProfileUpdate({ displayName: "<script>alert(1)</script>" }).ok, false);
  assert.equal(validateProfileUpdate({ displayName: "John Mathew", avatarUrl: "javascript:alert(1)" }).ok, false);

  const ok = validateProfileUpdate({
    displayName: "  John   Mathew  ",
    avatarUrl: "https://res.cloudinary.com/demo/image/upload/john.webp",
    avatarMediaId: null,
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.displayName, "John Mathew");
    assert.equal(ok.value.avatarUrl, "https://res.cloudinary.com/demo/image/upload/john.webp");
  }
});

test("profile HTTP endpoints enforce auth, same-origin, and self-only updates", async () => {
  let savedPayload = null;
  const auth = {
    ...testAuth({ profile: { id: actorId, display_name: "Admin", role: "editor", is_active: true } }),
    async updateSelfProfile(input) {
      savedPayload = input;
      return true;
    },
  };

  // GET returns profile without leaking user_id
  const getRes = await readSelfProfile({ auth });
  assert.equal(getRes.status, 200);
  const getBody = await getRes.json();
  assert.equal(getBody.role, "editor");
  assert.equal(getBody.needsProfileSetup, true);
  assert.equal("id" in getBody, false);

  // Foreign origin rejected
  const crossRes = await writeSelfProfile(
    new Request(origin + "/api/admin/profile", {
      method: "POST",
      headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: "John Mathew" }),
    }),
    { origin, auth },
  );
  assert.equal(crossRes.status, 403);

  // Valid self update succeeds
  const postRes = await writeSelfProfile(
    new Request(origin + "/api/admin/profile", {
      method: "POST",
      headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: "John Mathew",
        avatarUrl: "https://res.cloudinary.com/demo/image/upload/john.webp",
        avatarMediaId: null,
      }),
    }),
    { origin, auth },
  );
  assert.equal(postRes.status, 200);
  const postBody = await postRes.json();
  assert.equal(postBody.displayName, "John Mathew");
  assert.equal(postBody.needsProfileSetup, false);
  assert.equal(savedPayload.displayName, "John Mathew");
  assert.equal(savedPayload.avatarUrl, "https://res.cloudinary.com/demo/image/upload/john.webp");
});
