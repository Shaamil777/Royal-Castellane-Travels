# Royal Castellane CMS · Hosted development operator runbook

Use this procedure only for a separately approved Supabase Cloud development project. Keep the CMS disconnected during migration and verification. **Never run `supabase/seed-admin-profiles.sql` or enable the local synthetic seed on a hosted project.** The local Supabase configuration and fixture accounts are for disposable development only.

## 1. Prepare the target and runner

- Record the approved development project reference, operator, change approval, backup or recovery point, and exact Supabase CLI version. Check the project reference shown by each operation. Use an explicit development target, never a default linked target or a production project.
- The repository has no CLI version pin. The Supabase CLI v3.5.0 source was reviewed for this procedure. It executes files with explicit transaction boundaries as written and records their history afterward. For ordinary transaction-compatible files without those boundaries, it batches the SQL and the history write together. Rehearse the selected version on a disposable stack and record which version was tested. [CLI v3.5.0 migration implementation](https://github.com/supabase/cli/blob/v3.5.0/apps/cli/src/command-internal/migration-apply.ts#L400-L530)
- Verify the migration session runs as the trusted project `postgres` role, the managed `auth.users`, `auth.uid()`, and `auth.jwt()` exist, and there are no conflicting CMS objects or unexpected migration versions.
- Disable public signups and anonymous sign-ins in hosted Auth. Enable the email/password provider for the approved users. Confirm Auth Site URL and any allowed redirect URLs for the intended development origin. Check these settings in the hosted project rather than pushing the loopback configuration.
- Enable the Data API with `public` exposed. Keep `cms_private` and `cms_rpc_private` out of exposed schemas. The application authenticates with a publishable key and each user's session. Neither bootstrap nor normal CMS operation requires adding a service-role key to the app. [Supabase Auth configuration](https://supabase.com/docs/guides/auth/general-configuration) · [Data API security](https://supabase.com/docs/guides/api/securing-your-api)

## 2. Apply the migrations in order

1. Review the pending migration list for the explicitly targeted development project. For a fresh project, expect `20261204000000_cms_admin_profiles.sql` followed by `20261204010000_cms_admin_security_hardening.sql`. Review unexpected versions or objects before proceeding.
2. Use the approved CLI runner for the pending migrations. Keep the original file byte-identical. The hardening migration uses the runner-managed transaction. The original file has its own transaction, so its schema can commit before the CLI records its history row. If execution fails or disconnects, stop and use the migration-history procedure below before retrying.
3. Verify that both versions are recorded and that the final objects match the hardening migration. Confirm that the public RPCs are invoker wrappers, their private implementations are definer functions owned by `postgres`, and the bootstrap function is private and operator-only. Confirm exactly one `true` write guard row and confirm effective schema, table, column, sequence, and function grants. Application roles must have no direct profile or audit writes. Authenticated users retain their own-profile read.
4. Confirm PostgREST sees the expected public RPC signatures and that both private schemas remain outside the Data API. Leave the CMS disconnected until bootstrap and verification are complete.

## 3. Bootstrap the first approved super administrator

1. Have the authorized Auth operator provision the explicitly approved user through hosted Supabase Auth and confirm the account can use the intended sign-in method. Verify the UUID and account identity in the approved development project's Auth user list. Confirm the same UUID in `auth.users` from the trusted database session. Do not grant a role based on an email match alone.
2. Record a nonblank, durable approval reference that identifies the authorized UUID, approving party, project, and operator in the change record. The database role in the marker may be shared and does not identify the person on its own. Do not put passwords, tokens, or keys in the approval reference or operator logs.
3. As the trusted database operator running as `postgres`, call the private one-time function with the verified UUID, approved display name, and approval reference. The placeholders below must be substituted through the operator's approved SQL tooling.

   ```sql
   SELECT cms_private.cms_bootstrap_super_admin(
     '<approved-auth-user-uuid>'::uuid,
     '<approved-display-name>',
     '<approval-reference>'
   );
   ```

   The function updates the same guard row as the management RPC. In one transaction it inserts the active `super_admin` profile and the durable marker. An error leaves both uncommitted. If the response is lost, inspect the marker and profile before deciding what happened. A consumed marker or existing active super administrator blocks the operation. Do not delete the marker to retry.

4. Verify exactly one bootstrap marker, and confirm that its UUID and approval reference match the change record. Verify the expected profile is active with role `super_admin` and that it is the sole active super administrator immediately after fresh bootstrap.

   ```sql
   SELECT count(*) AS marker_count FROM cms_private.admin_bootstrap;
   SELECT singleton, admin_id, approval_reference, bootstrapped_at, operator_db_role
   FROM cms_private.admin_bootstrap;

   SELECT id, role, is_active
   FROM public.admin_profiles
   WHERE id = '<approved-auth-user-uuid>'::uuid;

   SELECT count(*) AS active_super_admin_count
   FROM public.admin_profiles
   WHERE role = 'super_admin' AND is_active;
   ```

5. Connect the development CMS only after database checks pass. Sign in as the approved user using the configured development origin. Confirm `/admin`, the protected session endpoint, and `/admin/administrators` work with that identity. Test direct PostgREST denials with anonymous, inactive, editor, and viewer identities. Verify own-profile reads, audit attribution, stale revisions, and concurrent last-admin protection. Perform mutation and failure drills on a disposable verification target. Smoke-test the public routes after the CMS connection.

## 4. Reconcile migration history after an interrupted apply

Migration-history reconciliation concerns the schema version and has no role in administrator account recovery.

1. Pause migration attempts. Record the exact target and failure. Compare the CLI migration list with the actual object definitions, owners, RLS policies, grants, function signatures, and guard row on that target. For the original migration, compare against the preserved file and account for any independently confirmed later migration. Do not infer success from the existence of a single table.
2. If `20261204000000` is missing from history **and the original schema changes are fully committed and verified**, obtain approval for the history-only repair. With the approved v3 CLI, inspect the explicitly targeted project, then mark that version as applied. This operation records history and does not replay the migration's SQL.

   ```text
   supabase migration list --remote=<approved-development-project-ref>
   supabase migration repair 20261204000000 --status applied --remote=<approved-development-project-ref>
   supabase migration list --remote=<approved-development-project-ref>
   ```

3. If no SQL committed, leave history untouched and retry only after resolving the failure. If objects are partial, different, or uncertain, stop and approve a recovery or forward repair before recording history or retrying. Recheck history and schema together before resuming. Preserve profiles, audit rows, the guard, and any bootstrap marker. [CLI migration history repair](https://supabase.com/docs/reference/cli/supabase-migration-repair)

## 5. Recover from admin lockout

- Confirm the lockout is an access problem. A recorded active super-admin profile is insufficient if the Auth account cannot sign in. Verify the target project, approval reference, approved replacement or restored Auth UUID, and incident record before changing data.
- Use an approved, reviewed owner transaction as `postgres`. Acquire the same guard with `UPDATE cms_private.admin_change_guard SET singleton = true WHERE singleton` and require exactly one updated row. If the row is missing, stop and investigate. While holding the guard, recheck the Auth identity and current profiles, restore or provision access for the approved UUID, and increment the revision when updating an existing profile. Verify the resulting profile is an active `super_admin` before committing.
- Record the before and after state, Auth UUID, operator, approval, and outcome in the restricted recovery record. Recovery is a trusted owner operation and does not automatically run the normal management RPC's audit insert. Preserve the existing permission audit records and bootstrap marker. Do not rerun bootstrap or modify migration history to recover access.
- Verify successful sign-in and administrator access. If a migration caused the outage, keep access restricted until an approved forward repair is verified. Restore database behavior without reopening broad application grants or resetting bootstrap state.
