import { useEffect, useMemo, useRef, useState, type DependencyList } from 'react';
import { RETRY_MS } from './useAsyncData';
import type { WorkerFailure, WorkerRequest, WorkerResponse } from '~/workers/derived-data';

type RequestType = WorkerRequest['type'];
type RequestFor<T extends RequestType> = Extract<WorkerRequest, { type: T }>;
type ResponseFor<T extends RequestType> = Extract<WorkerResponse, { type: T }>['result'];

let requestId = 0;

export const useDerivedDataWorker = <T extends RequestType>(
  type: T,
  payload: RequestFor<T>['payload'],
  deps: DependencyList
) => {
  const [result, setResult] = useState<WorkerResponse['result']>();
  const [pending, setPending] = useState(true);
  const workerRef = useRef<Worker | null>(null);
  const payloadMemo = useMemo(() => payload, deps);

  useEffect(() => {
    if (typeof Worker === 'undefined') {
      setPending(false);
      return;
    }

    let id = 0;
    let later: ReturnType<typeof setTimeout> | undefined;
    let worker = workerRef.current;

    const handleMessage = (event: MessageEvent<WorkerResponse | WorkerFailure>) => {
      if (event.data.id !== id) return;
      if (event.data.type === 'failed') {
        clearTimeout(later);
        later = setTimeout(request, RETRY_MS);
        return;
      }
      if (event.data.type !== type) return;
      setResult(event.data.result);
      setPending(false);
    };

    const handleError = () => {
      worker?.removeEventListener('message', handleMessage);
      worker?.removeEventListener('error', handleError);
      worker?.terminate();
      worker = null;
      workerRef.current = null;
    };
    const request = () => {
      if (!worker) {
        worker = new Worker(new URL('../workers/derived-data.ts', import.meta.url), {
          type: 'module'
        });
        workerRef.current = worker;
        worker.addEventListener('message', handleMessage);
        worker.addEventListener('error', handleError);
      }
      id = ++requestId;
      setPending(true);
      worker.postMessage({ id, type, payload: payloadMemo } as RequestFor<T>);
    };
    worker?.addEventListener('message', handleMessage);
    worker?.addEventListener('error', handleError);
    request();
    window.addEventListener('online', request);

    return () => {
      clearTimeout(later);
      worker?.removeEventListener('message', handleMessage);
      worker?.removeEventListener('error', handleError);
      window.removeEventListener('online', request);
    };
  }, [type, payloadMemo]);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    },
    []
  );

  return {
    result: result as ResponseFor<T> | undefined,
    pending,
    loading: pending && result === undefined
  };
};
