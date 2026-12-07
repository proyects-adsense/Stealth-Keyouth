import assert from 'node:assert/strict';
import test from 'node:test';
import {
  API_ENDPOINTS,
  computeSha256Hex,
  formatLicenseKeyPreview,
  isValidSha256Hex,
} from './hwid';

test('computeSha256Hex produces standard lowercase 64-char SHA-256 digest', async () => {
  const hash = await computeSha256Hex('stealth-device-01');
  assert.equal(hash.length, 64);
  assert.equal(isValidSha256Hex(hash), true);
  const repeat = await computeSha256Hex('stealth-device-01');
  assert.equal(hash, repeat);
});

test('formatLicenseKeyPreview matches STLH-XXXX-XXXX-XXXX-XXXX pattern', () => {
  const key = formatLicenseKeyPreview('STLH');
  assert.match(key, /^STLH-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
});

test('API_ENDPOINTS includes public activate endpoint and protected admin endpoints', () => {
  const activate = API_ENDPOINTS.find((e) => e.id === 'activate');
  assert.ok(activate);
  assert.equal(activate.auth, 'Public (Key + HWID)');
  assert.ok(API_ENDPOINTS.some((e) => e.auth === 'Supabase JWT'));
});
