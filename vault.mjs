import { createHash, randomUUID } from "node:crypto";
import { apply, view, backup, restore } from "./global.mjs";
const hash = (x) => createHash("sha256").update(x).digest("hex"),
  key = "v3:personal";
import { combine } from "./merge.mjs";
export class Vault {
  constructor(db) {
    this.db = db;
    db.exec(
      `PRAGMA secure_delete=ON;CREATE TABLE IF NOT EXISTS devices(token TEXT PRIMARY KEY,owner TEXT,device TEXT,label TEXT,expires INTEGER);CREATE TABLE IF NOT EXISTS books(owner TEXT PRIMARY KEY,data TEXT);CREATE TABLE IF NOT EXISTS snapshots(owner TEXT,id TEXT PRIMARY KEY,at INTEGER,data TEXT);CREATE TABLE IF NOT EXISTS receipts(owner TEXT,id TEXT,signature TEXT,result TEXT,PRIMARY KEY(owner,id));`,
    );
  }
  issue(subject, label) {
    if (!subject) throw Error("Missing identity");
    const token = randomUUID() + randomUUID();
    this.db
      .prepare("INSERT INTO devices VALUES(?,?,?,?,?)")
      .run(
        hash(token),
        hash(subject),
        randomUUID(),
        label,
        Date.now() + 604800000,
      );
    return token;
  }
  handle(token, q) {
    let db = this.db;
    db.exec("BEGIN IMMEDIATE");
    try {
      let result = this.execute(token, q);
      db.exec("COMMIT");
      return result;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  execute(token, q) {
    const sql = (t) => this.db.prepare(t),
      device = sql("SELECT * FROM devices WHERE token=? AND expires>?").get(
        hash(token || ""),
        Date.now(),
      );
    if (!device) throw Error("Sign in again");
    let { owner } = device,
      { action, id } = q;
    if (q.scope && q.scope !== owner) throw Error("Wrong account");
    if (action === "sessions")
      return {
        current: device.device,
        list: sql(
          "SELECT device,label,expires FROM devices WHERE owner=? AND expires>?",
        ).all(owner, Date.now()),
      };
    if (action === "revoke") {
      sql("DELETE FROM devices WHERE owner=? AND device=?").run(
        owner,
        q.device,
      );
      return { ok: true };
    }
    let data = sql("SELECT data FROM books WHERE owner=?").get(owner)?.data,
      book = data ? restore(data, key) : null;
    let list = () =>
      sql(
        "SELECT id,at FROM snapshots WHERE owner=? ORDER BY rowid DESC LIMIT 50",
      ).all(owner);
    let load = () =>
      restore(
        sql("SELECT data FROM snapshots WHERE owner=? AND id=?").get(
          owner,
          q.snapshot,
        )?.data || "",
        key,
      );
    if (action === "pull") return { scope: owner, book, snapshots: list() };
    if (action === "preview") return { book: load() };
    if (!id || typeof id !== "string" || id.length > 120)
      throw Error("Operation ID required");
    let sig = hash(JSON.stringify([action, q.rev, q.data, q.d, q.snapshot])),
      old = sql("SELECT * FROM receipts WHERE owner=? AND id=?").get(owner, id);
    if (old) {
      if (old.signature !== sig) throw Error("Operation ID conflict");
      return JSON.parse(old.result);
    }
    if (q.rev !== (book?.rev ?? 0)) throw Error("Revision conflict");
    let snap = (t) => {
      let n = randomUUID();
      sql("INSERT INTO snapshots VALUES(?,?,?,?)").run(owner, n, Date.now(), t);
      return n;
    };
    let before;
    if (action === "import" && q.approved === true && !book) {
      book = restore(q.data, key);
      view(book);
    } else if (action === "merge" && q.approved === true && book) {
      before = snap(data);
      book = combine(book, restore(q.data, key));
    } else if (action === "restore" && q.approved === true && book) {
      before = snap(data);
      let rev = book.rev;
      book = load();
      book.rev = rev + 1;
    } else if (
      action === "push" &&
      book &&
      q.d?.id === id &&
      q.d.confirmed === true
    ) {
      if (book.ops.includes(id)) throw Error("Operation ID conflict");
      book = apply(book, { ...q.d, expires: Date.now() + 30000 });
    } else throw Error("Cannot replace existing records");
    let encoded = backup(book);
    if (encoded.length >= 20000000) throw Error("Book too large");
    sql("INSERT OR REPLACE INTO books VALUES(?,?)").run(owner, encoded);
    let snapshot = snap(encoded);
    let result = JSON.stringify({
      book: restore(
        sql("SELECT data FROM books WHERE owner=?").get(owner).data,
        key,
      ),
      snapshot,
      before,
    });
    sql("INSERT INTO receipts VALUES(?,?,?,?)").run(owner, id, sig, result);
    return JSON.parse(result);
  }
}
