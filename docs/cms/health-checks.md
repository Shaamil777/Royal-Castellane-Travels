# Royal Castellane CMS — Health Check Endpoints

## Liveness vs. Readiness

- **Liveness (`GET /api/health`)** verifies that the Next.js Node.js process is alive and able to handle HTTP requests. It never calls databases, Supabase, Cloudinary, or external services.
- **Readiness (`GET /api/health/ready`)** verifies that the application has valid required Supabase configuration and can reach Supabase PostgREST with a bounded read-only request.

Both endpoints are unauthenticated, server-only Node.js routes returning `Cache-Control: no-store`.

---

## Endpoints

### `GET /api/health`
- **Success**: HTTP `200`, `{"status":"ok"}`
- **Cache-Control**: `no-store`
- **Dependencies checked**: None.
- **Does not guarantee**: Database connectivity, environment completeness, authentication, publishing storage, or third-party integrations.

### `GET /api/health/ready`
- **Success**: HTTP `200`, `{"status":"ready"}`
- **Failure**: HTTP `503`, `{"status":"not_ready"}`
- **Cache-Control**: `no-store`
- **Required configuration checked**: Presence and syntax of `CMS_ORIGIN`, `CMS_SUPABASE_URL`, and `CMS_SUPABASE_PUBLISHABLE_KEY` (rejecting privileged `service_role` keys). No values or missing variable names are disclosed in responses.
- **Dependencies checked**:
  - **Supabase PostgREST** (`HEAD <CMS_SUPABASE_URL>/rest/v1/` with `apikey: <CMS_SUPABASE_PUBLISHABLE_KEY>`, `redirect: "error"`, `cache: "no-store"`): read-only check that never queries customer enquiries or CMS content, never mutates rows, and performs no retries.
  - **Cloudinary (optional)**: When configured (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`), performs a bounded read-only `GET /ping` check. Optional media degradation never fails core readiness (`200`).
- **Timeout behavior**: Enforces a strict `4,000ms` timeout (`AbortSignal.timeout`) combined with the incoming request `AbortSignal` (`request.signal`).
- **Does not guarantee**: Privileged `service_role` publishing RPC readiness (`CMS_PUBLISH_SERVICE_KEY`), snapshot object storage availability, active admin user sessions, or write permissions.

---

## Testing on Localhost

1. Build and start the local production server:
   ```powershell
   pnpm build
   pnpm start
   ```
2. Check liveness:
   ```powershell
   Invoke-WebRequest http://127.0.0.1:3000/api/health -UseBasicParsing
   ```
   Expected: `200 OK` with `{"status":"ok"}` and `Cache-Control: no-store`.
3. Check readiness:
   ```powershell
   Invoke-WebRequest http://127.0.0.1:3000/api/health/ready -UseBasicParsing
   ```
   Expected: `200 OK` (`{"status":"ready"}`) when Supabase is reachable, or `503 Service Unavailable` (`{"status":"not_ready"}`) when required configuration is missing/invalid or Supabase is unreachable.
