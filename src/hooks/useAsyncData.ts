import { useEffect, useState } from 'react';

export const RETRY_MS = 5000;

export const useAsyncData = <T>(load: () => Promise<T>, enabled = true) => {
  const [data, setData] = useState<T>();
  useEffect(() => {
    if (!enabled) return;
    let mounted = true;
    let pending = false;
    let retry = false;
    let failed = false;
    let later: ReturnType<typeof setTimeout> | undefined;
    const request = () => {
      clearTimeout(later);
      if (pending) {
        retry = true;
        return;
      }
      pending = true;
      void load().then(
        (value) => {
          pending = false;
          retry = false;
          failed = false;
          if (mounted) setData(value);
        },
        (error: unknown) => {
          pending = false;
          failed = true;
          console.error(error);
          if (!mounted) return;
          if (retry) {
            retry = false;
            request();
          } else later = setTimeout(request, RETRY_MS);
        }
      );
    };
    const retryWhenSeen = () => {
      if (failed && !document.hidden) request();
    };
    request();
    window.addEventListener('online', request);
    document.addEventListener('visibilitychange', retryWhenSeen);
    return () => {
      mounted = false;
      clearTimeout(later);
      window.removeEventListener('online', request);
      document.removeEventListener('visibilitychange', retryWhenSeen);
    };
  }, [load, enabled]);
  return data;
};
