import { useSetAtom, useStore } from 'jotai';
import type { DragEvent, KeyboardEvent } from 'react';
import NodeIcon from '@/components/app/node-icon';
import { DROP_OFFSET } from '@/features/canvas-wrapper/constants';
import { canvasSizeAtom, panXAtom, panYAtom, zoomAtom } from '@/stores/canvas';
import { addNodeActionAtom, nodesAtom } from '@/stores/diagram';
import type { NodeTemplate } from '@/types';
import { TAP_ADD_CASCADE, TAP_ADD_HEIGHT_RATIO } from '../../constants';
import styles from './index.module.css';

interface Props {
  item: NodeTemplate;
}

export default function NodeItem({ item }: Props) {
  const store = useStore();
  const addNode = useSetAtom(addNodeActionAtom);

  const onDragStart = (event: DragEvent<HTMLDivElement>) => {
    event.dataTransfer.setData('text/plain', JSON.stringify(item));
  };

  // Tap, click or Enter adds the node to the visible canvas; touch screens cannot drag it there.
  // It goes above the middle, clear of the inspector that covers the bottom on phones.
  const addToCanvas = () => {
    const { width, height } = store.get(canvasSizeAtom);
    const zoom = store.get(zoomAtom);
    // Steps repeated additions apart so they don't stack exactly.
    const shift = (store.get(nodesAtom).length % TAP_ADD_CASCADE.steps) * TAP_ADD_CASCADE.px;
    addNode({
      item,
      x: (width / 2 - store.get(panXAtom)) / zoom - DROP_OFFSET.x + shift,
      y: (height * TAP_ADD_HEIGHT_RATIO - store.get(panYAtom)) / zoom - DROP_OFFSET.y + shift,
    });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      addToCanvas();
    }
  };

  return (
    // biome-ignore lint/a11y/useSemanticElements: some browsers cannot drag a <button>.
    <div
      className={styles['node-item']}
      role="button"
      tabIndex={0}
      draggable
      onDragStart={onDragStart}
      onClick={addToCanvas}
      onKeyDown={onKeyDown}
    >
      <NodeIcon type={item.type} />
      <span className={styles['node-item__label']}>{item.label}</span>
    </div>
  );
}
