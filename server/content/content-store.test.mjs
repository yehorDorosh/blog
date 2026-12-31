import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ContentStore } from './content-store.ts';

const blog = {
  user1: { a: { url: 'first' }, b: { url: 'second' } },
};
const tags = { user1: { t: { label: { en: 'Tag' } } } };

/** Imitates Firebase: 304 (null) when the ETag matches. */
function createFirebase() {
  const db = {
    blog: { data: blog, etag: 'v1' },
    tags: { data: tags, etag: 'v1' },
    fail: false,
    calls: 0,
    downloads: 0,
    async fetchJson(path, etag) {
      db.calls++;
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (db.fail) throw new Error('unavailable');
      if (etag === db[path].etag) return null;
      db.downloads++;
      return db[path];
    },
  };
  return db;
}

test('flattens articles with ids, the newest key first', async () => {
  const { articles, tags } = await new ContentStore(createFirebase().fetchJson).get();
  assert.deepEqual(articles, [
    { id: 'b', userId: 'user1', url: 'second' },
    { id: 'a', userId: 'user1', url: 'first' },
  ]);
  assert.deepEqual(tags, [{ id: 't', userId: 'user1', label: { en: 'Tag' } }]);
});

test('parallel requests share one load, later ones use memory', async () => {
  const db = createFirebase();
  const store = new ContentStore(db.fetchJson);
  await Promise.all([store.get(), store.get(), store.get()]);
  await store.get();
  assert.equal(db.calls, 2);
});

test('an unchanged database is not downloaded again', async () => {
  const db = createFirebase();
  const store = new ContentStore(db.fetchJson);
  const before = await store.get();
  const after = await store.refresh();
  assert.equal(db.downloads, 2);
  assert.deepEqual(after, before);
});

test('keeps the old content on failure and recovers', async () => {
  const db = createFirebase();
  const store = new ContentStore(db.fetchJson);
  await store.get();
  db.fail = true;
  await assert.rejects(store.refresh());
  assert.equal((await store.get()).articles.length, 2);
  db.fail = false;
  db.blog = { data: null, etag: 'v2' };
  await store.refresh();
  assert.equal((await store.get()).articles.length, 0);
});

test('refresh after an edit does not reuse a load started before it', async () => {
  const db = createFirebase();
  const store = new ContentStore(db.fetchJson);
  await store.get();
  const running = store.refresh();
  await new Promise((resolve) => setTimeout(resolve, 1));
  db.blog = { data: { user1: { c: { url: 'new' } } }, etag: 'v2' };
  const [, content] = await Promise.all([running, store.refreshAfterEdit()]);
  assert.equal(content.articles[0].url, 'new');
});
