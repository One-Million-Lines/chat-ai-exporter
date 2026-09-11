import { DEFAULT_OPTIONS, mergeOptions, type ExportOptions } from './options';

/**
 * Persists only settings and presets — never conversation content. Uses
 * chrome.storage.local so nothing syncs to a remote account.
 */

const OPTIONS_KEY = 'saveaichat:options';
const PRESETS_KEY = 'saveaichat:presets';

type StorageArea = chrome.storage.StorageArea;

function area(): StorageArea | null {
  try {
    return chrome.storage?.local ?? null;
  } catch {
    return null;
  }
}

export async function storageGet<T>(key: string): Promise<T | undefined> {
  const a = area();
  if (!a) return undefined;
  return new Promise((resolve) => {
    a.get(key, (res) => resolve(res?.[key] as T | undefined));
  });
}

export async function storageSet<T>(key: string, value: T): Promise<void> {
  const a = area();
  if (!a) return;
  return new Promise((resolve) => a.set({ [key]: value }, () => resolve()));
}

export async function loadOptions(): Promise<ExportOptions> {
  const a = area();
  if (!a) return { ...DEFAULT_OPTIONS };
  return new Promise((resolve) => {
    a.get(OPTIONS_KEY, (res) => {
      resolve(mergeOptions((res?.[OPTIONS_KEY] as Partial<ExportOptions>) ?? {}));
    });
  });
}

export async function saveOptions(options: ExportOptions): Promise<void> {
  const a = area();
  if (!a) return;
  return new Promise((resolve) => a.set({ [OPTIONS_KEY]: options }, () => resolve()));
}

export interface Preset {
  name: string;
  options: ExportOptions;
}

export async function loadPresets(): Promise<Preset[]> {
  const a = area();
  if (!a) return [];
  return new Promise((resolve) => {
    a.get(PRESETS_KEY, (res) => resolve((res?.[PRESETS_KEY] as Preset[]) ?? []));
  });
}

export async function savePresets(presets: Preset[]): Promise<void> {
  const a = area();
  if (!a) return;
  return new Promise((resolve) => a.set({ [PRESETS_KEY]: presets }, () => resolve()));
}
