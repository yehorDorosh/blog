import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCrop, parseVariant } from './image-variant.ts';

test('accepts only listed widths and ratios', () => {
  assert.equal(parseVariant({}), null);
  assert.equal(parseVariant({ w: '401' }), null);
  assert.equal(parseVariant({ w: '400', ar: '1x9' }), null);
  assert.equal(parseVariant({ w: '400', ar: 'constructor' }), null);
  assert.deepEqual(parseVariant({ w: '400' }), {
    width: 400,
    ratio: undefined,
    format: 'original',
  });
});

test('chooses the best format the browser accepts', () => {
  assert.equal(parseVariant({ w: '800' }, 'image/avif,image/webp').format, 'avif');
  assert.equal(parseVariant({ w: '800' }, 'image/webp,*/*').format, 'webp');
});

test('crops the center horizontally and the top vertically', () => {
  assert.deepEqual(getCrop({ width: 1600, height: 900 }, '3x4'), {
    left: 462, top: 0, width: 675, height: 900,
  });
  assert.deepEqual(getCrop({ width: 600, height: 1200 }, '3x4'), {
    left: 0, top: 0, width: 600, height: 800,
  });
});
