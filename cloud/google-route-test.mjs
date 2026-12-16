import chrome from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
const b=await chromium.launch({args:chrome.args,executablePath:await chrome.executablePath()});
try{
 const p=await b.newPage({viewport:{width:375,height:812}});
 p.setDefaultTimeout(11000);
 p.on('response',r=>{if(r.request().isNavigationRequest()) console.log(new URL(r.url()).hostname,r.status())});
 p.on('domcontentloaded',async()=>console.log((await p.title()).slice(0,55)));
 await p.goto('https://kobira.vercel.app/');
 await p.getByText('Sign in or create account',{exact:true}).first().click();
 await p.getByText('Continue with Google',{exact:true}).first().click();
 await p.waitForURL(u=>u.hostname==='accounts.google.com',{waitUntil:'domcontentloaded'});
 await p.getByText('Email or phone',{exact:true}).or(p.getByText('Choose an account',{exact:true})).first().waitFor();
 console.log('PASS production Google sign-in handoff, before account selection');
}catch(e){console.log(e.name,'Google handoff not verified');process.exitCode=1}finally{await b.close()}
