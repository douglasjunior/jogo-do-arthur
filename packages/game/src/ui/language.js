// On the home screen, the flag of the current language opens the other flags below it.
import { $ } from '../util.js';
import { changeLanguage, language, onLanguageChange, t } from '../i18n/i18n.js';

const OPEN_TIME = 5000; // Milliseconds before the flags close by themselves.
let closing = 0;

function open(on) {
  clearTimeout(closing);
  $('languages').hidden = !on;
  $('b-language').setAttribute('aria-expanded', on);
  if (on) closing = setTimeout(open, OPEN_TIME, false);
}
function markCurrent() {
  $('b-language').querySelector('use').setAttribute('href', `#flag-${language}`);
  for (const option of $('languages').children) {
    const current = option.lang === language;
    option.classList.toggle('active', current);
    option.setAttribute('aria-current', current);
  }
}

export function initLanguagePicker() {
  $('b-language').onclick = () => open($('languages').hidden);
  for (const option of $('languages').children) {
    option.onclick = () => {
      changeLanguage(option.lang);
      open(false);
    };
  }
  addEventListener('pointerdown', (e) => { if (!e.target.closest('#language')) open(false); });
  onLanguageChange(markCurrent);
  markCurrent();
}

export function cycleLanguage(step) {
  const languages = [...$('languages').children].map((option) => option.lang);
  changeLanguage(languages[(languages.indexOf(language) + step + languages.length) % languages.length]);
}

export function showLanguage(button, name) {
  button.querySelector('use').setAttribute('href', `#flag-${language}`);
  name.textContent = $('languages').querySelector(`[lang="${language}"]`).getAttribute('aria-label');
  name.lang = language;
  button.setAttribute('aria-label', t('languageButton'));
}
