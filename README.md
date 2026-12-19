# Kobira

**Bookkeeping for the way small businesses take orders.** A tailor can record a deposit, a fabric purchase and a customer balance without turning a chat into a spreadsheet. Kobira understands common English and Nigerian Pidgin phrases, shows a draft and leaves the decision to the owner.

[**Explore Saffron Studio**](https://kobira.vercel.app/#demo) · [Start with your own records](https://kobira.vercel.app/#my) · [Architecture, AI and limits](SUBMISSION.md)

## Try it without an account

Saffron Studio is a fictional Lagos clothing business with eight customers, three products, a styling appointment and a corrected expense. The demo uses the same ledger as a real business. It starts with **NGN 167,000** and **USD 50** outstanding, tracked separately. If someone has tried it in your browser, select **Reset demo** first.

| Try this | What to check |
| --- | --- |
| Select **Type**, enter `How much does Sarah owe?`, then **Check details**. | Her dress costs NGN 150,000. The NGN 80,000 deposit leaves NGN 70,000 due. Fabric is a business cost, not a payment. |
| Enter `Sarah sent 30k`. Review, **Confirm details**, then **Save all**. | Sarah now owes NGN 40,000. Total naira outstanding falls to NGN 137,000. Reload to check persistence. |
| Switch the summary to **USD**. | Amira still owes USD 50. Changing the view does not convert the naira records. |
| Open **Records & corrections** and select **Correction history**. | Trace the packaging expense back to the original entry. Only the corrected amount counts. |
| Choose **Reset demo** and confirm. | Restores the fictional business with dates relative to today in Lagos. Guest and signed-in books stay separate. |

<img src="docs/demo.png" width="310" alt="Saffron Studio demo on a narrow screen, showing five outstanding naira balances and shortcuts to Type, records and Catch-Up">

*Chromium phone-sized viewport, not a physical phone. Use fictional information only. Reset replaces this browser’s demo edits, not downloaded copies or messages shared outside Kobira.*

## From evidence to a record

**Catch-Up** brings messages, receipts and documents into a review queue. Check the customer, order and amount. A screenshot is evidence, not proof that money reached a bank. Reject duplicates or keep them as attachments. **Shadow Mode** previews discounts without changing the books. Invoice exports and reminder drafts use recorded balances.

## Run locally

Use Node.js 22.22.2 and npm. From a fresh checkout:

```sh
npm ci
node build.mjs
node demo-test.mjs
node --test finance-test.mjs global-test.mjs conversation-test.mjs unexpected-test.mjs
```

Open `Kobira-3.html` in a browser with IndexedDB and select **Try demo**. No account or provider credential is required. The local file includes the receipt scanner. Hosted voice-file and PDF import tools, service worker features and account services require the corresponding hosted assets or services.

On Linux with Chromium support, run `node demo-ui-test.mjs` after building. It exercises entry, a read-only query, confirmation, reload and reset. `node dashboard-test.mjs`, `node journey.mjs` and `node recovery.mjs` exercise reports, transaction review and local recovery. Browser tests use disposable profiles. Do not run provider integration tests against a personal book.

## Project guide

- [Engineering notes and AI disclosure](SUBMISSION.md): data flow, financial rules, tools, validation and known gaps.
- [Cloud adapter](cloud/README.md): deployment boundaries and database setup for maintainers.
- [Demo fixture](demo.mjs) and [accuracy checks](demo-test.mjs): inspect the entries and independently check the expected balances.

Guest data belongs to this browser profile and site origin. Export a backup before clearing site data or changing devices. Kobira does not move money or verify bank transfers.
