/* eslint-disable max-len */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { MenuItem, TextField } from '@mui/material';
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

export function LocaleSelector() {
  const { locale, setLocale, t } = useI18n();
  return (
    <TextField
      select
      size="small"
      label={t('language')}
      value={locale}
      onChange={(event) => setLocale(event.target.value as Locale)}
      sx={{
        minWidth: 112,
        '& .MuiInputLabel-root': { color: 'inherit' },
        '& .MuiOutlinedInput-notchedOutline': {
          borderColor: 'currentColor',
        },
      }}
      slotProps={{
        inputLabel: { shrink: true },
      }}
    >
      {(Object.keys(LOCALE_REGISTRY) as Locale[]).map((code) => (
        <MenuItem key={code} value={code}>
          {t(LOCALE_REGISTRY[code].labelKey)}
        </MenuItem>
      ))}
    </TextField>
  );
}
