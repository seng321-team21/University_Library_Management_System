import en from './locales/en.js';
import tr from './locales/tr.js';

export const messages = Object.freeze({ en, tr });
export const LANGUAGE_STORAGE_KEY = 'unilib.language';
const locales = Object.freeze({ en: 'en-GB', tr: 'tr-TR' });
const supported = (language) => Object.hasOwn(messages, language);

export function preferredLanguage(storage) {
  try {
    const saved = storage.getItem(LANGUAGE_STORAGE_KEY);
    return supported(saved) ? saved : 'en';
  } catch {
    return 'en';
  }
}

function storedLanguage() {
  try {
    return preferredLanguage(globalThis.localStorage);
  } catch {
    return 'en';
  }
}

let language = storedLanguage();
export const getLanguage = () => language;
export const getLocale = () => locales[language];

export function translate(key, parameters = {}, lang = language) {
  const catalog = messages[supported(lang) ? lang : 'en'];
  const template = Object.hasOwn(catalog, key) ? catalog[key] : en[key];
  if (typeof template !== 'string') throw new Error(`Missing translation: ${key}`);
  return template.replace(/\{(\w+)\}/g, (placeholder, name) =>
    Object.hasOwn(parameters, name) ? String(parameters[name]) : placeholder);
}

const dynamicText = new WeakMap();

// Store a renderer, not translated text, so visible results survive a language change.
export function bindText(element, render) {
  dynamicText.set(element, render);
  element.setAttribute('data-localized', '');
  element.textContent = render();
}

export function clearText(element) {
  dynamicText.delete(element);
  element.removeAttribute('data-localized');
  element.textContent = '';
}

function renderPage() {
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll('[data-i18n]')) {
    element.textContent = translate(element.dataset.i18n);
  }
  for (const [attribute, marker] of [['placeholder', 'data-i18n-placeholder'], ['aria-label', 'data-i18n-aria-label']]) {
    for (const element of document.querySelectorAll(`[${marker}]`)) {
      element.setAttribute(attribute, translate(element.getAttribute(marker)));
    }
  }
  for (const element of document.querySelectorAll('[data-localized]')) {
    const render = dynamicText.get(element);
    if (render) element.textContent = render();
  }
  const selector = document.getElementById('language');
  if (selector) selector.value = language;
}

export function initLocalization() {
  const selector = document.getElementById('language');
  if (!selector) return;
  renderPage();
  selector.closest('.language-control').hidden = false;
  selector.addEventListener('change', () => {
    if (!supported(selector.value)) return;
    language = selector.value;
    try { globalThis.localStorage.setItem(LANGUAGE_STORAGE_KEY, language); } catch { /* works without storage */ }
    renderPage();
  });

  // Reconcile a restored page (or another open UniLib tab) with the saved preference.
  const refreshPreference = () => {
    try {
      const saved = globalThis.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      const next = supported(saved) ? saved : 'en';
      if (next !== language) {
        language = next;
        renderPage();
      }
    } catch { /* keep the current language */ }
  };
  window.addEventListener('storage', (event) => {
    if (event.key === LANGUAGE_STORAGE_KEY || event.key === null) refreshPreference();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) refreshPreference();
  });
}
