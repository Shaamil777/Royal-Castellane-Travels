import "server-only";
import { cache } from "react";
import { revalidatePath, revalidateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { checkCmsAccess } from "./access";
import { cmsOrigin, createSupabaseProvider } from "./auth/supabase";
import type { Permission } from "./permissions";
import {
  createPublishServer,
  createSnapshotStorage,
  listPublishableDrafts,
  SNAPSHOT_CACHE_TAG,
  SNAPSHOT_REVALIDATE_PATHS,
} from "./publish";

export function revalidatePublishedSnapshot(): void {
  revalidateTag(SNAPSHOT_CACHE_TAG, { expire: 0 });
  for (const [path, type] of SNAPSHOT_REVALIDATE_PATHS) {
    revalidatePath(path, type);
  }
}

export async function cmsRouteDependencies() {
  const store = await cookies();
  return {
    origin: cmsOrigin(),
    auth: createSupabaseProvider({
      getAll: () => store.getAll(),
      setAll: (updates) => {
        for (const { name, value, options } of updates) store.set(name, value, options);
      },
    }),
  };
}

export async function publishRouteDependencies() {
  return {
    ...(await cmsRouteDependencies()),
    server: createPublishServer(),
    storage: createSnapshotStorage(),
    revalidate: revalidatePublishedSnapshot,
  };
}

const pageProvider = cache(async () => {
  const store = await cookies();
  return createSupabaseProvider({
    getAll: () => store.getAll(),
    setAll: () => {
      // Proxy refreshes the request cookies before Server Components render.
    },
  });
});

const pageAccess = cache(async () => checkCmsAccess(await pageProvider()));

export async function requireAdminPage(permission: Permission = "cms:read", path = "/admin") {
  const access = await pageAccess();
  if (access.status === 401) redirect("/admin/login?next=" + encodeURIComponent(path));
  if (access.status === 503) redirect("/admin/access-denied?reason=unavailable");
  if (access.status !== 200 || !access.admin.permissions.includes(permission)) redirect("/admin/access-denied");
  // A successful access check implies the request provider is configured.
  return { admin: access.admin, directory: (await pageProvider())! };
}

/**
 * Request-scoped deduplicated helpers so ProtectedLayout and child Server Component pages
 * never fire duplicate Supabase RPCs within the same navigation or router.refresh().
 */
export const getCachedUnreadCount = cache(async () => {
  const provider = await pageProvider();
  if (!provider?.enquiries.unreadCount) return null;
  return provider.enquiries.unreadCount().catch(() => null);
});

export const getCachedPublishableDrafts = cache(async () => {
  const provider = await pageProvider();
  if (!provider) return null;
  return listPublishableDrafts(provider.content).catch(() => null);
});
