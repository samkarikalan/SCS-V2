# SCS V2 — live Google Drive authorization bridge (16 Dec 2026)

These four new files are a source-control record of the deployed bridge. Merge into the existing repository's `backup-server/` folder. No app UI file needs replacing. Do not redeploy the legacy root worker.js or import the server fragments from the browser. The previous seven server files are retained.

## Live deployment
- `scs-app-v2`: isolated `POST /v2/tournament/backup` route, `ScsBackupData` private named entrypoint, `BACKUP_OAUTH` service binding to `scs-backup-worker/BackupOAuth`, `SCS_DRIVE_CONNECT_ENABLED=true`.
- `scs-backup-worker`: private `BACKUP_DATA` service binding to `scs-app-v2/ScsBackupData`; PKCE state contains encrypted short-lived authorization proof; callback rechecks the current tournament session and exact parent grant; atomic state claim and completion; `GOOGLE_DRIVE_OAUTH_ENABLED=true`, **`BACKUPS_ENABLED=false`**. Original credential bindings preserved. Existing callback URL unchanged.
- SCSTDB-V2: `scs_drive_oauth_transaction.sql` applied. Do not rerun against the live database. New RPCs are service-role only. Tested transaction start, claim, replay rejection, wrong actor rejection, completion, disabled connection state, disconnect and cancellation. Test rolled back; no test connection or state remains.

## Test the connection
In the existing Tournament Manager of a published tournament, open Settings → Google Drive Backup → Connect Google Drive. Use an account allowed in Google Auth Platform Audience test users, grant Drive file access, return to SCS, and click Check connection. The pilot can connect and disconnect; it must not report automatic backups or backup execution as ready. Actual OAuth callback and live app login/scoring regression tests have not been exercised from this environment because public endpoint access is unavailable. The new source and binding names have been verified through Cloudflare's API.

## Source maintenance
`main-worker-drive-adapter.mjs` is an append-only source fragment relying on the existing main Worker functions; it is not a standalone deployment. `apply-drive-bridge.mjs` reproduces the source patches using the exact previous deployed main and backup modules (fails closed for mismatched sources); it does not upload or configure anything. The deployed versions already include these changes, so do not reapply them. Store secrets only in Cloudflare, not GitHub.

## Pending
Real Google authorization test, approved branding/publishing, job leasing/queue/scheduling, upload verification, retention, recovery overlay and full live regression tests. The OAuth connection stores mode/interval/retention but forces enabled=false until backup execution is ready. Settings, now, list, and download are intentionally unavailable in this pilot. Rollback: disable both OAuth/connect flags, leave BACKUPS_ENABLED false, or roll back to the preceding Worker versions if needed. No existing scoring/sync code was intentionally altered.
