import "server-only";

import { checkCmsAccess } from "./access";
import type { AuthProvider } from "./auth/provider";
import { privateJson, readAdminForm, sameOrigin } from "./request-security";

export type PreviewHttpDeps = {
  origin: string | null;
  auth: Pick<AuthProvider, "identify" | "findProfile"> | null;
  enableDraftMode: () => Promise<void> | void;
  disableDraftMode: () => Promise<void> | void;
};

function safeRedirectTarget(value: unknown): string {
  if (typeof value !== "string") return "/";
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\") || trimmed.includes("\r") || trimmed.includes("\n")) {
    return "/";
  }
  return trimmed;
}

async function readPreviewInput(request: Request): Promise<{ action?: unknown; redirectTo?: unknown } | null> {
  const ct = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (ct === "application/json") {
    try {
      const data: unknown = await request.json();
      return data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  const form = await readAdminForm(request, 8192);
  if (!form) return null;
  return {
    action: form.get("action"),
    redirectTo: form.get("redirectTo"),
  };
}

export async function handlePreviewRequest(request: Request, deps: PreviewHttpDeps): Promise<Response> {
  if (!deps.origin) return privateJson({ code: "unavailable" }, 503);
  if (!sameOrigin(request, deps.origin)) return privateJson({ code: "forbidden" }, 403);

  const input = await readPreviewInput(request);
  if (!input) return privateJson({ code: "invalid" }, 400);

  const action = input.action === "disable" ? "disable" : input.action === "enable" ? "enable" : null;
  if (!action) return privateJson({ code: "invalid" }, 400);

  const redirectTo = safeRedirectTarget(input.redirectTo);

  if (action === "disable") {
    await deps.disableDraftMode();
    return privateJson({ ok: true, preview: false, redirectTo });
  }

  const access = await checkCmsAccess(deps.auth, "content:write");
  if (access.status === 401) return privateJson({ code: "unauthenticated" }, 401);
  if (access.status === 403) return privateJson({ code: "forbidden" }, 403);
  if (access.status !== 200) return privateJson({ code: "unavailable" }, 503);

  await deps.enableDraftMode();
  return privateJson({ ok: true, preview: true, redirectTo });
}
