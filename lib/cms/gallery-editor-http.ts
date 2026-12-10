import "server-only";

import { checkCmsAccess } from "./access";
import type { AuthProvider } from "./auth/provider";
import { ContentError, type ContentRepository } from "./content";
import {
  addGalleryImageDraft,
  GalleryFieldError,
  readGalleryWorkspace,
  removeGalleryImageDraft,
  reorderGalleryDraft,
  restoreGalleryImageDraft,
  updateGalleryImageDraft,
} from "./gallery-editor";
import { privateJson, sameOrigin } from "./request-security";

const failures = { invalid: 400, unauthenticated: 401, forbidden: 403, conflict: 409, unavailable: 503 };

type Deps = {
  origin: string | null;
  auth: (AuthProvider & { content: ContentRepository }) | null;
};

export async function getGalleryHttp({ auth }: Pick<Deps, "auth">) {
  const access = await checkCmsAccess(auth, "content:write");
  if (access.status === 401) return privateJson({ code: "unauthenticated" }, 401);
  if (access.status === 403) return privateJson({ code: "forbidden" }, 403);
  if (access.status !== 200 || !auth) return privateJson({ code: "unavailable" }, 503);

  try {
    const workspace = await readGalleryWorkspace(auth.content);
    return privateJson({ ok: true, ...workspace });
  } catch (error) {
    if (error instanceof ContentError) return privateJson({ code: error.code }, failures[error.code]);
    return privateJson({ code: "unavailable" }, 503);
  }
}

export async function postGalleryHttp(request: Request, { origin, auth }: Deps) {
  if (!origin) return privateJson({ code: "unavailable" }, 503);
  if (!sameOrigin(request, origin)) return privateJson({ code: "forbidden" }, 403);
  const access = await checkCmsAccess(auth, "content:write");
  if (access.status === 401) return privateJson({ code: "unauthenticated" }, 401);
  if (access.status === 403) return privateJson({ code: "forbidden" }, 403);
  if (access.status !== 200 || !auth) return privateJson({ code: "unavailable" }, 503);

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return privateJson({ code: "invalid", message: "Invalid gallery request." }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return privateJson({ code: "invalid", message: "Could not parse gallery request." }, 400);
  }

  const action = body.action;
  try {
    if (action === "add") {
      const saved = await addGalleryImageDraft(auth.content, {
        mediaId: body.mediaId,
        label: body.label,
        caption: body.caption,
      });
      const workspace = await readGalleryWorkspace(auth.content);
      return privateJson({ ok: true, saved, ...workspace });
    }
    if (action === "update") {
      const saved = await updateGalleryImageDraft(auth.content, {
        itemKey: body.itemKey,
        mediaId: body.mediaId,
        label: body.label,
        caption: body.caption,
        revision: body.revision,
      });
      const workspace = await readGalleryWorkspace(auth.content);
      return privateJson({ ok: true, saved, ...workspace });
    }
    if (action === "reorder") {
      const result = await reorderGalleryDraft(auth.content, body.orderedKeys);
      const workspace = await readGalleryWorkspace(auth.content);
      return privateJson({ ok: true, ...result, ...workspace });
    }
    if (action === "remove") {
      const result = await removeGalleryImageDraft(
        auth.content,
        { itemKey: body.itemKey, revision: body.revision },
        { canDelete: access.admin.permissions.includes("content:delete") },
      );
      const workspace = await readGalleryWorkspace(auth.content);
      return privateJson({ ok: true, ...result, ...workspace });
    }
    if (action === "restore") {
      const saved = await restoreGalleryImageDraft(auth.content, { itemKey: body.itemKey });
      const workspace = await readGalleryWorkspace(auth.content);
      return privateJson({ ok: true, saved, ...workspace });
    }
    return privateJson({ code: "invalid", message: "Unsupported gallery action." }, 400);
  } catch (error) {
    if (error instanceof GalleryFieldError) {
      return privateJson({ code: "invalid", message: error.detail }, 400);
    }
    if (error instanceof ContentError) {
      return privateJson({ code: error.code }, failures[error.code]);
    }
    return privateJson({ code: "unavailable" }, 503);
  }
}
