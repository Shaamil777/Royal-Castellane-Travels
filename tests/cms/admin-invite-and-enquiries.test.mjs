import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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

const { inviteAdministrator } = await import("../../lib/cms/admin-invite-http.ts");
const { deleteEnquiryHttp, manageEnquiry } = await import("../../lib/cms/enquiry-admin-http.ts");
const { EnquiryError } = await import("../../lib/cms/enquiries.ts");

const origin = "https://cms.example.test";

test("inviteAdministrator allows Super Admin to invite Editor and Viewer, blocks Super Admin invites and lower roles", async () => {
  const invited = [];
  const provisioner = async (input) => {
    invited.push(input);
    return { ok: true };
  };

  const superAuth = testAuth({ profile: { id: actorId, display_name: "Super Admin", role: "super_admin", is_active: true } });
  const editorAuth = testAuth({ profile: { id: actorId, display_name: "Editor", role: "editor", is_active: true } });
  const viewerAuth = testAuth({ profile: { id: actorId, display_name: "Viewer", role: "viewer", is_active: true } });

  // Editor cannot invite
  const editorRes = await inviteAdministrator(
    new Request(origin + "/api/admin/administrators/invite", {
      method: "POST",
      headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", "Content-Type": "application/json" },
      body: JSON.stringify({ email: "a@royalcastellane.com", role: "editor" }),
    }),
    { origin, auth: editorAuth, provisioner },
  );
  assert.equal(editorRes.status, 403);

  // Viewer cannot invite
  const viewerRes = await inviteAdministrator(
    new Request(origin + "/api/admin/administrators/invite", {
      method: "POST",
      headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", "Content-Type": "application/json" },
      body: JSON.stringify({ email: "b@royalcastellane.com", role: "viewer" }),
    }),
    { origin, auth: viewerAuth, provisioner },
  );
  assert.equal(viewerRes.status, 403);

  // Cannot invite super_admin
  const superRoleRes = await inviteAdministrator(
    new Request(origin + "/api/admin/administrators/invite", {
      method: "POST",
      headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", "Content-Type": "application/json" },
      body: JSON.stringify({ email: "c@royalcastellane.com", role: "super_admin" }),
    }),
    { origin, auth: superAuth, provisioner },
  );
  assert.equal(superRoleRes.status, 400);

  // Super Admin can invite Editor and Viewer (and multiple accounts)
  for (const [email, role] of [
    ["editor1@royalcastellane.com", "editor"],
    ["viewer1@royalcastellane.com", "viewer"],
    ["editor2@royalcastellane.com", "editor"],
  ]) {
    const res = await inviteAdministrator(
      new Request(origin + "/api/admin/administrators/invite", {
        method: "POST",
        headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      }),
      { origin, auth: superAuth, provisioner },
    );
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.email, email);
    assert.equal(body.role, role);
  }
  assert.equal(invited.length, 3);
});

test("manageEnquiry returns async JSON for read/unread, status, archive, and conflict when Accept: application/json", async () => {
  const enquiryId = randomUUID();
  let readState = false;
  let currentStatus = "new";
  let currentRev = 2;

  const enquiries = {
    async markRead(_id, read) {
      readState = read;
    },
    async setStatus(_id, rev, next) {
      if (rev !== currentRev) throw new EnquiryError("conflict");
      currentStatus = next;
      currentRev += 1;
    },
    async addNote() {},
    async list() { return { entries: [], more: false }; },
    async detail() { return null; },
  };

  // Mark as read asynchronously (no 303 redirect)
  const readRes = await manageEnquiry(
    new Request(origin + "/api/admin/enquiries/" + enquiryId, {
      method: "POST",
      headers: {
        Origin: origin,
        "Sec-Fetch-Site": "same-origin",
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ operation: "read" }).toString(),
    }),
    enquiryId,
    { origin, enquiries },
  );
  assert.equal(readRes.status, 200);
  assert.deepEqual(await readRes.json(), { ok: true, operation: "read", isRead: true });
  assert.equal(readState, true);

  // Archive enquiry asynchronously
  const archiveRes = await manageEnquiry(
    new Request(origin + "/api/admin/enquiries/" + enquiryId, {
      method: "POST",
      headers: {
        Origin: origin,
        "Sec-Fetch-Site": "same-origin",
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ operation: "status", revision: "2", status: "archived" }).toString(),
    }),
    enquiryId,
    { origin, enquiries },
  );
  assert.equal(archiveRes.status, 200);
  assert.deepEqual(await archiveRes.json(), { ok: true, operation: "status", status: "archived", revision: 3 });
  assert.equal(currentStatus, "archived");

  // Stale revision returns 409 JSON conflict
  const conflictRes = await manageEnquiry(
    new Request(origin + "/api/admin/enquiries/" + enquiryId, {
      method: "POST",
      headers: {
        Origin: origin,
        "Sec-Fetch-Site": "same-origin",
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ operation: "status", revision: "2", status: "handled" }).toString(),
    }),
    enquiryId,
    { origin, enquiries },
  );
  assert.equal(conflictRes.status, 409);
  assert.equal((await conflictRes.json()).code, "conflict");
});

test("deleteEnquiryHttp allows Super Admin only and rejects Editor and Viewer with 403", async () => {
  const enquiryId = randomUUID();
  const deletedIds = [];
  const enquiries = {
    async deleteEnquiry(id) {
      deletedIds.push(id);
    },
  };
  const superAuth = testAuth({ profile: { id: actorId, display_name: "Super Admin", role: "super_admin", is_active: true } });
  const editorAuth = testAuth({ profile: { id: actorId, display_name: "Editor", role: "editor", is_active: true } });
  const viewerAuth = testAuth({ profile: { id: actorId, display_name: "Viewer", role: "viewer", is_active: true } });

  const editorRes = await deleteEnquiryHttp(
    new Request(origin + "/api/admin/enquiries/" + enquiryId, {
      method: "DELETE",
      headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", Accept: "application/json" },
    }),
    enquiryId,
    { origin, auth: editorAuth, enquiries },
  );
  assert.equal(editorRes.status, 403);

  const viewerRes = await deleteEnquiryHttp(
    new Request(origin + "/api/admin/enquiries/" + enquiryId, {
      method: "DELETE",
      headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", Accept: "application/json" },
    }),
    enquiryId,
    { origin, auth: viewerAuth, enquiries },
  );
  assert.equal(viewerRes.status, 403);

  const superRes = await deleteEnquiryHttp(
    new Request(origin + "/api/admin/enquiries/" + enquiryId, {
      method: "DELETE",
      headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", Accept: "application/json" },
    }),
    enquiryId,
    { origin, auth: superAuth, enquiries },
  );
  assert.equal(superRes.status, 200);
  assert.deepEqual(await superRes.json(), { ok: true, deleted: true, id: enquiryId });
  assert.deepEqual(deletedIds, [enquiryId]);
});
