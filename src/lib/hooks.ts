import { useEffect, useRef } from 'react';
import { useBlocker } from 'react-router-dom';

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · Founder Intelligence` : 'Founder Intelligence';
  }, [title]);
}

/**
 * Blocks in-app navigation (surfaced via `blocker`) and tab close while `dirty`.
 * Call `allowNavigation()` right before navigating after a successful save/delete.
 */
export function useUnsavedGuard(dirty: boolean) {
  const allow = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !allow.current && dirty && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);
  return {
    blocker,
    allowNavigation: () => {
      allow.current = true;
    },
  };
}
