import { LIVE_SORT_PREFIX } from './live-sort';

const OWN_PREFIXES = [
  'llernote-',
  'llernote:',
  'personal-sync:llernote',
  ...Object.values(LIVE_SORT_PREFIX).map((prefix) => `${prefix}-`)
];
const OWN_KEYS = ['mypick-live-state'];

/** the-sorter keeps its data in the same browser storage, so only touch LLerNote's own keys. */
export const getOwnKeys = () =>
  Object.keys(localStorage).filter(
    (key) => OWN_KEYS.includes(key) || OWN_PREFIXES.some((prefix) => key.startsWith(prefix))
  );

export const clearLocalData = () => getOwnKeys().forEach((key) => localStorage.removeItem(key));

export const downloadRawBackup = () => {
  const entries = getOwnKeys().map((key) => [key, localStorage.getItem(key)]);
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(Object.fromEntries(entries), null, 2)], { type: 'application/json' })
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `llernote-raw-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};
