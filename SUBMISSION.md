# Kobira | Engineering and evaluation notes

[Open the interactive demo](https://kobira.vercel.app/#demo) · [Judge walkthrough](README.md#try-it-without-an-account)

## Why this workflow

An order can arrive as a message, the payment as a screenshot and the cost as a receipt. Treating every file as a transaction double-counts money. Kobira lets an owner review the source, match it to an order and decide whether it changes the balance.

## Architecture

```mermaid
flowchart TD
  A[Typed note, conversation or file] --> B[Local extraction and interpretation]
  B --> C{Clear evidence?}
  C -->|No| D[Clarify or edit]
  D --> B
  C -->|Yes| E[Review draft]
  E -->|Owner confirms| F[Validate ledger operation]
  F --> G[(IndexedDB)]
  G --> H[Balances, stock, reports and invoices]
  G -->|Signed-in queue only| I[Authenticated sync function]
  I --> J[(Owner-scoped Postgres versions)]
```

| Layer | Responsibility |
| --- | --- |
| `studio.tsx`, `workspace.tsx`, `demo.mjs` | React interface, routing and isolated sample data. `#demo` creates `v3:demo` once. Reset checks the revision and replaces just that key in one transaction. Guest migration reads `v3:personal`, not the sample. |
| `imports.mjs`, `follow.tsx`, `inbox.mjs`, `threads.mjs` | Extract file or message content, suggest matches and flag potential duplicates for review. |
| `global.mjs`, `finance.mjs`, `currencies.mjs` | Validate writes, derive active events and calculate currency-specific balances and date-filtered cash flow. |
| `account.tsx`, `outbox.mjs`, `cloud/browser.tsx` | Optional authentication, explicit guest import, queued edits, retry and conflict handling. |
| `cloud/edge.mjs`, `cloud/sync.mjs`, `cloud/*.sql` | Verify identity and session, scope requests, validate changes and store versions. `service.mjs` and `vault.mjs` are a separate local test path. |
| `sw.js`, `stage.mjs`, `ocr-assets.mjs` | Cache the hosted shell and package additional tools. The scanner downloads on first use and is checked before caching. |

## AI usage and credits

**In the product.** `converse.mjs` and `threads.mjs` use local parsing and matching rules. `language.mjs` can ask a supported on-device language model for a constrained paraphrase. The model cannot post ledger entries. An independent check compares evidence and amounts; unclear wording should be clarified or entered manually. A question or Shadow Mode calculation should not create a transaction. No hosted LLM key is required for the demo.

Tesseract.js extracts text from images. PDF.js reads PDF content. The hosted voice-file path uses Transformers.js and the quantized Xenova Whisper Tiny English model in browser WebAssembly. Live dictation is different: browser speech recognition may use an external service. Review all extracted text, especially names, dates, slang and decimals.

**During development.** PHANTOM directed the product. Jay (Hermes Agent with OpenAI Codex) assisted with implementation, debugging, test design, simulated owner reviews and documentation. React, esbuild, Lucide, DM Sans, IndexedDB, Playwright, Chromium, Supabase and Vercel support the build, storage, testing or delivery. Demo data is fictional. Simulated reviews are not customer interviews or evidence of adoption.

## Financial checks

Amounts are stored in integer minor units with currency-specific precision. An order is not a receipt. Costs reduce cash flow, not customer debt. A correction reverses an earlier entry rather than counting both. Retrying the same operation must not add another payment.

For the initial rolling week, the naira book has **188,000 received**, **35,000 spent** and **153,000 net cash flow**. This is not a profit calculation. Outstanding balances total 167,000, including 20,000 overdue. The separate dollar order is 120 less 70 received. `demo-test.mjs` checks these relationships across a year boundary and leap day, inventory, rejected overpayment, replay and a non-posting discount preview.

## Simulated owner checks

Three AI reviewers took different roles. Two concurrent browser sessions were blocked by resource limits, so the tailor and boutique paths were rerun sequentially in `demo-ui-test.mjs`. These are functional checks, not interviews.

| Role | Try it | Expected result |
| --- | --- | --- |
| Tailor | Type `Sarah sent 13457`, review, then save | Nothing posts on review. Sarah's balance falls from NGN 70,000 to 56,543. |
| Boutique | Type `Ada bought 2 Hair bands paid 6000`, select **Handed over now**, confirm and save | Stock falls from 14 to 12. Reset restores 14. Payment alone does not mean delivery. |
| Designer | Select USD, open Amira in Work and review the invoice | USD 120 agreed, 70 credited, 50 due. The dashboard filters by currency, but Work still lists jobs across currencies. |

## Deployment and limits

- A Git push is not a deployment. The hosted build uses `node build.mjs --cloud`, then `node stage.mjs` with the required model assets. Publish only the resulting static release directory. Never publish the working tree, credentials or private archives. Backend deployment is separate.
- Local storage is not a private vault. Anyone using the same unlocked browser profile can see local records. Storage can be evicted. Reset does not revoke external shares. Use a separate profile on shared devices.
- Offline use requires prior setup. First-time model downloads need connectivity. Speech and optional AI vary by browser, language and device. Name matches and duplicate suggestions can be wrong.
- A Google handoff is not a completed login. Public email delivery and recovery, two physical phones syncing end to end, and scheduled restoration of populated production archives are not established by the automated demo checks. A successful test restore is not a disaster recovery guarantee.
- A reminder opens a draft, not proof of delivery. The ledger records owner-approved amounts, not bank-verified funds. This is not an audited accounting system.
