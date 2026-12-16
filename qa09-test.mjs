import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import { collect, takeShare } from './share.mjs';

const origin = 'https://kobira.invalid';
function inbox() {
  const events = {};
  let now = 0;
  vm.runInNewContext(readFileSync(new URL('./sw.js', import.meta.url), 'utf8'), {
    self: { location: { origin }, addEventListener: (k, fn) => events[k] = fn },
    URL, Response, crypto, Date: { now: () => now }, setTimeout() {},
  });
  async function send(...files) {
    const body = new FormData();
    body.append('text', 'chat');
    for (const file of files) body.append('files', file);
    let result;
    events.fetch({ request: new Request(origin + '/receive', {method:'POST', body}),
      respondWith: r => result = r });
    const response = await result;
    assert.equal(response.status, 303);
    return new URL(response.headers.get('location')).hash;
  }
  function postMessage(data, ports) { events.message({data, ports}); }
  function take(hash) {
    let value;
    postMessage({take:hash.slice(8)}, [{postMessage: x => value = x}]);
    return value;
  }
  return { send, take, postMessage, expire() { now += 60000; } };
}

test('reject the entire share for an unsupported, mismatched or empty file', async () => {
  const box = inbox();
  for (const file of [new File(['x'], 'app.exe'), new File(['x'], 'photo.png', {type:'text/html'}), new File([], 'empty.txt')]) {
    assert.equal(await box.send(file), '#shared-invalid', file.name);
  }
  const hash = await box.send(new File(['hello'], 'chat.TXT', {type:'text/plain'}));
  assert.equal(await box.take(hash).files[0].text(), 'hello');
  assert.equal(box.take(hash), null);
});
