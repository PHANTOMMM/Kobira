import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  args: chrome.args,
  executablePath: await chrome.executablePath(),
});
try {
  const p = await b.newPage({ viewport: { width: 360, height: 800 } });
  p.setDefaultTimeout(5000);
  const origin = "https://kobira.vercel.app";
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.name));
  await p.route(origin + "/**", (r) =>
    r.request().isNavigationRequest()
      ? r.fulfill({ path: "Kobira-3.html", contentType: "text/html" })
      : r.abort(),
  );
  await p.goto(origin + "/?error=access_denied");
  await p
    .getByText("Sign in or create account", { exact: true })
    .first()
    .click();
  await p.getByText("Email me a sign-in link", { exact: true }).waitFor();
  assert.equal(
    await p.getByText("Continue with Google", { exact: true }).count(),
    1,
  );
  assert(!p.url().includes("error="));
  assert(
    (await p.locator("body").innerText()).includes("cancelled or expired"),
  );
  await p.getByText('Recover account',{exact:true}).click();
  await p.getByText('Send recovery link',{exact:true}).waitFor();
  await p.locator("input[type=email]").fill("invalid");
  assert(
    await p.locator("input[type=email]").evaluate((e) => !e.validity.valid),
  );
  await p.goto(origin + "/#account");
  await p.getByText("Sign in again", { exact: true }).first().waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS production-origin browser: cancelled login, email validation, Google available, signed-out access blocked",
  );
} finally {
  await b.close();
}
