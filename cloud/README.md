# Kobira PostgreSQL adapter

The Supabase path is separate from the local SQLite harness. Run `node build.mjs --cloud` for the production origin and `node cloud/login-test.mjs` for sign-in UI checks. Only the publishable key is bundled. Local tests use same-origin /sync. Verify redirects and a real login before releasing the website. Do not enable the backup prompt just because the function responds.

The checked-in SQL is the recorded migration. Do not reapply it to an initialized project. Only the server role can call the RPC. Edge verifies the user with Auth and binds the subject and session from the verified token. Revocation here denies Kobira sync, not provider-wide sign-out. Immutable full-book versions provide a current head, operation receipts and restore points. They do not protect against database loss and have no automatic pruning. The latest 50 are shown. Plan retention and independent backup before production.

Run from the repository root with Node 22 and a scoped management token injected via the secure environment, never the frontend:

* `node cloud/check.mjs check` runs transaction-rollback SQL assertions.
* `node cloud/ledger-test.mjs` exercises the shared ledger against real Postgres with random test identities and removes its own rows. This test is privileged and does not sign in via Auth.
* `node cloud/probe.mjs` checks public Auth capabilities, browser preflight and rejection without a session.
* `node cloud/deploy.mjs --deploy` bundles and deploys the function to the designated Kobira project, replacing the live version. Run only with explicit authorization.

Next gate: test verified sign-in from the approved app origin with isolated browser profiles, including revoked devices. Do not use real financial data for rehearsal.
