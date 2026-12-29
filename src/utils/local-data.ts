import { LIVE_SORT_PREFIX } from './live-sort';
import { todayString } from './today';
import { writeStorage } from './write-storage';

const OWN_PREFIXES = [
  'llernote-',
  'llernote:',
  'personal-sync:llernote',
  ...Object.values(LIVE_SORT_PREFIX).map((prefix) => `${prefix}-`)
];
const OWN_KEYS = ['mypick-live-state'];

const DEVICE_PREFIXES = ['personal-sync:', 'llernote-synced-'];

const isOwnKey = (key: string) =>
  OWN_KEYS.includes(key) || OWN_PREFIXES.some((prefix) => key.startsWith(prefix));

const isBackupKey = (key: string) =>
  isOwnKey(key) && !DEVICE_PREFIXES.some((prefix) => key.startsWith(prefix));

/** the-sorter keeps its data in the same browser storage, so only touch LLerNote's own keys. */
export const getOwnKeys = () => Object.keys(localStorage).filter(isOwnKey);

export const getBackupEntries = (except: string[]): Record<string, string> =>
  Object.fromEntries(
    getOwnKeys()
      .filter((key) => isBackupKey(key) && !except.includes(key))
      .map((key) => [key, localStorage.getItem(key) ?? ''])
  );

export const isRawCopy = (data: unknown) =>
  typeof data === 'object' && data !== null && Object.keys(data).some(isOwnKey);

/** Never replaces what this device already has. Returns whether something was left out for that reason. */
export const restoreEntries = (entries: Record<string, string>) => {
  let isLeftOut = false;
  for (const [key, text] of Object.entries(entries)) {
    if (!isBackupKey(key) || typeof text !== 'string') continue;
    const own = localStorage.getItem(key);
    if (own !== null) {
      isLeftOut ||= own !== text;
      continue;
    }
    writeStorage(key, text);
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: text }));
  }
  return isLeftOut;
};

export const clearLocalData = () => getOwnKeys().forEach((key) => localStorage.removeItem(key));

export const downloadRawBackup = () => {
  const entries = getOwnKeys().map((key) => [key, localStorage.getItem(key)]);
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(Object.fromEntries(entries), null, 2)], { type: 'application/json' })
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `llernote-raw-${todayString()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};
