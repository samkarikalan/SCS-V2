# SCS V2 — Google Drive backup server update (16 Dec 2026)

This is an additive server-side patch against the supplied SCS-V2-main (6) / Staging-039 archive. Merge `backup-server/` into the repository root. No frontend files, service-worker caches, login, scoring or existing sync functions were modified. No keys or token values are included. These are server files, not browser scripts.

## Applied to live infrastructure

- Previously deployed `scs-backup-worker` OAuth callback: `https://scs-backup-worker.karikalan-indo.workers.dev/oauth/google/callback`. The administrator registered that URI in Google Cloud. The Worker has the Google client ID, secret, and encryption key; OAuth and backup execution remain disabled.
- Applied `scs_drive_backup_private_store.sql` and `scs_drive_backup_readonly_snapshot.sql` to SCSTDB-V2. These migrations are included for source control and other environments; do not run them again on SCSTDB-V2.
- Three new tables: OAuth state, connections, verified backup history. All enable RLS. Anonymous and authenticated roles have no read access; service role does. Snapshot and state-consumption functions are service-role only. No existing data was modified.
- Snapshot RPC reads the current canonical parent/event family plus related live-match rows in a single SQL statement, sanitizing sensitive field names recursively. Six parent snapshots were read successfully in an aggregate-only verification; up to four tournament rows and 19 live matches in the observed families. Wrong-club requests returned null; sample nested credentials were removed. This is not proof that every possible secret embedded in arbitrary data is excluded; review data before exporting.

## Source files

- `google-oauth.mjs`, `google-oauth.test.mjs`: OAuth/PKCE/encryption primitives and tests from the previous prepared stage (not present in original Staging-039 ZIP).
- `snapshot-store.mjs`, `snapshot-store.test.mjs`: authenticated server-only RPC reader and mocked tests; authorize must check actual session, club manager and parent grant, not merely a client-provided identity. It is not yet wired into either live Worker.
- Two SQL migrations above.

Run `node --test backup-server/*.test.mjs` on Node 22; all 10 tests passed locally.

## Remaining integration — do not enable backup prematurely

1. Use the actual current deployed `scs-app-v2` source and bindings; legacy root `worker.js` in the ZIP is NOT a substitute. Add isolated authenticated `/v2/tournament/backup` handler; authenticate the module-scoped V2 session, verify organizer eligibility (`scsCanManageMatchPasswords`), derive parent scope from canonical database row via `scs_setup_family_key`, and validate exact parent grant using `scs_access_valid`. Recheck at callback; never persist plaintext session/proof data. The frontend already has the endpoint contract in `GOOGLE_DRIVE_BACKUP_SETUP.md`.
2. Connect the private data adapter/service binding; implement atomic single-use state, reconnect/disconnect generation invalidation, connection settings, durable leases, retry/backoff, change detection, verified upload and retention (final backup retained). Keep OAuth and scheduler flags false until tested. Encrypt state authorization material, not only refresh tokens. Do not store or expose Google tokens in the frontend. The provided tables and modules are foundation, not a complete job adapter.
3. Use the v2 snapshot `rows` and `liveMatches` together; recovery must validate the family, overlay live scores using the existing `SCSLiveMatches.overlay` semantics before creating new local draft IDs, and test pending and approved results, including knockout. Current recovery UI only consumes rows; do not expose v2 snapshots for recovery until this is integrated. Verify court assignment and final backup semantics, size limits and larger uploads.
4. Complete genuine Google branding/privacy links, publish OAuth app when appropriate, and run real consent, manual upload, download/recovery, automatic backup with app closed, permission revocation, duplicate job, retention and existing sync/scoring regression tests. Do not set `GOOGLE_DRIVE_OAUTH_ENABLED` or `BACKUPS_ENABLED` true until the required authorization and storage code is deployed and tested.

No additional live Worker code was deployed in this update. Google Drive backup is not yet operational.
