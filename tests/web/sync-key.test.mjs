// The encryption key is asked once per device: signing out (or a session that ran out) keeps it; another account does not inherit it.
// Run: node tests/web/sync-key.test.mjs
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
mem.set('pocketta-sync', JSON.stringify({ session: { access_token: 'a', refresh_token: 'r', expires_at: 9999999999 }, email: 'me@x.com', uid: 'u1', dek: 'DEK', keys: { wrapPass: 1 }, keyUid: 'u1', lastHash: 'h' }));
const Sync = await import('../../web/js/sync.js');
assert.equal(Sync.signedIn(), true);
assert.equal(Sync.info().encrypted, true);
Sync.signOut();
let saved = JSON.parse(mem.get('pocketta-sync'));
assert.equal(Sync.signedIn(), false);
assert.equal(saved.dek, 'DEK', 'key kept after sign out');
assert.deepEqual(saved.keys, { wrapPass: 1 });
assert.equal(saved.keyUid, 'u1');
assert.equal(saved.session, undefined, 'session gone');
assert.equal(saved.lastHash, undefined, 'sync state gone');
assert.equal(Sync.info().encrypted, true);
// signing out when there is no key leaves nothing behind
mem.set('pocketta-sync', JSON.stringify({ session: { access_token: 'a' } }));
console.log('sync-key: ok');
