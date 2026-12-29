import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { detectLocale, LANGUAGE_PREFERENCE_KEY } from '../src/i18n-core.ts';

test('detects French browser locales', () => {
  assert.equal(detectLocale(null, ['fr-FR']), 'fr');
  assert.equal(detectLocale(null, ['en-US', 'fr-FR']), 'en');
});

test('uses a saved preference before browser detection', () => {
  assert.equal(detectLocale('fr', ['en-US']), 'fr');
  assert.equal(detectLocale('en', ['fr-FR']), 'en');
});

test('uses English for unsupported browser locales', () => {
  assert.equal(detectLocale(null, ['de-DE']), 'en');
  assert.equal(detectLocale('invalid', ['es-ES']), 'en');
});

test('defines a stable language preference key', () => {
  assert.equal(LANGUAGE_PREFERENCE_KEY, 'web-control-plus:language');
});

test('English and French locale JSON files expose matching keys', () => {
  const en = JSON.parse(
    readFileSync(new URL('../src/locales/en.json', import.meta.url), 'utf8')
  ) as Record<string, string>;
  const fr = JSON.parse(
    readFileSync(new URL('../src/locales/fr.json', import.meta.url), 'utf8')
  ) as Record<string, string>;
  assert.deepEqual(Object.keys(fr).sort(), Object.keys(en).sort());
});
