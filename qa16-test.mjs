import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import { seal, openArchive } from './cloud/archive.mjs';
import { backup, migrate, restore } from './global.mjs';
import { business } from './orders.mjs';

const key = randomBytes(32);
const books = ['Phone repair 📱', 'Tablet repair'].map(name =>
  migrate(business('v3:personal', name, 'Services', 'NGN', 'UTC', 'en-US')));
const rows = books.map(book => ({ owner_id: randomUUID(), total: '2', data: backup(book) }));
const file = seal(rows, key);

test('restore both synthetic books without changing their contents', () => {
  const recovered = openArchive(file, key);
  assert.deepEqual(recovered, rows);
  assert.deepEqual(recovered.map(row => restore(row.data, 'v3:personal')), books);
});
test('reject interrupted copies and damaged inner backups', () => {
  assert.throws(() => openArchive(file.subarray(0, -1), key));
  assert.throws(() => openArchive(seal([rows[0], { ...rows[1], data: rows[1].data.replace('Tablet', 'Broken') }], key), key));
});
test('reject missing or duplicate owners even with the right row count', () => {
  for (const owner_id of [rows[0].owner_id, undefined, ' ']) {
    const invalid = [rows[0], { ...rows[1], owner_id }];
    assert.throws(() => openArchive(seal(invalid, key), key), /archive owner/);
  }
});
test('reject a missing book even when the remaining book decrypts', () => {
  assert.throws(() => openArchive(seal(rows.slice(1), key), key), /Incomplete archive/);
});
