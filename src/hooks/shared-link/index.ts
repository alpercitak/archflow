import { useStore } from 'jotai';
import { useEffect } from 'react';
import { parseDiagram } from '@/hooks/import';
import { SHARE_PREFIX } from '@/hooks/share/constants';
import { fitViewActionAtom } from '@/stores/canvas';
import { loadDiagramActionAtom } from '@/stores/simulation';
import { showToastAtom } from '@/stores/toast';
import { afterPaint } from '@/utils/after-paint';
import { decodeShare } from '@/utils/decode-share';

// Loads the diagram from a share link, on page load or when one is opened in the same tab.
export const useSharedLink = () => {
  const store = useStore();

  useEffect(() => {
    const open = async () => {
      if (!location.hash.startsWith(SHARE_PREFIX)) {
        return;
      }
      const text = location.hash.slice(SHARE_PREFIX.length);
      // Removed before anything else, so a reload or a second effect run doesn't load it again.
      history.replaceState(null, '', location.pathname + location.search);
      // Read before loading: a first visit has no diagram of its own to protect.
      const hasOwnDiagram =
        localStorage.getItem('archflow:nodes') !== null || localStorage.getItem('archflow:edges') !== null;

      try {
        const diagram = parseDiagram(await decodeShare(text));
        if (!diagram) {
          throw new Error('Invalid shared diagram');
        }
        if (hasOwnDiagram && !window.confirm('Replace your diagram with the shared one? You can undo this.')) {
          return;
        }
        store.set(loadDiagramActionAtom, diagram);
        afterPaint(() => store.set(fitViewActionAtom));
        store.set(showToastAtom, 'Shared diagram opened');
      } catch {
        store.set(showToastAtom, 'This share link is damaged');
      }
    };

    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, [store]);
};
