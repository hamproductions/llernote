import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import type { ReactNode } from 'react';

const DetailStackHost = lazy(() => import('./DetailStackHost'));

type Kind = 'song' | 'event' | 'venue' | 'costume';
type Item = { kind: Kind; id: string };
type DetailApi = {
  openSong: (id: string) => void;
  openEvent: (id: string) => void;
  openVenue: (id: string) => void;
  openCostume: (id: string) => void;
};

const Ctx = createContext<DetailApi | null>(null);
const NOOP: DetailApi = { openSong() {}, openEvent() {}, openVenue() {}, openCostume() {} };
export const useDetail = () => useContext(Ctx) ?? NOOP;

const MAX_DEPTH = 30;
const KINDS: Kind[] = ['song', 'event', 'venue', 'costume'];

const parseView = (search: string): Item | null => {
  const view = new URLSearchParams(search).get('view');
  if (!view) return null;
  const sep = view.indexOf('-');
  if (sep < 0) return null;
  const kind = view.slice(0, sep) as Kind;
  const id = view.slice(sep + 1);
  return KINDS.includes(kind) && id ? { kind, id } : null;
};

const getUrl = (stack: Item[]) => {
  const top = stack[stack.length - 1];
  const url = new URL(window.location.href);
  if (top) url.searchParams.set('view', `${top.kind}-${top.id}`);
  else url.searchParams.delete('view');
  return url;
};

const readStack = (): Item[] => {
  const saved = window.history.state?.detailStack as Item[] | undefined;
  if (saved) return saved;
  const item = parseView(window.location.search);
  return item ? [item] : [];
};

const getPushedCount = (): number => window.history.state?.detailPushed ?? 0;

const pushEntry = (detailStack: Item[]) =>
  window.history.pushState(
    { detailStack, detailPushed: getPushedCount() + 1 },
    '',
    getUrl(detailStack)
  );

const replaceEntry = (detailStack: Item[]) =>
  window.history.replaceState({ ...window.history.state, detailStack }, '', getUrl(detailStack));

export function DetailStackProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Item[]>([]);
  const isClosing = useRef(false);
  const api = useMemo<DetailApi>(() => {
    const push = (it: Item) => {
      const current = readStack();
      const top = current[current.length - 1];
      if (top && top.kind === it.kind && top.id === it.id) return;
      if (current.length >= MAX_DEPTH) return;
      const next = [...current, it];
      pushEntry(next);
      setStack(next);
    };
    return {
      openSong: (id) => push({ kind: 'song', id }),
      openEvent: (id) => push({ kind: 'event', id }),
      openVenue: (id) => push({ kind: 'venue', id }),
      openCostume: (id) => push({ kind: 'costume', id })
    };
  }, []);
  const back = () => window.history.back();
  const close = () => {
    const pushed = getPushedCount();
    if (pushed > 0) {
      isClosing.current = true;
      window.history.go(-pushed);
    } else {
      replaceEntry([]);
    }
    setStack([]);
  };
  const replaceEvent = (id: string) => {
    const next: Item[] = [...stack.slice(0, -1), { kind: 'event', id }];
    replaceEntry(next);
    setStack(next);
  };
  const top = stack[stack.length - 1];
  const onBack = stack.length > 1 ? back : undefined;

  useEffect(() => {
    const onPopState = () => {
      if (isClosing.current) replaceEntry([]);
      isClosing.current = false;
      setStack(readStack());
    };
    setStack(readStack());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  return (
    <Ctx.Provider value={api}>
      {children}
      {top && (
        <Suspense fallback={null}>
          <DetailStackHost
            item={top}
            onBack={onBack}
            onClose={close}
            openSong={api.openSong}
            openEvent={api.openEvent}
            replaceEvent={replaceEvent}
          />
        </Suspense>
      )}
    </Ctx.Provider>
  );
}
