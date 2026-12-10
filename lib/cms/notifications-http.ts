import "server-only";

import { checkCmsAccess } from "./access";
import type { AuthProvider } from "./auth/provider";
import { uuid } from "./content-validation";
import type { EnquiryRepository } from "./enquiries";
import { adminRedirect, privateJson, readAdminForm, sameOrigin } from "./request-security";

export type NotificationHttpDeps = {
  origin: string | null;
  auth: Pick<AuthProvider, "identify" | "findProfile"> | null;
  enquiries: Pick<EnquiryRepository, "markNotificationRead" | "unreadCount"> | null;
};

export async function handleNotificationsUnreadCount(
  deps: Pick<NotificationHttpDeps, "auth" | "enquiries">,
): Promise<Response> {
  const access = await checkCmsAccess(deps.auth, "enquiries:read");
  if (access.status === 401) return privateJson({ error: "Unauthorized" }, 401);
  if (access.status === 403) return privateJson({ error: "Forbidden" }, 403);
  if (access.status !== 200 || !deps.enquiries?.unreadCount) {
    return privateJson({ error: "Service unavailable" }, 503);
  }
  try {
    const counts = await deps.enquiries.unreadCount();
    return privateJson(
      {
        unreadEnquiries: Math.max(0, Number(counts.unreadEnquiries) || 0),
        unreadNotifications: Math.max(0, Number(counts.unreadNotifications) || 0),
      },
      200,
    );
  } catch {
    return privateJson({ error: "Service unavailable" }, 503);
  }
}

export async function handleNotificationsAction(
  request: Request,
  deps: NotificationHttpDeps,
): Promise<Response> {
  if (!deps.origin) return privateJson({ error: "Service unavailable" }, 503);
  if (!sameOrigin(request, deps.origin)) return privateJson({ error: "Forbidden" }, 403);

  const access = await checkCmsAccess(deps.auth, "enquiries:read");
  if (access.status === 401) return privateJson({ error: "Unauthorized" }, 401);
  if (access.status === 403) return privateJson({ error: "Forbidden" }, 403);
  if (access.status !== 200 || !deps.enquiries) return privateJson({ error: "Service unavailable" }, 503);

  const form = await readAdminForm(request, 8192);
  const action = form?.get("action");
  if (!form || !action) {
    return adminRedirect("/admin/notifications?error=invalid");
  }

  try {
    if (action === "mark_read" || action === "mark_unread") {
      const id = form.get("notificationId");
      if (!id || !uuid(id)) return adminRedirect("/admin/notifications?error=invalid");
      await deps.enquiries.markNotificationRead?.(id, action === "mark_read");
      return adminRedirect("/admin/notifications?saved=read");
    }

    if (action === "mark_all_read") {
      await deps.enquiries.markNotificationRead?.(null, true);
      return adminRedirect("/admin/notifications?saved=all_read");
    }

    return adminRedirect("/admin/notifications?error=invalid");
  } catch {
    return adminRedirect("/admin/notifications?error=unavailable");
  }
}
