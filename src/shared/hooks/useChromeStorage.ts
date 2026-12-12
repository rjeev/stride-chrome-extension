import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_STORAGE } from '../storage/defaults';
import { getStorageValue, setStorageValue } from '../storage/chrome-storage';
import type { StorageKey, StrideStorageSchema } from '../types';

export function useChromeStorage<K extends StorageKey>(
  key: K
): [
  StrideStorageSchema[K],
  (
    updater:
      | StrideStorageSchema[K]
      | ((prev: StrideStorageSchema[K]) => StrideStorageSchema[K])
  ) => Promise<void>,
  boolean,
] {
  const [value, setValue] = useState<StrideStorageSchema[K]>(DEFAULT_STORAGE[key]);
  const [loaded, setLoaded] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    getStorageValue(key).then((initial) => {
      if (mounted) {
        setValue(initial);
        setLoaded(true);
      }
    });

    const handleChromeChange = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string
    ) => {
      if (areaName === 'local' && changes[key] && mounted) {
        const fallback = DEFAULT_STORAGE[key];
        const nextRaw = changes[key].newValue;
        if (nextRaw === undefined) return;
        if (
          typeof fallback === 'object' &&
          fallback !== null &&
          !Array.isArray(fallback) &&
          typeof nextRaw === 'object' &&
          nextRaw !== null
        ) {
          setValue({ ...fallback, ...nextRaw } as StrideStorageSchema[K]);
        } else {
          setValue(nextRaw as StrideStorageSchema[K]);
        }
      }
    };

    const handleLocalEvent = (event: Event) => {
      const custom = event as CustomEvent<{ key: string; value: unknown }>;
      if (custom.detail?.key === key && mounted) {
        setValue(custom.detail.value as StrideStorageSchema[K]);
      }
    };

    if (
      typeof chrome !== 'undefined' &&
      chrome.storage &&
      chrome.storage.onChanged
    ) {
      chrome.storage.onChanged.addListener(handleChromeChange);
    } else if (typeof window !== 'undefined') {
      window.addEventListener('stride-local-storage', handleLocalEvent);
    }

    return () => {
      mounted = false;
      if (
        typeof chrome !== 'undefined' &&
        chrome.storage &&
        chrome.storage.onChanged
      ) {
        chrome.storage.onChanged.removeListener(handleChromeChange);
      } else if (typeof window !== 'undefined') {
        window.removeEventListener('stride-local-storage', handleLocalEvent);
      }
    };
  }, [key]);

  const update = useCallback(
    async (
      updater:
        | StrideStorageSchema[K]
        | ((prev: StrideStorageSchema[K]) => StrideStorageSchema[K])
    ) => {
      const current = await getStorageValue(key);
      const next =
        typeof updater === 'function'
          ? (updater as (prev: StrideStorageSchema[K]) => StrideStorageSchema[K])(
              current
            )
          : updater;
      setValue(next);
      await setStorageValue(key, next);
    },
    [key]
  );

  return [value, update, loaded];
}
