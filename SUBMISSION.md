# Kobira submission build, December 14, 2026

Local candidate only. No live credentials, cloud tenant, billing, production deployment or real customer migration. Existing main baseline c73df99. Source manifest in CHANGES.txt in the archive. For a guest demonstration use the included standalone build in a browser with IndexedDB. Browser storage is tied to its origin, so do not assume a downloaded file can access website data. The previous website has not been replaced. Keep manual exports private.

## Release gates
1. Guest and demo accessible without provider. Sign-in prompt gated on backend availability, not evidence of provider health. No live first-save prompt test.
2. Managed OIDC adapter implemented, not connected. Disabled, invalid callback and cross-origin cases tested. Real Google, verified email link, expiry, provider rate limits, recovery, account linking and unfinished form return not verified. Do not promise them.
3. Guest reload, separate fictional workspace and fresh profile checks passed. Guest records are accessible to anyone using that browser profile. Account sessions never import them automatically.
4. Local SQLite exact import retry and disjoint merge tests passed. Original retained. A disjoint merge remaps indexes and checks totals; shared history, name collisions and legacy merges are blocked, not resolved. No interrupted live upload test. Use empty accounts for legacy books.
5. Simulated response loss after a genuine database commit, repeat operation, scope checks and revision conflict passed. Full authorized book pulls, not incremental cursors. No remote cloud test.
6. SQLite snapshots on write. Preview of 70,000 did not alter 40,000; restoring returned 70,000 and kept the pre-restore 40,000 snapshot. Manual restore in a fresh profile passed on rerun after one click timeout. Same-database snapshots are not disaster recovery. No seven-day retention job or separate protected storage. Receipts and snapshots grow with use.
7. Clean persistent Chromium profile read USD 500 after A's USD 50 payment against USD 550. Other owner did not receive these records. Test sessions issued directly to local server, not real provider or physical phones. Revoke tested. Profile caches are not encrypted by the app.
8. Browser sync requests blocked, local queue persisted, restart online drained it. A competing edit stopped replay; explicit archive and reload showed USD 480. Archived work requires manual re-entry. Real service worker registration timed out, direct browser loopback was refused. Handler-only test used actual browser Cache Storage and checked shell bytes. No verified offline cold launch. Signed-in workspace needs an online session check after restart.
9. Local parser and model unavailable path tested, including Pidgin, negations, yesterday, ambiguous customers and combined payment/expense. No live on-device model available or remote fallback enabled. Browser speech recognition may use its own service.
10. Local OCR of generated test images, invalid image, retry and remove passed. Up to five images. Originals are temporary, not archived. Reviewed names, notes, references and record details may contain private information. No bank verification. Use one update per message, review uncertain OCR manually.
11. Sarah: message and transfer image combined, fabric linked, nothing posted before approval. Retrying the same approved operation left 40,000 due and 25,000 cost. Discount preview 25,000 due; another SQLite session still read 40,000. Re-pasting documents is not the same as retrying an operation. Check duplicate warnings. No persistent unfinished Inbox or dedicated batch history browser.
12. Reminder prepared at 40,000. Settlement in another tab blocked stale copy. Native phone sharing and delivery not tested.

## Reproduction
Node 22.22.2 (node:sqlite experimental warning), npm ci, node build.mjs. Run node with each listed .mjs filename below. These passed locally, not all in one uninterrupted run:

```
for t in global-test follow-test access-test continuity-test service-test extras-test conversation-test language-test trust test verify journey focus-test docs-test recovery design-test receipt-test browser-global submission-test devices-test; do node "$t.mjs" || exit 1; done
node shell-test.mjs --handlers
```
Full `node shell-test.mjs` remains an open gate. The screenshots are mobile Chromium viewports. The local service test uses a private Unix socket. Browser sync tests route requests to the actual handler with isolated test credentials. Test artifacts contain fictional data only.

## Required before release
Use one persistent Node process behind a same-origin HTTPS reverse proxy with private SQLite storage, encrypted backups and an approved retention policy. Run node service.mjs from the built project with private KOBIRA_DB, KOBIRA_SOCKET and KOBIRA_ORIGIN (canonical HTTPS origin, no trailing slash). Proxy only to this socket, not the source tree. Enforce request limits, login throttling, TLS and log redaction at the proxy. This is not a stateless static deployment. Keep OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET, OIDC_GOOGLE and OIDC_EMAIL server-side. Configure a managed OIDC application with Google and verified passwordless email connections, the connection parameter, PKCE and /callback; disable email-string auto-linking. Single process keeps login challenges in memory. Confirm provider support, origin, private storage, session isolation, backup restore, rate limits and physical phones in staging before launch. Do not put credentials in the HTML or in chat. No vendor payment API, coupons, staff roles or bank webhooks are in scope.

Security checks: access.mjs access (origin, provider, session), vault.mjs Vault.execute (bound SQL, owner, revision, receipt, snapshot), global.mjs apply/view (validation, amounts), follow.tsx scan (type, size, dimensions), service.mjs listen (allowlisted responses). See access-test, service-test, continuity-test, follow-test and submission-test. Not a security audit.
