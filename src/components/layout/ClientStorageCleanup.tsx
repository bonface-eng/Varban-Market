'use client';

import { useEffect } from 'react';

/** Remove old walkthrough-only browser flags left by earlier application versions. */
export default function ClientStorageCleanup() {
  useEffect(() => {
    const removeObsoleteKeys = (storage: Storage) => {
      try {
        const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter((key): key is string => Boolean(key));
        keys.filter(key => /(tutorial|walkthrough|guided.?tour|onboarding.*complete)/i.test(key)).forEach(key => storage.removeItem(key));
      } catch {
        // Storage can be unavailable in hardened browser contexts.
      }
    };
    removeObsoleteKeys(window.localStorage);
    removeObsoleteKeys(window.sessionStorage);
  }, []);
  return null;
}
