/* eslint-disable max-len */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { MenuItem, Select } from '@mui/material';
import en from './locales/en.json';
import fr from './locales/fr.json';
import {
  detectLocale,
  LANGUAGE_PREFERENCE_KEY,
  type Locale,
} from './i18n-core';

export { detectLocale, LANGUAGE_PREFERENCE_KEY } from './i18n-core';
export type { Locale } from './i18n-core';

export type MessageKey = keyof typeof en;

export const LOCALE_REGISTRY: Record<
  Locale,
  { labelKey: 'english' | 'french'; messages: Record<MessageKey, string> }
> = {
  en: { labelKey: 'english', messages: en },
  fr: { labelKey: 'french', messages: fr },
};

type I18nContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, values?: Record<string, string | number>) => string;
};

const defaultI18nValue: I18nContextValue = {
  locale: 'en',
  setLocale: () => {},
  t: (key, values) => {
    let message = en[key];
    if (values)
      Object.entries(values).forEach(([name, value]) => {
        message = message.replaceAll(`{${name}}`, String(value));
      });
    return message;
  },
};

const I18nContext = createContext<I18nContextValue>(defaultI18nValue);

export function I18nProvider({ children }: React.PropsWithChildren) {
  const [locale, setLocaleState] = useState<Locale>(() =>
    detectLocale(
      window.localStorage.getItem(LANGUAGE_PREFERENCE_KEY),
      navigator.languages?.length ? navigator.languages : [navigator.language]
    )
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((nextLocale: Locale) => {
    setLocaleState(nextLocale);
    window.localStorage.setItem(LANGUAGE_PREFERENCE_KEY, nextLocale);
  }, []);

  const t = useCallback(
    (key: MessageKey, values?: Record<string, string | number>) => {
      let message = LOCALE_REGISTRY[locale].messages[key] ?? en[key];
      if (values)
        Object.entries(values).forEach(([name, value]) => {
          message = message.replaceAll(`{${name}}`, String(value));
        });
      return message;
    },
    [locale]
  );

  const value = useMemo(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t]
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

export function translateControlLabel(label: string): string {
  const map: Record<string, MessageKey> = {
    'Motor slider': 'motorSlider',
    'Motor arrows': 'motorArrows',
    Stop: 'stopControl',
    Distance: 'distance',
    Color: 'color',
    Tilt: 'tilt',
    Brightness: 'brightness',
    'On/Off': 'power',
    'Color palette': 'colorPalette',
    'Custom color': 'customColor',
  };
  const key = map[label];
  if (!key) return label;
  // The locale selection is handled by the provider in normal UI usage.
  const locale =
    typeof window !== 'undefined'
      ? detectLocale(
          window.localStorage.getItem(LANGUAGE_PREFERENCE_KEY),
          navigator.languages?.length
            ? navigator.languages
            : [navigator.language]
        )
      : 'en';
  return LOCALE_REGISTRY[locale].messages[key] ?? en[key];
}

function LocaleFlag({ code }: { code: Locale }) {
  return (
    <svg
      aria-hidden="true"
      width="24"
      height="16"
      viewBox="0 0 60 40"
      style={{ verticalAlign: 'middle' }}
    >
      {code === 'fr' ? (
        <>
          <rect width="20" height="40" fill="#002395" />
          <rect x="20" width="20" height="40" fill="#fff" />
          <rect x="40" width="20" height="40" fill="#ed2939" />
        </>
      ) : (
        <>
          <rect width="60" height="40" fill="#012169" />
          <path d="M0 0L60 40M60 0L0 40" stroke="#fff" strokeWidth="8" />
          <path d="M0 0L60 40M60 0L0 40" stroke="#c8102e" strokeWidth="3" />
          <path d="M30 0V40M0 20H60" stroke="#fff" strokeWidth="12" />
          <path d="M30 0V40M0 20H60" stroke="#c8102e" strokeWidth="7" />
        </>
      )}
    </svg>
  );
}

export function LocaleSelector() {
  const { locale, setLocale, t } = useI18n();
  return (
    <Select<Locale>
      variant="standard"
      disableUnderline
      value={locale}
      onChange={(event) => setLocale(event.target.value)}
      renderValue={(code) => <LocaleFlag code={code} />}
      SelectDisplayProps={{
        'aria-label': `${t('language')}: ${t(LOCALE_REGISTRY[locale].labelKey)}`,
      }}
      sx={{
        '& .MuiSelect-select.MuiSelect-select': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: 40,
          minHeight: 40,
          padding: 0,
        },
        '& .MuiSelect-icon': { display: 'none' },
        '& .MuiSelect-select:focus-visible': {
          outline: '2px solid currentColor',
          outlineOffset: '-2px',
        },
      }}
    >
      {(Object.keys(LOCALE_REGISTRY) as Locale[]).map((code) => (
        <MenuItem key={code} value={code} sx={{ gap: 0.75 }}>
          <LocaleFlag code={code} />
          {t(LOCALE_REGISTRY[code].labelKey)}
        </MenuItem>
      ))}
    </Select>
  );
}
