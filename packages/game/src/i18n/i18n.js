import { closestLanguage, createTranslator, LANGUAGES } from './translator.js';

function savedLanguage() {
  try { return localStorage.getItem('language'); } catch { return null; }
}

const saved = savedLanguage();
export let language = LANGUAGES.includes(saved) ? saved : closestLanguage(navigator.languages ?? []);
let translator = createTranslator(language);
const listeners = new Set();

export const t = (key, values) => translator.t(key, values);
export const ordinal = (n) => translator.ordinal(n);
export const number = (n, options) => translator.number(n, options);

export function onLanguageChange(callback) {
  listeners.add(callback);
}

export function fillPage() {
  document.documentElement.lang = language;
  document.querySelector('#b-language use').setAttribute('href', `#flag-${language}`);
  for (const el of document.querySelectorAll('[data-t]')) {
    const values = el.dataset.values ? JSON.parse(el.dataset.values) : undefined;
    const message = t(el.dataset.t, values);
    if (message.includes('<b>')) {
      el.replaceChildren(...message.split(/<b>(.*?)<\/b>/g).map((text, i) => {
        if (i % 2 === 0) return text;
        return Object.assign(document.createElement('b'), { textContent: text });
      }));
    } else el.textContent = message;
  }
  for (const [suffix, attribute] of [['label', 'aria-label'], ['title', 'title'], ['placeholder', 'placeholder'], ['keyboard', 'data-keyboard']]) {
    for (const el of document.querySelectorAll(`[data-t-${suffix}]`)) {
      el.setAttribute(attribute, t(el.getAttribute(`data-t-${suffix}`)));
    }
  }
}

export function changeLanguage() {
  language = LANGUAGES[(LANGUAGES.indexOf(language) + 1) % LANGUAGES.length];
  translator = createTranslator(language);
  try { localStorage.setItem('language', language); } catch { /* The choice still applies to this page. */ }
  fillPage();
  for (const callback of listeners) callback();
}
