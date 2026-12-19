import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

// Self-contained because this function is embedded in the hosted HTML.
function installScanner(url, digest) {
  let pending;
  async function unpack(response) {
    const bytes = await response.arrayBuffer();
    const actual = await crypto.subtle.digest('SHA-256', bytes);
    if (btoa(String.fromCharCode(...new Uint8Array(actual))) !== digest) throw Error('Scanner download incomplete. Please retry.');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).json();
  }
  async function load() {
    let cache;
    try {
      cache = await caches.open('kobira-scanner-1');
      const cached = await cache.match(url);
      if (cached) return await unpack(cached);
    } catch { /* Storage may be unavailable or evicted. */ }
    const response = await fetch(url, {credentials:'omit',cache:'no-store'}).catch(()=>null);
    if (!response?.ok) throw Error('Connect once to download the receipt scanner, or enter details manually.');
    const data = await unpack(response.clone());
    try { await cache?.put(url,response); } catch {}
    return data;
  }
  window.loadOcr = () => pending ??= load().catch(error=>{ pending=null; throw error; });
}
export function splitScanner(html,out) {
  const start = html.indexOf('window.ocr=['), end = html.indexOf(';</script>',start);
  if(start<0 || end<0) throw Error('Missing scanner');
  const json=html.slice(start+'window.ocr='.length,end);
  if(JSON.parse(json).length!==3) throw Error('Invalid scanner');
  const data=gzipSync(json,{level:9});
  const digest=createHash('sha256').update(data).digest();
  const url='/tools/ocr-'+digest.toString('hex').slice(0,20)+'.bin';
  writeFileSync(out+url,data);
  return html.slice(0,start)+`(${installScanner})('${url}','${digest.toString('base64')}')`+html.slice(end);
}
