import chrome from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args});
try {
 const p=await b.newPage({offline:true});
 await p.goto('file://'+process.cwd()+'/Kobira-3.html#Service');
 await p.getByText('Scan receipt',{exact:true}).click();
 const img=await p.evaluate(()=>{let a=document.createElement('canvas');a.width=960;a.height=420;let c=a.getContext('2d');c.fillStyle='white';c.fillRect(0,0,960,420);c.fillStyle='black';c.font='52px Arial';['Paper House','2026-12-10','TOTAL USD 125.50'].forEach((t,i)=>c.fillText(t,50,90+105*i));return a.toDataURL().split(',')[1]});
 await p.locator('input[type=file]').setInputFiles({name:'paper.png',mimeType:'image/png',buffer:Buffer.from(img,'base64')});
 await p.getByLabel('Merchant').waitFor();
 const values=await p.locator('dialog input,dialog select').evaluateAll(els=>els.map(e=>e.value));
 for(const val of ['Paper House','2026-12-10','125.50','USD'])assert(values.includes(val),JSON.stringify(values));
 console.log('PASS offline receipt merchant, date, decimal total and currency');
} finally {await b.close()}
