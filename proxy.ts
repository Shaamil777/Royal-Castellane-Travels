import { type NextRequest, NextResponse } from "next/server";
import type { SetAllCookies } from "@supabase/ssr";
import { createSupabaseProvider, isCmsSessionCookie } from "@/lib/cms/auth/supabase";
import { privateCache } from "@/lib/cms/request-security";

export async function proxy(request: NextRequest) {
  const updates = new Map<string, Parameters<SetAllCookies>[0][number]>();
  const headers = new Headers();
  const path = request.nextUrl.pathname;

  if (!path.startsWith("/api/admin/auth/") && path !== "/admin/recovery" &&
      !path.startsWith("/admin/recovery/") && request.cookies.getAll().some(({ name }) => isCmsSessionCookie(name))) {
    const auth = createSupabaseProvider({
      getAll: () => request.cookies.getAll(),
      setAll: (cookies, cacheHeaders) => {
        for (const cookie of cookies) {
          updates.set(cookie.name, cookie);
          if (cookie.options.maxAge === 0) request.cookies.delete(cookie.name);
          else request.cookies.set(cookie.name, cookie.value);
        }
        for (const [name, value] of Object.entries(cacheHeaders)) headers.set(name, value);
      },
    });
    try {
      if (auth && !await auth.identify()) await auth.clearCookies();
    } catch {
      // The protected entry point fails closed if identity cannot be verified.
    }
  }

  const response = NextResponse.next({ request: { headers: request.headers } });
  headers.forEach((value, name) => response.headers.set(name, value));
  response.headers.set("Cache-Control", privateCache);
  for (const { name, value, options } of updates.values()) response.cookies.set(name, value, options);
  return response;
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
