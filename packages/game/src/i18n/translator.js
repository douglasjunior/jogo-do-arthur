import pt from './pt.js';
import en from './en.js';
import es from './es.js';

const catalogs = { pt, en, es };
const locales = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' };
export const LANGUAGES = Object.keys(catalogs);

export function closestLanguage(preferred) {
  for (const tag of preferred) {
    const primary = tag.split('-')[0].toLowerCase();
    if (Object.hasOwn(catalogs, primary)) return primary;
  }
  return 'en';
}

export function createTranslator(language) {
  if (!Object.hasOwn(catalogs, language)) throw new Error(`Unsupported language: ${language}`);
  const catalog = catalogs[language], locale = locales[language];
  const cardinal = new Intl.PluralRules(locale);
  const ordinalRules = new Intl.PluralRules(locale, { type: 'ordinal' });
  const defaultNumber = new Intl.NumberFormat(locale);
  const number = (n, options) => (options ? new Intl.NumberFormat(locale, options) : defaultNumber).format(n);

  function t(key, values = {}) {
    let message = catalog;
    for (const part of key.split('.')) {
      if (!message || typeof message !== 'object' || !Object.hasOwn(message, part)) {
        throw new Error(`Missing translation: ${language}.${key}`);
      }
      message = message[part];
    }
    if (typeof message === 'object') {
      if (!Object.hasOwn(message, 'other')) throw new Error(`Missing translation: ${language}.${key}`);
      if (typeof values.count !== 'number') throw new Error(`Plural translation requires a number: ${language}.${key}`);
      message = message[cardinal.select(values.count)];
    }
    return message.replace(/\{(\w+)\}/g, (_, name) => {
      if (!Object.hasOwn(values, name)) throw new Error(`Missing placeholder: ${key}.${name}`);
      const value = values[name];
      return typeof value === 'number' ? number(value) : value;
    });
  }

  const ordinal = (n) => number(n) + catalog.ordinals[ordinalRules.select(n)];
  return { t, ordinal, number };
}
