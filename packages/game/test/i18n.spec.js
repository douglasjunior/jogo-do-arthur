import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from '@rstest/core';

import { HEROES } from '../src/heroes.js';
import en from '../src/i18n/en.js';
import es from '../src/i18n/es.js';
import pt from '../src/i18n/pt.js';
import { closestLanguage, createTranslator } from '../src/i18n/translator.js';
import { TYPES } from '../src/powers/types.js';
import { formatRaceTime } from '../src/ui/race-time.js';
import { TRACKS } from '../src/world/tracks.js';

const languages = [
  ['pt', 'pt-BR', pt],
  ['en', 'en-US', en],
  ['es', 'es-ES', es],
];
const root = fileURLToPath(new URL('../', import.meta.url));

function messageEntries(group, prefix = '') {
  return Object.entries(group).flatMap(([name, value]) => {
    const key = prefix + name;
    return typeof value === 'string' || Object.hasOwn(value, 'other')
      ? [[key, value]]
      : messageEntries(value, key + '.');
  });
}

function placeholders(text) {
  return [...new Set(Array.from(text.matchAll(/\{(\w+)\}/g), ([, name]) => name))].sort();
}

function* sourceFiles(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(path);
    else if (entry.name.endsWith('.js')) yield path;
  }
}

describe('translation catalogs', () => {
  const reference = Object.fromEntries(messageEntries(en).filter(([key]) => key !== 'ordinals'));

  it.each(languages)('keeps matching messages, placeholders and locale categories for %s', (language, locale, catalog) => {
    const { ordinals, ...messages } = catalog;
    const entries = messageEntries(messages);
    expect(entries.map(([key]) => key).sort()).toEqual(Object.keys(reference).sort());

    const cardinalCategories = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
    const ordinalCategories = new Intl.PluralRules(locale, { type: 'ordinal' }).resolvedOptions().pluralCategories;
    expect(Object.keys(ordinals).sort()).toEqual([...ordinalCategories].sort());
    for (const text of Object.values(ordinals)) expect(text.trim()).not.toBe('');

    for (const [key, value] of entries) {
      const base = reference[key];
      expect(typeof value, `${language}.${key}`).toBe(typeof base);
      if (typeof value === 'object') expect(Object.keys(value).sort()).toEqual([...cardinalCategories].sort());
      for (const [category, text] of typeof value === 'string' ? [['', value]] : Object.entries(value)) {
        expect(text.trim(), `${language}.${key}.${category}`).not.toBe('');
        expect(placeholders(text)).toEqual(placeholders(typeof base === 'string' ? base : base[category] ?? base.other));
      }
    }
  });

  it('covers all static HTML keys and literal calls to t in the source', () => {
    const html = readFileSync(join(root, 'index.html'), 'utf8');
    const keys = new Set(Array.from(html.matchAll(/\bdata-t(?:-[\w-]+)?="([^"]+)"/g), ([, key]) => key));
    for (const path of sourceFiles(join(root, 'src'))) {
      const source = readFileSync(path, 'utf8');
      for (const [, , key] of source.matchAll(/\bt\(\s*(['"])([^'"]+)\1/g)) keys.add(key);
    }
    for (const key of keys) expect(Object.hasOwn(reference, key), key).toBe(true);
  });

  it.each(languages)('has distinct pause and loading messages in %s', (language, _, catalog) => {
    const { t } = createTranslator(language);
    expect(t('pause.onlineTitle')).not.toBe(t('pause.title'));
    expect(t('pause.onlineNote')).toBe(catalog.pause.onlineNote);
    expect(t('loading.waiting')).not.toBe(t('loading.slow'));
  });

  it.each(languages)('names every hero, track and power in %s', (language) => {
    const { t } = createTranslator(language);
    expect(new Set(HEROES.map(({ id }) => id)).size).toBe(HEROES.length);
    for (const { id } of HEROES) {
      expect(id).toMatch(/^[a-z][a-zA-Z0-9]*$/);
      expect(t(`heroes.${id}`)).toBeTruthy();
    }
    for (const { id } of TRACKS) expect(t(`tracks.names.${id}`)).toBeTruthy();
    for (const power of TYPES) expect(t(`powers.${power}`)).toBeTruthy();
  });
});

describe('translator', () => {
  it('matches the first supported primary subtag and defaults to English', () => {
    expect(closestLanguage(['fr', 'PT-pt', 'es-MX'])).toBe('pt');
    expect(closestLanguage(['de', 'ES-mx', 'pt-BR'])).toBe('es');
    expect(closestLanguage(['en-GB', 'pt'])).toBe('en');
    expect(closestLanguage(['es'])).toBe('es');
    expect(closestLanguage(['pt'])).toBe('pt');
    expect(closestLanguage(['english', 'ptx', 'constructor'])).toBe('en');
    expect(closestLanguage([])).toBe('en');
  });

  it('chooses plural forms and formats numeric placeholders in the locale', () => {
    const { t } = createTranslator('pt');
    expect(t('top.laps', { count: 1 })).toBe('1 volta');
    expect(t('top.laps', { count: 2 })).toBe('2 voltas');
    expect(t('top.laps', { count: 1_000_000 })).toBe('1.000.000 voltas');
    expect(t('online.inviteTitle', { code: 'KRTXHR' })).toBe('Sala KRTXHR');
    expect(t('race.go')).toBe('Já!');
    expect(createTranslator('en').t('race.lap', { lap: 1000, total: 2000 })).toBe('Lap 1,000 of 2,000');
  });

  it('reports unsupported languages, missing keys and missing values', () => {
    expect(() => createTranslator('pt-BR')).toThrow('Unsupported language');
    const { t } = createTranslator('en');
    expect(() => t('race.missing')).toThrow('Missing translation');
    expect(() => t('constructor')).toThrow('Missing translation');
    expect(() => t('race.go.extra')).toThrow('Missing translation');
    expect(() => t('race')).toThrow('Missing translation');
    expect(() => t('top.laps')).toThrow('Plural translation requires a number');
    expect(() => t('common.player')).toThrow('Missing placeholder');
  });

  it('formats ordinal suffixes for each locale', () => {
    expect(createTranslator('pt').ordinal(1)).toBe('1º');
    const { ordinal } = createTranslator('en');
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal)).toEqual([
      '1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd',
    ]);
    expect(createTranslator('es').ordinal(1)).toBe('1.º');
  });

  it.each([
    ['pt', '1:02,34', '1,50'],
    ['en', '1:02.34', '1.50'],
    ['es', '1:02,34', '1,50'],
  ])('formats race times and decimals for %s', (language, time, decimal) => {
    const { number } = createTranslator(language);
    expect(formatRaceTime(62.34, number)).toBe(time);
    expect(formatRaceTime(59.999, number)).toBe(`1:00${time[4]}00`);
    expect(number(1.5, { minimumFractionDigits: 2 })).toBe(decimal);
  });
});
