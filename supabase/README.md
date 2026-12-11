# CMS authentication · local development

Use a disposable Supabase stack with synthetic administrator accounts. The configuration and migration in this directory are for local verification. Do not link this directory to a hosted project or apply the migration to one.

## Start the local stack

1. Install or make available the Supabase CLI, Docker Desktop with a running Linux-container engine, Node.js, and the repository's pnpm version. Verify the engine with `docker info` and verify the CLI with `supabase --version`.
2. From the repository root, install the locked dependencies with `pnpm install --frozen-lockfile`.
3. Create a loopback-bound network once, then start the local stack on it.

   ```powershell
   docker network create --opt com.docker.network.bridge.host_binding_ipv4=127.0.0.1 rc-cms-local
   supabase start --network-id rc-cms-local
   supabase status
   ```

4. Make an ignored `.env.local` in the repository root. Set `CMS_ORIGIN=http://127.0.0.1:3000`. Set `CMS_SUPABASE_URL` to the local API URL and `CMS_SUPABASE_PUBLISHABLE_KEY` to the local publishable key or legacy anon key shown by the CLI. The CMS runtime requires no secret or service-role key.
5. Open local Studio at `http://127.0.0.1:54323`. Under Authentication, create and confirm the synthetic accounts below using disposable passwords of your choice. With the local database URL supplied by the CLI, run `psql "<LOCAL_DB_URL>" -v ON_ERROR_STOP=1 -f supabase/seed-admin-profiles.sql`. This attaches roles to existing Auth identities and preserves existing profile changes on reruns.
6. Run `pnpm dev --hostname 127.0.0.1 --port 3000`. Open `http://127.0.0.1:3000/admin`. Use an active synthetic account to sign in. Only a super administrator can use `/admin/administrators`.

| Synthetic Auth account | Profile |
|---|---|
| `super.one@example.test` | Active super administrator |
| `super.two@example.test` | Active super administrator for concurrency checks |
| `editor@example.test` | Active editor |
| `viewer@example.test` | Active viewer |
| `inactive@example.test` | Inactive editor |
| `no-profile@example.test` | Auth user with no CMS access |

An unknown role is rejected by the database constraint and covered separately by the authorization tests. Stop the disposable stack with `supabase stop`.

## Verification

- `node --conditions=react-server --test tests/cms/auth.test.mjs` runs the deterministic authorization tests using Node 26.
- Set `CMS_TEST_PG_BIN` to the PostgreSQL 17 binary directory and run `node tests/cms/postgres.mjs` to test the checked-in SQL in a temporary PostgreSQL cluster. It simulates Auth subjects at the database boundary.
- Run `pnpm build`, then `node tests/cms/browser.mjs` with Playwright and Chromium available. If Playwright is outside this workspace, set `CMS_PLAYWRIGHT_MODULE` to its installed module path. Optionally set `CMS_CHROMIUM_EXECUTABLE` to an installed Chromium binary. The test starts its own loopback Auth fixture and the production Next.js server. It exercises real Route Handlers and Supabase SSR cookie transport through that fixture.
- Repeat sign-in, refresh, revocation, no-store and permissions checks against the disposable local Supabase stack before using a hosted project. The fixture does not establish GoTrue or PostgREST compatibility.

The in-app login throttle is per process and per account, with a process-wide cap. Establish shared throttling, trusted client-IP handling, account provisioning and recovery, and the post-logout access-token replay policy before deploying the admin surface.
