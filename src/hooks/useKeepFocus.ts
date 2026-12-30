import { useEffect } from 'react';

const parentsOf = (element: Element) => {
  const parents: HTMLElement[] = [];
  for (let next = element.parentElement; next && next !== document.body; next = next.parentElement)
    parents.push(next);
  return parents;
};

/** When a control leaves the page while it has the focus, what it stood in gets the focus, so Tab and screen readers go on from there. */
export function useKeepFocus() {
  useEffect(() => {
    let last: EventTarget | null = null;
    let parents: HTMLElement[] = [];
    const onFocusIn = ({ target }: FocusEvent) => {
      last = target;
      parents = target instanceof Element ? parentsOf(target) : [];
    };
    const observer = new MutationObserver(() => {
      if (!(last instanceof Element) || last.isConnected) return;
      if (document.activeElement !== document.body) return;
      const around = parents.find((parent) => parent.isConnected);
      if (!around) return;
      const next = around.querySelector<HTMLElement>('main') ?? around;
      if (!next.hasAttribute('tabindex')) {
        next.tabIndex = -1;
        next.style.outline = 'none';
      }
      next.focus({ preventScroll: true });
    });
    document.addEventListener('focusin', onFocusIn);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      observer.disconnect();
    };
  }, []);
}
