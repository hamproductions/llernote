import { useEffect, useState } from 'react';

export const useAsyncData = <T>(load: () => Promise<T>, enabled = true) => {
  const [data, setData] = useState<T>();
  useEffect(() => {
    if (!enabled) return;
    let mounted = true;
    let pending = false;
    let retry = false;
    const request = () => {
      if (pending) {
        retry = true;
        return;
      }
      pending = true;
      void load().then(
        (value) => {
          pending = false;
          retry = false;
          if (mounted) setData(value);
        },
        (error: unknown) => {
          pending = false;
          console.error(error);
          if (mounted && retry) {
            retry = false;
            request();
          }
        }
      );
    };
    request();
    window.addEventListener('online', request);
    return () => {
      mounted = false;
      window.removeEventListener('online', request);
    };
  }, [load, enabled]);
  return data;
};
