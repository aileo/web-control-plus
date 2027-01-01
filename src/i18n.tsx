/* eslint-disable max-len */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Alert, MenuItem, Select } from '@mui/material';
import en from './locales/en.json';
import fr from './locales/fr.json';
import type { ControlType } from './core/types';
import logger from './utils/logger';
import {
  detectLocale,
  LANGUAGE_PREFERENCE_KEY,
  type Locale,
} from './i18n-core';

export { detectLocale, LANGUAGE_PREFERENCE_KEY } from './i18n-core';
export type { Locale } from './i18n-core';

export type MessageKey = keyof typeof en;

export const controlLabelKeys: Record<ControlType, MessageKey> = {
  slider: 'motorSlider',
  arrows: 'motorArrows',
  stop: 'stopControl',
  distance: 'distance',
  color: 'color',
  tilt: 'tilt',
  brightness: 'brightness',
  power: 'power',
  palette: 'colorPalette',
  customColor: 'customColor',
};

export const colorLabelKeys: Record<number, MessageKey> = {
  0: 'programBlack',
  1: 'programPink',
  2: 'programPurple',
  3: 'programBlue',
  4: 'programLightBlue',
  5: 'programCyan',
  6: 'programGreen',
  7: 'programYellow',
  8: 'programOrange',
  9: 'programRed',
  10: 'programWhite',
};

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
  const [preference, setPreference] = useState<{
    locale: Locale;
    error: 'read' | 'write' | null;
  }>(() => {
    const { navigator } = window;
    const languages = navigator.languages?.length
      ? navigator.languages
      : [navigator.language];
    try {
      return {
        locale: detectLocale(
          window.localStorage.getItem(LANGUAGE_PREFERENCE_KEY),
          languages
        ),
        error: null,
      };
    } catch (cause) {
      logger.error('Cannot read language preference', cause);
      return { locale: detectLocale(null, languages), error: 'read' };
    }
  });
  const { locale, error } = preference;

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((nextLocale: Locale) => {
    try {
      window.localStorage.setItem(LANGUAGE_PREFERENCE_KEY, nextLocale);
      setPreference({ locale: nextLocale, error: null });
    } catch (cause) {
      logger.error('Cannot save language preference', cause);
      setPreference({ locale: nextLocale, error: 'write' });
    }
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
  return (
    <I18nContext.Provider value={value}>
      {error && (
        <Alert severity="warning">
          {t(error === 'read' ? 'languageReadError' : 'languageSaveError')}
        </Alert>
      )}
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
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
