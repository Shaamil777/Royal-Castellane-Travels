import "server-only";

import { isEnquiryStatus } from "../enquiry";
import { checkCmsAccess } from "./access";
import type { AuthProvider } from "./auth/provider";
import { uuid } from "./content-validation";
import { EnquiryError, parseEnquiryFilters, type EnquiryRepository } from "./enquiries";
import { adminRedirect, privateJson, readAdminForm, sameOrigin } from "./request-security";

type Dependencies = { origin: string | null; enquiries?: EnquiryRepository; auth?: AuthProvider | null };
const failure = (error: unknown) => error instanceof EnquiryError ? error.code : "unavailable";
const errors = { unauthenticated: 401, forbidden: 403, missing: 404, invalid: 400, conflict: 409, unavailable: 503 };

function reject(request: Request, deps: Dependencies) {
  if (!deps.origin) return privateJson({ error: "Service unavailable" }, 503);
  if (!sameOrigin(request, deps.origin)) return privateJson({ error: "Forbidden" }, 403);
  if (!deps.enquiries) return privateJson({ error: "Service unavailable" }, 503);
  return null;
}

export async function searchEnquiries(request: Request, deps: Dependencies) {
  const rejected = reject(request, deps);
  if (rejected) return rejected;
  const form = await readAdminForm(request);
  const input = form && parseEnquiryFilters(form);
  if (!input) return privateJson({ error: "Invalid filters" }, 400);
  try {
    return privateJson(await deps.enquiries!.list(input));
  } catch (error) {
    const code = failure(error);
    return privateJson({ error: "Enquiries unavailable" }, errors[code]);
  }
}

async function readBadgeCounts(enquiries: EnquiryRepository) {
  if (typeof enquiries.unreadCount !== "function") return null;
  try {
    const counts = await enquiries.unreadCount();
    return {
      unreadEnquiries: counts.unreadEnquiries,
      unreadNotifications: counts.unreadNotifications,
    };
  } catch {
    return null;
  }
}

export async function manageEnquiry(request: Request, id: string, deps: Dependencies) {
  const rejected = reject(request, deps);
  if (rejected) return rejected;
  if (!uuid(id)) return privateJson({ error: "Enquiry missing" }, 404);
  const wantsJson = request.headers.get("accept")?.includes("application/json") ?? false;
  const path = "/admin/enquiries/" + id.toLowerCase();
  // A URL-encoded 2,000-character note can expand past the default Auth form limit.
  const form = await readAdminForm(request, 24 * 1024);
  const operation = form?.get("operation");
  const allowed =
    operation === "status"
      ? ["operation", "revision", "status"]
      : operation === "note"
        ? ["operation", "body", "requestId"]
        : ["operation"];
  if (
    !form ||
    (operation !== "status" && operation !== "note" && operation !== "read" && operation !== "unread") ||
    [...form].some(([key]) => !allowed.includes(key) || form.getAll(key).length !== 1)
  ) {
    return wantsJson ? privateJson({ code: "invalid", error: "Invalid enquiry action." }, 400) : adminRedirect(path + "?error=invalid");
  }
  try {
    if (operation === "status") {
      const revision = form.get("revision") ?? "";
      const status = form.get("status");
      if (!/^\d{1,10}$/.test(revision) || !isEnquiryStatus(status)) throw new EnquiryError("invalid");
      await deps.enquiries!.setStatus(id, Number(revision), status);
      if (wantsJson) {
        const counts = await readBadgeCounts(deps.enquiries!);
        return privateJson({
          ok: true,
          operation: "status",
          status,
          revision: Number(revision) + 1,
          ...(counts ?? {}),
        });
      }
    } else if (operation === "note") {
      await deps.enquiries!.addNote(id, form.get("body") ?? "", form.get("requestId") ?? "");
      if (wantsJson) {
        return privateJson({ ok: true, operation: "note" });
      }
    } else {
      await deps.enquiries!.markRead?.(id, operation === "read");
      if (wantsJson) {
        const counts = await readBadgeCounts(deps.enquiries!);
        return privateJson({
          ok: true,
          operation,
          isRead: operation === "read",
          ...(counts ?? {}),
        });
      }
    }
    return adminRedirect(path + "?saved=" + operation);
  } catch (error) {
    const code = failure(error);
    if (wantsJson) {
      return privateJson({ code, error: code === "conflict" ? "The enquiry changed. Refresh and try again." : "The update could not be saved." }, errors[code]);
    }
    if (code === "unauthenticated") return adminRedirect("/admin/login?next=" + encodeURIComponent(path));
    if (code === "forbidden") return adminRedirect("/admin/access-denied");
    if (code === "missing") return privateJson({ error: "Enquiry missing" }, 404);
    return adminRedirect(path + "?error=" + code);
  }
}

export async function deleteEnquiryHttp(request: Request, id: string, deps: Dependencies) {
  const rejected = reject(request, deps);
  if (rejected) return rejected;
  if (!uuid(id)) return privateJson({ code: "missing", error: "Enquiry missing" }, 404);
  if (!deps.auth) return privateJson({ code: "unavailable", error: "Service unavailable" }, 503);

  const access = await checkCmsAccess(deps.auth, "administrators:manage");
  if (access.status === 401) return privateJson({ code: "unauthenticated", error: "Unauthenticated" }, 401);
  if (access.status === 403) return privateJson({ code: "forbidden", error: "Only Super Admins can permanently delete enquiries." }, 403);
  if (access.status !== 200) return privateJson({ code: "unavailable", error: "Service unavailable" }, 503);

  if (typeof deps.enquiries?.deleteEnquiry !== "function") {
    return privateJson({ code: "unavailable", error: "Enquiry deletion is unavailable." }, 503);
  }
  try {
    await deps.enquiries.deleteEnquiry(id);
    const counts = await readBadgeCounts(deps.enquiries);
    return privateJson({ ok: true, deleted: true, id: id.toLowerCase(), ...(counts ?? {}) });
  } catch (error) {
    const code = failure(error);
    return privateJson(
      {
        code,
        error:
          code === "forbidden"
            ? "Only Super Admins can permanently delete enquiries."
            : code === "missing"
              ? "This enquiry was already deleted."
              : "The enquiry could not be deleted. Please try again.",
      },
      errors[code],
    );
  }
}
