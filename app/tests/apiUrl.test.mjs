import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeApiUrl, PRODUCTION_API_URL } from '../services/apiUrl.ts';

test('release builds never call a developer LAN or localhost', () => {
  for (const input of [undefined, 'http://localhost:3000', 'https://192.168.15.7:3000', 'http://10.0.2.2:3000', 'https://172.16.1.4', 'http://[::1]:3000', 'invalid']) {
    assert.equal(normalizeApiUrl(input, false), PRODUCTION_API_URL);
  }
});

test('local development remains supported and API paths are not duplicated', () => {
  assert.equal(normalizeApiUrl('http://192.168.15.7:3000/api', true), 'http://192.168.15.7:3000');
  assert.equal(normalizeApiUrl('https://nelorehub.vercel.app/api/', false), PRODUCTION_API_URL);
  assert.equal(normalizeApiUrl('http://example.com', false), PRODUCTION_API_URL);
});
