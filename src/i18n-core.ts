export type Locale = 'en' | 'fr';

export const LANGUAGE_PREFERENCE_KEY = 'web-control-plus:language';

export function guideUrl(page: 'help' | 'about', locale: Locale): string {
  return `./${page}/${locale === 'fr' ? 'fr/' : ''}`;
}

export function detectLocale(
  saved: string | null,
  browserLanguages: readonly string[]
): Locale {
  if (saved === 'en' || saved === 'fr') return saved;
  const firstSupported = browserLanguages
    .map((language) => language.toLowerCase().split('-')[0])
    .find((code) => code === 'fr' || code === 'en');
  return firstSupported === 'fr' ? 'fr' : 'en';
}
