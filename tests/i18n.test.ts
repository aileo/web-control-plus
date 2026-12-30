import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import React, { act } from 'react';

import { detectLocale, LANGUAGE_PREFERENCE_KEY } from '../src/i18n-core.ts';
import { click, loadSource, mount } from './helpers/controls.ts';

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

test('footer language selector follows Stop all and retains labeled menu options', async (t) => {
  const { I18nProvider } = loadSource('i18n');
  const Header = loadSource('components/Header').default;
  const Footer = loadSource('components/Footer').default;
  await mount(t, {
    render: () =>
      React.createElement(
        I18nProvider,
        null,
        React.createElement(Header),
        React.createElement(Footer)
      ),
  });
  const selector = document.querySelector('[role="combobox"]');
  assert.ok(selector instanceof HTMLElement);
  assert.ok(selector.closest('footer'));
  assert.equal(document.querySelector('header [role="combobox"]'), null);
  assert.equal(
    selector.parentElement?.previousElementSibling?.textContent,
    'Stop all'
  );
  assert.equal(selector.getAttribute('aria-label'), 'Language: English');
  assert.equal(selector.textContent, '');
  assert.ok(selector.querySelector('svg'));
  assert.equal(document.querySelector('fieldset'), null);
  await act(() => {
    selector.dispatchEvent(
      new window.MouseEvent('mousedown', { bubbles: true, button: 0 })
    );
  });
  const options = [...document.querySelectorAll('[role="option"]')];
  assert.deepEqual(
    options.map((option) => option.textContent),
    ['English', 'French']
  );
  assert.ok(options.every((option) => option.querySelector('svg')));
  const french = options[1];
  assert.ok(french instanceof HTMLElement);
  await click(french);
  assert.equal(selector.getAttribute('aria-label'), 'Langue: Français');
  assert.equal(selector.textContent, '');
  assert.equal(window.localStorage.getItem(LANGUAGE_PREFERENCE_KEY), 'fr');
});
