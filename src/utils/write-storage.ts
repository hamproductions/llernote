const STORAGE_FAILED = 'llernote:storage-failed';

/** Every write goes through here, so that a full storage is always told and never only looks saved. */
export const writeStorage = (key: string, text: string) => {
  try {
    localStorage.setItem(key, text);
  } catch (error) {
    queueMicrotask(() => window.dispatchEvent(new Event(STORAGE_FAILED)));
    throw error;
  }
};

export const onStorageFailed = (listener: () => void) => {
  window.addEventListener(STORAGE_FAILED, listener);
  return () => window.removeEventListener(STORAGE_FAILED, listener);
};
