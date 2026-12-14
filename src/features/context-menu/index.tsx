import { useAtom } from 'jotai';
import { useLayoutEffect, useRef } from 'react';
import NodeActions from '@/components/app/node-actions';
import { contextMenuAtom } from '@/stores/context-menu';
import { placeMenu } from '@/utils/place-menu';
import EdgeActions from './components/edge-actions';
import styles from './index.module.css';

export default function ContextMenu() {
  const [contextMenu, setContextMenu] = useAtom(contextMenuAtom);

  const ref = useRef<HTMLDivElement>(null);

  // Positioned after layout because the size is needed, and it changes with the menu's content.
  useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu || !contextMenu) {
      return;
    }
    const place = () => {
      menu.style.left = `${placeMenu(contextMenu.x, menu.offsetWidth, window.innerWidth)}px`;
      menu.style.top = `${placeMenu(contextMenu.y, menu.offsetHeight, window.innerHeight)}px`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(menu);
    return () => observer.disconnect();
  }, [contextMenu]);

  useLayoutEffect(() => {
    const menu = ref.current;
    const returnFocus = contextMenu?.returnFocus;
    if (!menu || !returnFocus) {
      return;
    }
    menu.querySelector('button')?.focus();
    return () => {
      // Left alone if focus has since moved elsewhere.
      if (document.activeElement === document.body || menu.contains(document.activeElement)) {
        returnFocus.focus();
      }
    };
  }, [contextMenu]);

  if (!contextMenu) {
    return null;
  }

  return (
    <div ref={ref} className={styles['context-menu']} onMouseLeave={() => setContextMenu(null)}>
      {'nodeId' in contextMenu ? (
        <NodeActions nodeId={contextMenu.nodeId} />
      ) : (
        <EdgeActions edgeId={contextMenu.edgeId} />
      )}
    </div>
  );
}
