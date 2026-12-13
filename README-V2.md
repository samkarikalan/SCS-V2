# SCS V2 staging frontend 002

Upload this ZIP as a Cloudflare Pages direct upload to a separate V2 project. The root contains index.html. Never deploy over scs-main. Use HTTPS. The shared launcher links to /badminton/, /pickleball/, /tournaments/ and /scoreboard/.

Sign in with Google or LINE. Allow a pop-up and return to the original tab after provider consent. The existing Worker pilot page in the other tab can show a generic failure for a completed handoff. The original tab polls with a one-time verifier and exchanges its ticket for a module-specific session. Use the original tab to check success. Each module has its own session. The pilot only supplies account ID and membership count, so the display name is SCS Member. New users need no club. No V1 session reuse.

This is a staging build. The current Worker blocks legacy routes. Club data, synchronized tournament operations, subscription and other server features are unavailable. Report publishing stays disabled. Four absent background images use existing artwork. Local QR library is qrcode-generator 1.4.4 by Kazuhiko Arase, MIT licensed. No Worker code, credentials or database export is included.
