# CMS Media Library

The admin library at `/admin/media` browses existing media and manages draft uploads. Viewers can browse published records and published usage. Editors and Super Admins can see draft and published usage, upload images, and edit draft alt text. Only Super Admins can delete unused drafts. Existing public assets and published records retain their IDs, paths, and metadata.

## Cloudinary setup

1. Create a dedicated Cloudinary product environment for this project in the developer account. Use dynamic folder mode and a server-side API key for that environment. Limit account access to operators responsible for storage.
2. Add these variables to the local server's private environment and to the approved hosting environment when deploying. Leave them empty to run without uploads. Keep local values in the ignored `.env.local` or a private environment manager, and restart Next.js after changing them.

   ```dotenv
   CLOUDINARY_CLOUD_NAME=
   CLOUDINARY_API_KEY=
   CLOUDINARY_API_SECRET=
   ```

3. The adapter uses signed Upload API requests, the canonical `res.cloudinary.com` delivery host, and the Cloudinary Admin API for metadata. It uploads to the `royal-castellane` asset folder with a generated public ID under `royal-castellane/`. Keep the original image format and dimensions. Review environment or preset transformations before enabling uploads, since the CMS checks them against the submitted file. [Cloudinary upload API](https://cloudinary.com/documentation/image_upload_api_reference) · [Cloudinary Admin API](https://cloudinary.com/documentation/admin_api)
4. Apply `20261205050000_cms_media_library.sql` with the usual PostgreSQL migration role in the intended environment after approval. It follows the existing private schemas and authenticated CMS RPC pattern, uses RLS with no browser role table grants, and requires the application and migration to be deployed together. Hosted migration application is a separate operation.

## Server authorization for media writes

Apply the Media Library migration and `20261205060000_cms_media_rpc_hardening.sql` in sequence in the same maintenance window, with the media route unavailable until both history entries are verified. The Media Library migration leaves the user RPC closed on a fresh apply. The hardening migration restricts its actions before granting execution, so a commit between the migrations cannot expose the earlier provider actions. Deploy the hardened route with the two migrations.

Set `CMS_MEDIA_SERVICE_KEY` to a Supabase secret API key (the `sb_secret_` format) for the exact project configured by `CMS_SUPABASE_URL`. Keep it in the server's secret store and use a dedicated key for rotation. Supabase maps secret keys to the privileged `service_role` database role. The key itself carries project-wide privilege, so keep it out of the browser, logs, and tracked files. The media adapter uses it only for the fixed `cms_media_server` RPC. Existing Cloudinary credentials remain server-only. Without the media key, browsing and draft alt-text editing still use the normal CMS session, and the server rejects upload and delete operations.

The ordinary `cms_media` RPC serves list, usage, and alt-text edit operations. Generic content save and delete RPCs also reject writes to the media resource. For an upload or deletion, the Next.js route verifies the request origin, user session, and active CMS profile. The server takes the actor ID from that verified session. The database allows the privileged RPC only for `service_role` and checks the actor's active role again under a row lock.

The privileged media transport is pinned to `https://ppiamjxkzgqrwjppuktt.supabase.co` for `royal-castellane-cms-dev`. It rejects redirects and disables privileged media writes for any other configured URL. Enabling those writes for a different Supabase project requires a separately reviewed change to the pinned origin.

A permitted upload consumes the database's five-minute budget and obtains a single-use permit for the actor before Cloudinary is called. Registration consumes that permit in the same database transaction as the media and provider metadata inserts. The permit expires after 15 minutes and stays server-side. An upload failure leaves the budget attempt charged and produces no media row. If an upload succeeds but registration fails or its response is lost, reconcile the immutable provider ID against `cms_private.content_media_storage` before retrying or removing an orphan. A lost response may follow a committed insert.

Registration requires the upload response to contain the exact `royal-castellane` asset folder and the public ID generated for that request. A rejected response can still leave an asset in Cloudinary. Use the upload time and Cloudinary's records to identify the asset in the intended product environment, verify its immutable asset ID, and compare it with the private CMS registry. Leave the asset in place if ownership or reference status is uncertain. Any removal requires separate approval.

Deletion reserves the current draft revision and acquires the media row lock used by the reference triggers. The server verifies Cloudinary absence before calling the privileged finalization action. A provider error or interrupted verification leaves the reservation pending and blocks new references. A Super Admin can retry the existing pending record with its current revision. If Cloudinary already removed the asset, a successful lookup confirming absence allows the server to finish the database removal. The database rechecks the active Super Admin role, revision, reservation, and references before removing the row. Avoid changing storage accounts while reservations are unresolved.

## File validation and references

JPEG, PNG and still WebP files are supported up to **4 MiB**, **12,000 px per side**, and **40 megapixels**. The route checks container structure and dimensions, then Cloudinary validates the uploaded image and returns metadata that must match the original. Avoid private or sensitive files because Cloudinary delivery URLs are public. Keep browser upload routes same-origin. The API holds at most 4 MiB plus 64 KiB of multipart overhead. A persistent counter allows eight upload attempts reaching the provider per administrator over five minutes, with an additional process-local request budget.

The pickers store normal CMS media UUIDs for website page heroes and social images, footer/site settings, section items, Destinations, Leadership, Blog covers, and Blog image blocks. The destination and blog schemas also have social image references, which are included in deletion checks. Existing per-record alt text overrides, image block metadata, and local responsive paths are retained. Legacy media records can omit file size and provider metadata. No public rendering or snapshot format changes are required for this milestone. Publishing, preview and rollback remain outside its scope.

## Deletion, recovery and rollback

The library displays each referencing record and whether it is a draft or published. Existing references protect an image regardless of record visibility. Deletion reserves the current draft revision in PostgreSQL while checking all references. Reference writes acquire the same media lock and reject a reserved image. The server checks the immutable provider identity in the configured Cloudinary account before deletion, then finalizes the database removal. Local draft records have no provider operation, and files in the repository remain in place.

If Cloudinary or the database times out after reservation, the draft remains pending and unavailable for new references. Reload and retry from that image's details as Super Admin. The server looks up the immutable provider ID before attempting deletion again. Restore the original account configuration if credentials were rotated to a different account before the deletion finished. If an image uploaded successfully but registration was not acknowledged, reconcile it by asset ID against the private registry before removing anything from Cloudinary. The adapter requests CDN invalidation. Cloudinary?s Admin API may require the provider to enable invalidation for the product environment. Older CDN copies can persist until caches expire.

An application rollback can leave the additive database migration in place. Before reverting the migration itself, stop uploads and edits, resolve pending storage removals, back up the storage registry and affected rows, and reconcile all uploaded records. Removing the registry or triggers while records depend on them would lose provenance and deletion protection. Use a separately reviewed follow-up migration if a schema rollback is required.

## Client ownership transition

Create a separate product environment in the client-owned account. Pause uploads and deletion, export the registry and its media UUIDs, and copy original assets into the new account using an approved server-side operation. Verify each new asset's identity, bytes, dimensions, URL and delivery before updating the linked media registry and URLs in a reviewed administrative migration. Keep existing media UUIDs, legacy local paths, alternate image fields, and content references. Resolve pending deletions before cutover and retain the old account until the new URLs and every consumer have been verified. Then change the three server-side variables together. Any future published snapshots containing old URLs would need a separately approved rebuild or compatibility plan.

## First real upload

After local migration rehearsal and project configuration, sign in as a development Editor or Super Admin. Upload a small disposable JPEG, PNG or WebP with meaningful alt text, then confirm the library displays its image, dimensions, format, file size and date. Confirm the same draft appears with a preview in an editor, save a draft reference, and verify its usage appears and prevents deletion. Remove the draft reference before testing Super Admin deletion. Confirm the asset and record are gone and recheck using a Viewer account. Automated storage tests use mocked Cloudinary responses.
