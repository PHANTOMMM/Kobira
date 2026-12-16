import chrome from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const b=await chromium.launch({args:chrome.args,executablePath:await chrome.executablePath()});
try {
 const p=await b.newPage({viewport:{width:375,height:812}});
 p.setDefaultTimeout(15000);
 await p.goto('https://kobira.vercel.app/');
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 console.log('PASS production worker controlled');
 await p.context().setOffline(true);
 const res=await p.reload();assert(res.fromServiceWorker());
 await p.getByText('Sign in or create account',{exact:true}).first().waitFor();
 console.log('PASS production offline reload');
 const dialog=p.waitForEvent('dialog');
 await p.evaluate(()=>{const form=document.createElement('form');form.method='POST';form.action='/receive';form.enctype='multipart/form-data';const field=document.createElement('input');field.name='text';field.value='Synthetic offline share';form.append(field);document.body.append(form);form.submit()});
 const d=await dialog;const ok=d.message().includes('Open this share');await d.dismiss();assert(ok);console.log('PASS offline multipart share reached guest confirmation');
} finally {await b.close()}
