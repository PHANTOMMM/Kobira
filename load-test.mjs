import assert from 'node:assert/strict';
import fs from 'node:fs';
import chrome from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
const dir=process.argv[2];
const size=fs.statSync(dir+'/index.html').size;
assert(size<2e6,'Initial HTML too large: '+size);
const b=await chromium.launch({args:chrome.args,executablePath:await chrome.executablePath()});
try {
 const p=await b.newPage();let scans=0;
 await p.route('**/*',r=>{const path=new URL(r.request().url()).pathname;
 if(path==='/')return r.fulfill({path:dir+'/index.html'});
 if(/^\/tools\/ocr-[a-f0-9]+\.bin$/.test(path)&&++scans===1)return r.fulfill({path:dir+path});
 return r.abort()});
 await p.goto('https://kobira.local/');assert.equal(scans,0);
 const expected=JSON.parse(fs.readFileSync('Kobira-3.html','utf8').split('window.ocr=')[1].split(';</script>')[0]).map(x=>x.length);
 for(let i=0;i<2;i++){
 assert.deepEqual(await p.evaluate(async()=>{let [a,b]=await Promise.all([window.loadOcr(),window.loadOcr()]);return a===b?a.map(x=>x.length):[]}),expected);
 assert.equal(scans,1);await p.reload();}
 console.log('PASS on-demand scanner, concurrent and cached reload',size);
}finally{await b.close()}
