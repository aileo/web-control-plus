import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import React, { act } from 'react';

import { detectLocale, LANGUAGE_PREFERENCE_KEY } from '../src/i18n-core.ts';
import { click, loadSource, logs, mount } from './helpers/controls.ts';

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

test('error messages follow the provider and preserve descriptor values', async (t) => {
  const { I18nProvider, useI18n } = loadSource('i18n');
  const { useErrorMessage, localizableError } = loadSource(
    'utils/error-message'
  );
  function Probe() {
    const { setLocale } = useI18n();
    const format = useErrorMessage();
    return React.createElement(
      'div',
      null,
      React.createElement(
        'span',
        { id: 'known' },
        format('Device disconnected')
      ),
      React.createElement(
        'span',
        { id: 'descriptor' },
        format(
          localizableError('removeBoardDescription', { board: 'My Board' })
        )
      ),
      React.createElement(
        'button',
        { type: 'button', onClick: () => setLocale('fr') },
        'FR'
      )
    );
  }
  await mount(t, {
    render: () =>
      React.createElement(I18nProvider, null, React.createElement(Probe)),
  });
  assert.equal(
    document.querySelector('#known')?.textContent,
    'Device disconnected'
  );
  await click(document.querySelector('button')!);
  assert.equal(
    document.querySelector('#known')?.textContent,
    'Appareil déconnecté'
  );
  assert.match(
    document.querySelector('#descriptor')?.textContent ?? '',
    /My Board/
  );
});

test('unknown errors do not leak external English into French', async (t) => {
  const { I18nProvider } = loadSource('i18n');
  const { useErrorMessage } = loadSource('utils/error-message');
  function Probe() {
    return React.createElement(
      'span',
      null,
      useErrorMessage()('external diagnostic')
    );
  }
  await mount(t, {
    configureWindow: (window) =>
      window.localStorage.setItem(LANGUAGE_PREFERENCE_KEY, 'fr'),
    render: () =>
      React.createElement(I18nProvider, null, React.createElement(Probe)),
  });
  assert.match(document.body.textContent ?? '', /erreur inattendue/);
  assert.doesNotMatch(document.body.textContent ?? '', /external diagnostic/);
});

test('localized metadata keys cover control and device labels', () => {
  const { controlLabelKeys, LOCALE_REGISTRY } = loadSource('i18n');
  const devices = loadSource('utils/deviceTypes').default;
  assert.equal(
    LOCALE_REGISTRY.fr.messages[controlLabelKeys.slider],
    'Curseur moteur'
  );
  for (const device of Object.values(devices)) {
    assert.ok(LOCALE_REGISTRY.fr.messages[device.labelKey]);
  }
});

test('blocked language storage falls back to browser language and warns', async (t) => {
  const view = await mount(t, {
    configureWindow(window) {
      Object.defineProperty(window.navigator, 'languages', {
        value: ['fr-FR'],
      });
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('Storage blocked');
        },
      });
    },
  });
  assert.equal(document.documentElement.lang, 'fr');
  assert.match(
    document.body.textContent ?? '',
    /Impossible de lire la préférence de langue/
  );
  assert.ok(
    logs.some(([message]) => message === 'Cannot read language preference')
  );
  await act(() => view.api.setLocale('en'));
  assert.equal(document.documentElement.lang, 'en');
  assert.match(
    document.body.textContent ?? '',
    /selected language applies only for this session/
  );
  assert.ok(
    logs.some(([message]) => message === 'Cannot save language preference')
  );
});

test('failed language preference writes remain session-only and can recover', async (t) => {
  let blocked = true;
  const view = await mount(t, {
    configureWindow(window) {
      const storage = window.localStorage;
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        value: {
          getItem: storage.getItem.bind(storage),
          setItem(key: string, value: string) {
            if (blocked && key === LANGUAGE_PREFERENCE_KEY)
              throw new Error('Storage blocked');
            storage.setItem(key, value);
          },
        },
      });
    },
  });
  await act(() => view.api.setLocale('fr'));
  assert.equal(document.documentElement.lang, 'fr');
  assert.equal(window.localStorage.getItem(LANGUAGE_PREFERENCE_KEY), null);
  assert.match(document.body.textContent ?? '', /uniquement à cette session/);
  blocked = false;
  await act(() => view.api.setLocale('en'));
  assert.equal(window.localStorage.getItem(LANGUAGE_PREFERENCE_KEY), 'en');
  assert.doesNotMatch(document.body.textContent ?? '', /language preference/);
});
