import chrome from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: await chrome.executablePath(),
  args: chrome.args,
});
try {
  const p = await b.newPage({viewport:{width:390,height:844},hasTouch:true});
  p.setDefaultTimeout(15000);
  await p.goto((process.argv[2] || `file://${process.cwd()}/Kobira-3.html`)+'#my');
  const sheet=p.locator('dialog[open]');
  await sheet.getByLabel('Business name').fill('Phantom');
  await sheet.getByLabel('What do you do?').selectOption('Retail');
  await sheet.getByLabel('Preferred currency').selectOption('NGN');
  for(const [width,height] of [[390,844],[320,568],[1280,800]]){
    await p.setViewportSize({width,height});
    await p.waitForTimeout(350);
    if(process.env.SHOTS)await p.screenshot({timeout:30000,path:`${process.env.SHOTS}${width}.png`});
    const box=await sheet.boundingBox();
    console.log(width,box);
    assert(box.height<=height*.76 && box.width<=Math.min(width,480));
    assert(await sheet.evaluate(el=>el.scrollWidth<=el.clientWidth));
    assert(!await sheet.getByLabel('Business time zone').isVisible());
    assert(await sheet.getByText('Save settings').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
  }
  await p.setViewportSize({width:320,height:568});
  await p.waitForTimeout(500);
  await sheet.getByText('Regional settings').click();
  await sheet.getByLabel('Business time zone').fill('Africa/Lagos');
  await sheet.getByText('Save settings').click();
  await sheet.waitFor({state:'hidden'});
  await p.locator('header button').click();
  await sheet.getByText('Regional settings').click();
  assert.equal(await sheet.getByLabel('Business time zone').inputValue(),'Africa/Lagos');
  await p.keyboard.press('Escape');
  await sheet.waitFor({state:'hidden'});
  console.log('PASS compact settings, disclosure, persistence, dismissal');
} finally { await b.close(); }
