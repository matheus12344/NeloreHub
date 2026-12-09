import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCatalogIndex } from '../utils/catalogIndex.ts';

const animals = (count) => Array.from({ length: count }, (_, i) => ({ id: `animal-${i}`, name: `Animal ${i}` }));

test('216 animals are read through all six pages, without a 150 or 200 record ceiling', async () => {
  const rows = animals(216), calls = [], sizes = [];
  const index = createCatalogIndex(async (offset, limit) => { calls.push(offset); return { items: rows.slice(offset, offset + limit), total: offset ? null : rows.length }; });
  index.subscribe(() => sizes.push(index.getSnapshot().items.length));
  const result = await index.refresh();
  assert.equal(result.length, 216);
  assert.deepEqual(calls, [0, 40, 80, 120, 160, 200]);
  assert.ok(sizes.includes(40));
  assert.equal(index.getSnapshot().loaded, true);
  assert.equal(index.getSnapshot().total, 216);
});

test('concurrent consumers share one request and fresh metadata is cached', async () => {
  let calls = 0;
  const index = createCatalogIndex(async () => { calls++; return { items: animals(2), total: 2 }; });
  const first = index.refresh(), second = index.refresh();
  assert.equal(first, second);
  await first;
  await index.refresh();
  assert.equal(calls, 1);
});

test('refresh discovers newly registered animals without clearing the visible catalog', async () => {
  let rows = animals(216);
  const index = createCatalogIndex(async (offset, limit) => ({ items: rows.slice(offset, offset + limit), total: offset ? null : rows.length }));
  await index.refresh();
  rows = animals(217);
  const loadingSizes = [];
  index.subscribe(() => { if (index.getSnapshot().updating) loadingSizes.push(index.getSnapshot().items.length); });
  await index.refresh(true);
  assert.equal(index.getSnapshot().items.length, 217);
  assert.ok(loadingSizes.every(size => size === 216));
});

test('a network failure keeps the previous catalog and a retry recovers', async () => {
  let fail = false;
  const index = createCatalogIndex(async () => { if (fail) throw new Error('Offline'); return { items: animals(4), total: 4 }; });
  await index.refresh();
  fail = true;
  await assert.rejects(index.refresh(true), /Offline/);
  assert.equal(index.getSnapshot().items.length, 4);
  assert.equal(index.getSnapshot().updating, false);
  fail = false;
  await index.refresh(true);
  assert.equal(index.getSnapshot().error, null);
});

test('duplicate IDs between pages never produce duplicated cards', async () => {
  const index = createCatalogIndex(async offset => offset === 0 ? { items: [{ id: 'a' }, { id: 'b' }], total: null } : offset === 2 ? { items: [{ id: 'b' }, { id: 'c' }], total: null } : { items: [], total: null }, 2);
  assert.deepEqual((await index.refresh()).map(item => item.id), ['a', 'b', 'c']);
});

test('empty catalogs and totals exactly equal to page size terminate correctly', async () => {
  let calls = 0;
  const index = createCatalogIndex(async () => { calls++; return { items: animals(40), total: 40 }; });
  assert.equal((await index.refresh()).length, 40);
  assert.equal(calls, 1);
  const empty = createCatalogIndex(async () => ({ items: [], total: 0 }));
  assert.deepEqual(await empty.refresh(), []);
  assert.equal(empty.getSnapshot().loaded, true);
});
