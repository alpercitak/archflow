import clsx from 'clsx';
import { memo, type PointerEvent as ReactPointerEvent } from 'react';
import { GROUP_DEFAULT_SIZE } from '@/stores/diagram/constants';
import type { DiagramNode } from '@/types';
import type { StartDrag, StartResize } from '../../hooks/node-drag';
import { useNodeElement } from '../../hooks/node-element';
import styles from './index.module.css';

interface GroupItemProps {
  node: DiagramNode;
  startDrag: StartDrag;
  startResize: StartResize;
}

// Only the title and the corner handle take the pointer, so the canvas inside a group still pans and box-selects.
function GroupItem({ node, startDrag, startResize }: GroupItemProps) {
  const { ref, selected, onPointerDown, onContextMenu } = useNodeElement(node, startDrag);
  const { width = GROUP_DEFAULT_SIZE.width, height = GROUP_DEFAULT_SIZE.height } = node;

  const onResizePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button === 0) {
      startResize(e.nativeEvent, node);
    }
  };

  return (
    <div
      ref={ref}
      className={clsx(styles['group-item'], selected && styles['group-item--selected'])}
      style={{ left: node.x, top: node.y, width, height }}
      onContextMenu={onContextMenu}
    >
      <div className={styles['group-item__title']} onPointerDown={onPointerDown}>
        {node.label || 'Group'}
      </div>
      <div className={styles['group-item__resize']} onPointerDown={onResizePointerDown} />
    </div>
  );
}

export default memo(GroupItem);
