import "server-only";

export const privateCache = "private, no-store";
const allowedPaths = new Set([
  "/admin", "/admin/administrators", "/admin/enquiries", "/admin/content", "/admin/destinations", "/admin/leadership", "/admin/blog", "/admin/blog/categories", "/admin/media", "/admin/publish",
  "/admin/content/home", "/admin/content/about", "/admin/content/contact", "/admin/content/settings",
]);
const maxFormBytes = 8192;
const windowMs = 5 * 60_000;

export function safeAdminPath(value: string | null): string {
  return value && (allowedPaths.has(value) || /^\/admin\/enquiries\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value) || /^\/admin\/blog\/articles\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?:\?state=published)?$/i.test(value))
    ? value : "/admin";
}

export function sameOrigin(request: Request, origin: string): boolean {
  return request.headers.get("origin") === origin;
}

export function privateJson(body: object, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": privateCache } });
}

export function adminRedirect(location: string): Response {
  return new Response(null, { status: 303, headers: { Location: location, "Cache-Control": privateCache } });
}

export async function readAdminForm(request: Request, maxBytes = maxFormBytes): Promise<URLSearchParams | null> {
  const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/x-www-form-urlencoded" || !request.body) return null;

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let body = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(chunk.value, { stream: true });
    }
    return new URLSearchParams(body + decoder.decode());
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

// A local process budget supplements the provider's own rate limits.
export function createLoginLimiter(now = Date.now) {
  let expires = 0;
  let total = 0;
  const byAccount = new Map<string, number>();
  return function allowLogin(account: string): boolean {
    const current = now();
    if (current >= expires) {
      expires = current + windowMs;
      total = 0;
      byAccount.clear();
    }
    const attempts = byAccount.get(account) ?? 0;
    if (total >= 100 || attempts >= 8) return false;
    total += 1;
    byAccount.set(account, attempts + 1);
    return true;
  };
}
