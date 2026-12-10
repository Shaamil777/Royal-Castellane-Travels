import "server-only";

import { checkCmsAccess } from "./access";
import type { AuthProvider } from "./auth/provider";
import { ContentError, type ContentRepository } from "./content";
import { isRevision, uuid } from "./content-validation";
import { privateJson, readAdminForm, sameOrigin } from "./request-security";
import { isEditorArea, saveWebsiteDraftRecord, WebsiteFieldError } from "./website-editor";

const intakeLimit = 196608; // A full-size description can expand in URL-encoded transport.
const failures = { invalid: 400, unauthenticated: 401, forbidden: 403, conflict: 409, unavailable: 503 };

export async function writeWebsiteDraft(request: Request, area: string, { origin, auth }: {
  origin: string | null;
  auth: (AuthProvider & { content: ContentRepository }) | null;
}) {
  if (!isEditorArea(area)) return privateJson({ code: "invalid" }, 404);
  if (!origin) return privateJson({ code: "unavailable" }, 503);
  if (!sameOrigin(request, origin)) return privateJson({ code: "forbidden" }, 403);
  const access = await checkCmsAccess(auth, "content:write");
  if (access.status === 401) return privateJson({ code: "unauthenticated" }, 401);
  if (access.status === 403) return privateJson({ code: "forbidden" }, 403);
  if (access.status !== 200 || !auth) return privateJson({ code: "unavailable" }, 503);

  const form = await readAdminForm(request, intakeLimit);
  if (!form) return privateJson({ code: "invalid", message: "The form could not be read. Check its length and try again." }, 400);
  try {
    if (form.get("kind") === "delete") {
      if (!access.admin.permissions.includes("content:delete")) return privateJson({ code: "forbidden" }, 403);
      const id = form.get("id");
      const rawRev = form.get("revision");
      const revision = Number(rawRev);
      if (typeof id !== "string" || !uuid(id) || typeof rawRev !== "string" || !/^\d+$/.test(rawRev) || !isRevision(revision)) {
        return privateJson({ code: "invalid" }, 400);
      }
      await auth.content.deleteDraft("section_items", id.toLowerCase(), revision);
      return privateJson({ id: id.toLowerCase(), revision, deleted: true });
    }
    const saved = await saveWebsiteDraftRecord(auth.content, area, form);
    const response = privateJson({ revision: saved.revision });
    response.headers.set("X-CMS-Draft-Id", saved.id);
    return response;
  } catch (error) {
    if (error instanceof WebsiteFieldError) return privateJson({ code: "invalid", message: error.detail }, 400);
    if (error instanceof ContentError) return privateJson({ code: error.code }, failures[error.code]);
    return privateJson({ code: "unavailable" }, 503);
  }
}
