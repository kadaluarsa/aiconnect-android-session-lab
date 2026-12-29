import test from 'node:test';
import assert from 'node:assert/strict';
import { returnLink } from '../web/return-link.js';
const a = 'a6a7a83f-7346-4bac-8d59-93cb53275cee';
test('only fixed return route with valid attempt', () => {
  assert.equal(returnLink('https://lab.example/?attempt=' + a + '&connected=true&redirect=https://attacker.invalid'), 'sessionlab://return?attempt=' + a);
});
test('missing, malformed, encoded extra parameters and duplicate attempts rejected', () => {
  for (const q of ['', '?attempt=', '?attempt=bad', '?attempt='+a+'&attempt='+a, '?attempt='+a+'%26approved%3Dtrue', '?attempt='+a.toUpperCase()]) {
    assert.equal(returnLink('https://lab.example/'+q), null);
  }
});
test('SDK landing fragment is never interpreted as a native attempt', () => {
  assert.equal(returnLink('https://lab.example/#tensorpass-bind=secret'), null);
});
