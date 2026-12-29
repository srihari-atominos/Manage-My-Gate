/** For dates and times in the app's language. Arabic keeps the digits the rest of the app uses. */
export const localeFor = (language: string): string =>
  language === 'ar' ? 'ar-u-nu-latn' : `${language || 'en'}-IN-u-nu-latn`;

export const formatClock = (date: Date, language: string): string =>
  date.toLocaleTimeString(localeFor(language), { hour: 'numeric', minute: '2-digit' });
