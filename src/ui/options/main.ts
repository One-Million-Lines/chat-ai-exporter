import { t, uiLanguage } from '../../core/i18n';

document.documentElement.lang = uiLanguage();
document.title = t('optionsTitle');
for (const el of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
  const key = el.dataset.i18n;
  if (key) el.textContent = t(key);
}
