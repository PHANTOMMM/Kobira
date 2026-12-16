import { apply } from "./global.mjs";
export function cache(scope, change) {
  return new Promise((resolve, reject) => {
    if (!scope) throw Error("Missing account");
    let req = indexedDB.open("kobira-queue", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("accounts");
    req.onerror = () => reject(Error("Storage blocked"));
    req.onsuccess = () => {
      let db = req.result,
        t = db.transaction("accounts", "readwrite"),
        store = t.objectStore("accounts"),
        get = store.get(scope),
        result;
      get.onsuccess = () => {
        try {
          let x = get.result || { queue: [] };
          result = change ? change(x) : x;
          if (change) store.put(result, scope);
        } catch (e) {
          reject(e);
          t.abort();
        }
      };
      t.oncomplete = () => {
        db.close();
        resolve(result);
      };
      t.onabort = () => {
        db.close();
        reject(Error("Not saved"));
      };
    };
  });
}
export async function enqueue(scope, base, d) {
  return (
    await cache(scope, (x) => {
      let s = x.book || base;
      let next = apply(s, d);
      if (next !== s) x.queue.push(d);
      x.book = next;
      return x;
    })
  ).book;
}
export async function drain(scope, send) {
  while (true) {
    let d = (await cache(scope)).queue[0];
    if (!d) return;
    let result = await send(d);
    const book = result?.book;
    if (book?.key !== d.key || !Array.isArray(book?.ops) || !book.ops.includes(d.id)) {
      throw Object.assign(Error("Sync conflict: change not acknowledged"), { status: 409 });
    }
    await cache(scope, (x) => {
      if (x.queue[0]?.id === d.id) {
        x.queue.shift();
        if (!x.queue.length) x.book = result.book;
      }
      return x;
    });
  }
}
