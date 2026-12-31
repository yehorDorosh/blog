import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getStaticCacheControl } from './static-cache.ts';

test('only files whose name changes with the content are immutable', () => {
  assert.match(getStaticCacheControl('/en/main-D2NTXD3H.js'), /immutable/);
  assert.match(getStaticCacheControl('C:\\en\\assets\\fonts\\a-v5.woff2'), /immutable/);
  assert.doesNotMatch(getStaticCacheControl('/en/assets/logo-white.svg'), /immutable/);
  assert.equal(getStaticCacheControl('/en/sitemap.xml'), 'no-cache');
  assert.equal(getStaticCacheControl('/en/index.html'), 'no-cache');
});
