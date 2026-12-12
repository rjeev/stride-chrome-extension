import { DEFAULT_STORAGE } from './defaults';
import type { StorageKey, StrideStorageSchema } from '../types';

const isChromeStorageAvailable = (): boolean => {
  return (
    typeof chrome !== 'undefined' &&
    Boolean(chrome.storage) &&
    Boolean(chrome.storage.local)
  );
};

export async function getStorageValue<K extends StorageKey>(
  key: K
): Promise<StrideStorageSchema[K]> {
  const fallback = DEFAULT_STORAGE[key];

  if (isChromeStorageAvailable()) {
    const result = await chrome.storage.local.get(key);
    if (result && result[key] !== undefined) {
      if (
        typeof fallback === 'object' &&
        fallback !== null &&
        !Array.isArray(fallback) &&
        typeof result[key] === 'object' &&
        result[key] !== null
      ) {
        return { ...fallback, ...(result[key] as object) } as StrideStorageSchema[K];
      }
      return result[key] as StrideStorageSchema[K];
    }
    return fallback;
  }

  // Fallback for standalone web preview / test runner without chrome.storage
  if (typeof globalThis.localStorage !== 'undefined') {
    const raw = globalThis.localStorage.getItem(`stride:${key}`);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (
          typeof fallback === 'object' &&
          fallback !== null &&
          !Array.isArray(fallback) &&
          typeof parsed === 'object' &&
          parsed !== null
        ) {
          return { ...fallback, ...parsed } as StrideStorageSchema[K];
        }
        return parsed as StrideStorageSchema[K];
      } catch {
        return fallback;
      }
    }
  }

  return fallback;
}

export async function setStorageValue<K extends StorageKey>(
  key: K,
  value: StrideStorageSchema[K]
): Promise<void> {
  if (isChromeStorageAvailable()) {
    await chrome.storage.local.set({ [key]: value });
    return;
  }

  if (typeof globalThis.localStorage !== 'undefined') {
    globalThis.localStorage.setItem(`stride:${key}`, JSON.stringify(value));
    if (typeof CustomEvent !== 'undefined' && typeof globalThis.dispatchEvent === 'function') {
      globalThis.dispatchEvent(
        new CustomEvent('stride-local-storage', { detail: { key, value } })
      );
    }
  }
}

export async function updateStorageValue<K extends StorageKey>(
  key: K,
  updater: (prev: StrideStorageSchema[K]) => StrideStorageSchema[K]
): Promise<StrideStorageSchema[K]> {
  const prev = await getStorageValue(key);
  const next = updater(prev);
  await setStorageValue(key, next);
  return next;
}

export async function exportAllStorage(): Promise<StrideStorageSchema> {
  const keys = Object.keys(DEFAULT_STORAGE) as StorageKey[];
  const entries = await Promise.all(
    keys.map(async (k) => [k, await getStorageValue(k)] as const)
  );
  return Object.fromEntries(entries) as unknown as StrideStorageSchema;
}

export async function importAllStorage(
  partial: Partial<StrideStorageSchema>
): Promise<void> {
  const keys = Object.keys(DEFAULT_STORAGE) as StorageKey[];
  for (const key of keys) {
    if (partial[key] !== undefined) {
      await setStorageValue(key, partial[key] as StrideStorageSchema[typeof key]);
    }
  }
}
