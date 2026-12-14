import { apply, backup, restore, view } from "../global.mjs";
import { combine } from "../merge.mjs";
const key = "v3:personal";
function decode(data) {
  const book = restore(data, key);
  view(book);
  return book;
}
export async function sync(q, scope, request) {
  const { action, id, rev, snapshot, device } = q;
  if (!scope || (q.scope !== scope && !(action === "pull" && q.scope == null)))
    throw Error("wrong account");
  async function rpc(args) {
    const result = await request(args);
    if (result.error) throw Error(result.error);
    return result;
  }
  if (action === "revoke" || action === "sessions")
    return rpc({ action, device });
  if (action === "pull") {
    const { data, snapshots } = await rpc({ action });
    return { scope, book: data ? decode(data) : null, snapshots };
  }
  async function load() {
    const { data } = await rpc({ action: "preview", snapshot });
    if (!data) throw Error("unknown snapshot");
    return decode(data);
  }
  if (action === "preview") return { book: await load() };
  if (
    typeof id !== "string" ||
    !id ||
    id.length > 120 ||
    !Number.isSafeInteger(rev)
  )
    throw Error("invalid operation");
  if (
    action === "push"
      ? q.d?.confirmed !== true || q.d.id !== id || q.d.rev !== rev
      : !["import", "restore", "merge"].includes(action) || q.approved !== true
  )
    throw Error("approval required");
  const signature = Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(
          JSON.stringify([action, rev, q.data, q.d, snapshot]),
        ),
      ),
    ),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
  const unpack = (x) => ({
    book: decode(x.data),
    snapshot: x.snapshot,
    before: x.before,
  });
  const prior = await rpc({ action: "receipt", id, signature });
  if (prior.data) return unpack(prior);
  const { data } = await rpc({ action: "pull" });
  let book = data ? decode(data) : null;
  if ((book?.rev ?? 0) !== rev) throw Error("conflict");
  if (action === "import" && !book) book = decode(q.data);
  else if (action === "merge" && book) book = combine(book, decode(q.data));
  else if (action === "restore" && book) {
    book = await load();
    book.rev = rev + 1;
  } else if (action === "push" && book) {
    if (book.ops?.includes(id)) throw Error("conflict");
    book = apply(book, { ...q.d, expires: Date.now() + 30000 });
  } else throw Error("invalid transition");
  view(book);
  return unpack(
    await rpc({
      action: "commit",
      id,
      signature,
      rev,
      next: book.rev,
      data: backup(book),
    }),
  );
}
