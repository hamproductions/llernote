const reloadedKey = 'llernote-stale-reload';
const retryAfterMs = 60_000;

/** After a deploy an open tab asks for files that no longer exist. Load the new version once. */
export const reloadOnMissingFile = () => {
  const onMissing = (event: Event) => {
    if (Date.now() - Number(sessionStorage.getItem(reloadedKey)) < retryAfterMs) return;
    sessionStorage.setItem(reloadedKey, String(Date.now()));
    event.preventDefault();
    window.location.reload();
  };
  window.addEventListener('vite:preloadError', onMissing);
  return () => window.removeEventListener('vite:preloadError', onMissing);
};
