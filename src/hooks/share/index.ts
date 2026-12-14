import { useSetAtom, useStore } from 'jotai';
import { edgesAtom, nodesAtom } from '@/stores/diagram';
import { showToastAtom } from '@/stores/toast';
import { encodeShare } from '@/utils/encode-share';
import { SHARE_PREFIX } from './constants';

export const useShare = () => {
  const store = useStore();
  const showToast = useSetAtom(showToastAtom);

  return async () => {
    const nodes = store.get(nodesAtom);
    if (nodes.length === 0) {
      showToast('Nothing to share');
      return;
    }
    const link = encodeShare(nodes, store.get(edgesAtom)).then(
      (text) => `${location.origin}${location.pathname}${SHARE_PREFIX}${text}`,
    );
    try {
      // Passing the pending text keeps the click's clipboard permission while the link is compressed.
      const blob = link.then((text) => new Blob([text], { type: 'text/plain' }));
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
      showToast('Link copied');
    } catch {
      history.replaceState(null, '', await link);
      showToast('Copy the link from the address bar');
    }
  };
};
