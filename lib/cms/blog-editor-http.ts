import "server-only";

import { checkCmsAccess } from "./access";
import type { AuthProvider } from "./auth/provider";
import { changeBlogDraft, isBlogResource } from "./blog-editor";
import { ContentError, type ContentRepository } from "./content";
import { privateJson, readAdminForm, sameOrigin } from "./request-security";
import { WebsiteFieldError } from "./website-editor";

const errors = { invalid: 400, unauthenticated: 401, forbidden: 403, conflict: 409, unavailable: 503 };

export async function writeBlogDraft(request: Request, resource: string, { origin, auth }: {
  origin: string | null; auth: (AuthProvider & { content: ContentRepository }) | null;
}) {
  if (!isBlogResource(resource)) return privateJson({ code: "invalid" }, 404);
  if (!origin) return privateJson({ code: "unavailable" }, 503);
  if (!sameOrigin(request, origin)) return privateJson({ code: "forbidden" }, 403);
  const access = await checkCmsAccess(auth, "content:write");
  if (access.status === 401) return privateJson({ code: "unauthenticated" }, 401);
  if (access.status === 403) return privateJson({ code: "forbidden" }, 403);
  if (access.status !== 200 || !auth) return privateJson({ code: "unavailable" }, 503);

  const form = await readAdminForm(request, 196608);
  if (!form) return privateJson({ code: "invalid", message: "The form could not be read. Check its length and try again." }, 400);
  const operation = form.get("kind");
  if (operation === "delete" && !access.admin.permissions.includes("content:delete")) {
    return privateJson({ code: "forbidden" }, 403);
  }
  try {
    return privateJson(await changeBlogDraft(auth.content, resource, form));
  } catch (error) {
    if (error instanceof WebsiteFieldError) return privateJson({ code: "invalid", message: error.detail }, 400);
    if (error instanceof ContentError) {
      const message = error.code === "conflict" && operation === "delete" && resource === "categories"
        ? "The category is in use by an article or the draft changed. Reload it before trying again."
        : error.code === "conflict" && operation === "delete" && resource === "articles"
          ? "The article or its blocks changed. Reload the draft before confirming deletion again." : undefined;
      return privateJson({ code: error.code, message }, errors[error.code]);
    }
    return privateJson({ code: "unavailable" }, 503);
  }
}
