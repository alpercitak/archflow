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
  const { ref, selected, onPointerDown, onContextMenu, onFocus, onKeyDown } = useNodeElement(node, startDrag);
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
      {/* biome-ignore lint/a11y/useSemanticElements: styled as the box title, matching the node items. */}
      <div
        className={styles['group-item__title']}
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        onPointerDown={onPointerDown}
        onFocus={onFocus}
        onKeyDown={onKeyDown}
      >
        {node.label || 'Group'}
      </div>
      <div className={styles['group-item__resize']} onPointerDown={onResizePointerDown} />
    </div>
  );
}

export default memo(GroupItem);
