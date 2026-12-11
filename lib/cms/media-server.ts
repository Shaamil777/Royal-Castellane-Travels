import "server-only";

import { readTrustedSupabaseOrigin } from "./auth/supabase";
import { ContentError, contentRpcError } from "./content";
import { isRevision, object, uuid } from "./content-validation";

export type MediaServer = (action: "budget" | "register" | "reserve" | "finish", actorId: string, input?: {
  id?: string; revision?: number; permit?: string; values?: Record<string, unknown>;
}) => Promise<unknown>;

export function mediaServer(fetcher: typeof fetch = fetch): MediaServer | null {
  const trustedOrigin = readTrustedSupabaseOrigin();
  const key = process.env.CMS_MEDIA_SERVICE_KEY;
  if (!trustedOrigin || !key || !/^sb_secret_\S+$/.test(key)) return null;

  return async (action, actorId, input = {}) => {
    if (!uuid(actorId) || (input.id !== undefined && !uuid(input.id)) ||
        (input.revision !== undefined && !isRevision(input.revision)) ||
        (input.permit !== undefined && !uuid(input.permit))) throw new ContentError("invalid");

    let response: Response;
    let payload: unknown;
    try {
      response = await fetcher(new URL("/rest/v1/rpc/cms_media_server", trustedOrigin), {
        method: "POST",
        headers: { apikey: key, "Content-Type": "application/json" },
        body: JSON.stringify({
          p_action: action, p_actor_id: actorId, p_id: input.id ?? null,
          p_revision: input.revision ?? null, p_values: input.values ?? null, p_permit: input.permit ?? null,
        }),
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (response.redirected || (response.status >= 300 && response.status < 400)) throw new ContentError("unavailable");
      payload = await response.json();
    } catch {
      throw new ContentError("unavailable");
    }
    if (!response.ok) {
      throw contentRpcError(object(payload) && typeof payload.code === "string" ? payload.code : undefined);
    }
    return payload;
  };
}
