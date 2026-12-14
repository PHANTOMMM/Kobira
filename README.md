# Kobira

[Open Kobira](https://kobira.vercel.app/)

A responsive React website for projects, bookings, retail sales and expenses. Records are stored in the browser, not in this repository. Export a backup before moving devices or clearing site data. Use fictional records in the sample workspaces.

## Build

Use Node.js 22 and npm. Run `npm ci` then `node build.mjs`. The self-contained output is `Kobira-3.html`. Serve it as `index.html` over HTTPS. Publish only that file, not this directory. Deployment is separate from Git pushes.

## Checks

Run `node global-test.mjs`, `node conversation-test.mjs`, `node extras-test.mjs`, `node language-test.mjs`, `node trust.mjs`, `node verify.mjs` and `node test.mjs`. After building, run `node design-test.mjs`, `node focus-test.mjs`, `node journey.mjs`, `node recovery.mjs`, `node receipt-test.mjs` and `node docs-test.mjs` on Linux with Chromium support. Tests use synthetic data. Generated screenshots, invoices and browser files are not release assets.

## Structure

`workspace.tsx` and `studio.tsx` render the current dashboard and landing page. `global.mjs` validates ledger changes and currency calculations. `converse.mjs` and `language.mjs` interpret drafts. Speech recognition and optional on-device language features depend on browser support. Recorded payments are not bank verification. `main.tsx` and `landing.tsx` are historical components, not the current entry point.
