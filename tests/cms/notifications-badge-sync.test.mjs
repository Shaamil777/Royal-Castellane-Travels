import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && context.parentURL) {
      const source = new URL(specifier + ".ts", context.parentURL);
      if (source.protocol === "file:" && existsSync(source)) return nextResolve(source.href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { handleNotificationsAction } = await import("../../lib/cms/notifications-http.ts");
const { actorId, testAuth } = await import("./test-auth.mjs");

const superAdminProfile = { id: actorId, display_name: "Synthetic Admin", role: "super_admin", is_active: true };

const origin = "http://127.0.0.1:3000";
const notifId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function makeRequest(fields, accept = "application/json") {
  const headers = { Origin: origin };
  if (accept) headers.Accept = accept;
  return new Request(origin + "/api/admin/notifications", {
    method: "POST",
    headers,
    body: new URLSearchParams(fields),
  });
}

test("handleNotificationsAction returns authoritative counts on JSON mark_read, mark_unread, and mark_all_read", async () => {
  let unreadNotifications = 3;
  const unreadEnquiries = 2;
  const auth = testAuth({ profile: superAdminProfile });

  const enquiries = {
    async markNotificationRead(id, read) {
      if (id === null && read) unreadNotifications = 0;
      else if (read) unreadNotifications = Math.max(0, unreadNotifications - 1);
      else unreadNotifications += 1;
    },
    async unreadCount() {
      return { unreadEnquiries, unreadNotifications };
    },
  };

  const r1 = await handleNotificationsAction(
    makeRequest({ action: "mark_read", notificationId: notifId }),
    { origin, auth, enquiries },
  );
  assert.equal(r1.status, 200);
  assert.deepEqual(await r1.json(), {
    ok: true,
    action: "mark_read",
    unreadEnquiries: 2,
    unreadNotifications: 2,
  });

  const r2 = await handleNotificationsAction(
    makeRequest({ action: "mark_unread", notificationId: notifId }),
    { origin, auth, enquiries },
  );
  assert.equal(r2.status, 200);
  assert.deepEqual(await r2.json(), {
    ok: true,
    action: "mark_unread",
    unreadEnquiries: 2,
    unreadNotifications: 3,
  });

  const r3 = await handleNotificationsAction(
    makeRequest({ action: "mark_all_read" }),
    { origin, auth, enquiries },
  );
  assert.equal(r3.status, 200);
  assert.deepEqual(await r3.json(), {
    ok: true,
    action: "mark_all_read",
    unreadEnquiries: 2,
    unreadNotifications: 0,
  });
});

test("handleNotificationsAction fails safely on backend error and preserves redirect for non-JSON forms", async () => {
  const auth = testAuth({ profile: superAdminProfile });

  const failed = await handleNotificationsAction(
    makeRequest({ action: "mark_read", notificationId: notifId }),
    {
      origin,
      auth,
      enquiries: {
        async markNotificationRead() {
          throw new Error("db down");
        },
        async unreadCount() {
          return { unreadEnquiries: 2, unreadNotifications: 2 };
        },
      },
    },
  );
  assert.equal(failed.status, 503);
  const failedBody = await failed.json();
  assert.equal(failedBody.ok, false);

  const invalid = await handleNotificationsAction(
    makeRequest({ action: "mark_read", notificationId: "not-a-uuid" }),
    {
      origin,
      auth,
      enquiries: {
        async markNotificationRead() {},
        async unreadCount() {
          return { unreadEnquiries: 0, unreadNotifications: 0 };
        },
      },
    },
  );
  assert.equal(invalid.status, 400);

  const formRedirect = await handleNotificationsAction(
    makeRequest({ action: "mark_all_read" }, "text/html"),
    {
      origin,
      auth,
      enquiries: {
        async markNotificationRead() {},
        async unreadCount() {
          return { unreadEnquiries: 0, unreadNotifications: 0 };
        },
      },
    },
  );
  assert.equal(formRedirect.status, 303);
  assert.equal(formRedirect.headers.get("location"), "/admin/notifications?saved=all_read");
});
