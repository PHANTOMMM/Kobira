import chrome from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const url=process.env.KOBIRA_URL || `file://${process.cwd()}/Kobira-3.html`;
for(const [locale,timezoneId,expected] of [['en-US','Africa/Lagos','NGN'],['en-NG','UTC','NGN'],['en-US','America/New_York','USD'],['en-CA','America/Toronto','CAD']]){
 const browser=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args});
 try {
  const p=await browser.newPage({locale,timezoneId,viewport:{width:320,height:800}});
  p.setDefaultTimeout(6000);
  await p.goto(url);
  await p.getByText('See balance',{exact:true}).first().click();
  await p.locator('.sampleDue').waitFor();
  await p.getByText('Edit note',{exact:true}).first().click();
  assert.equal((await p.getByLabel('Example order and deposit').inputValue()).split(' for ')[1]?.split(' ')[0],expected,locale+' '+timezoneId);
  await p.goto(url+'#my');
  const preferred=p.getByLabel('Preferred currency');
  assert.equal(await preferred.inputValue(),expected,locale+' '+timezoneId);
  await p.getByLabel('Business name',{exact:true}).fill('Orbit');
  await preferred.selectOption('GBP');
  await p.getByText('Save settings',{exact:true}).click();
  await p.locator('dialog').waitFor({state:'hidden'});
  const summary=p.getByLabel('Summary currency'),chart=p.getByLabel('Chart currency');
  assert.equal(await summary.inputValue(),'GBP');
  assert.ok(await chart.isVisible(),'empty chart has currency picker');
  await chart.selectOption('NGN');
  assert.equal(await summary.inputValue(),'NGN');
  await summary.selectOption('USD');
  assert.equal(await chart.inputValue(),'USD');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.reload();
  assert.equal(await summary.inputValue(),'GBP');
  console.log('PASS',locale,timezoneId,expected,'switch and saved preference');
 }finally{await browser.close()}
}
