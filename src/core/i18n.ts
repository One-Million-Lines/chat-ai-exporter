import enMessages from '../../public/_locales/en/messages.json';

type I18n = {
  getMessage(key: string, substitutions?: string | string[]): string;
  getUILanguage?: () => string;
};
type MessageMap = Record<string, { message: string }>;
const fallbackMessages = enMessages as MessageMap;

function api(): I18n | undefined {
  const g = globalThis as { browser?: { i18n?: I18n }; chrome?: { i18n?: I18n } };
  return g.browser?.i18n ?? g.chrome?.i18n;
}

export function t(key: string, substitutions?: string | string[]): string {
  const message = api()?.getMessage(key, substitutions);
  if (message) return message;
  return formatFallback(fallbackMessages[key]?.message ?? key, substitutions);
}

export function uiLanguage(): string {
  return (api()?.getUILanguage?.() || 'en').replace('_', '-');
}

function formatFallback(message: string, substitutions?: string | string[]): string {
  if (substitutions == null) return message;
  const values = Array.isArray(substitutions) ? substitutions : [substitutions];
  return values.reduce((out, value, index) => out.replaceAll(`$${index + 1}`, value), message);
}
