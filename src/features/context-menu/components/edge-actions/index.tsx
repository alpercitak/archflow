import { useAtomValue, useSetAtom } from 'jotai';
import { X } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import Button from '@/components/ui/button';
import DraftNumberInput from '@/components/ui/draft-number-input';
import Icon from '@/components/ui/icon';
import Input from '@/components/ui/input';
import { useEditHistoryKey } from '@/hooks/edit-history-key';
import { contextMenuAtom } from '@/stores/context-menu';
import {
  deleteEdgeActionAtom,
  edgesAtom,
  updateEdgeLabelActionAtom,
  updateEdgeSettingsActionAtom,
} from '@/stores/diagram';
import { MAX_RETRIES } from '@/stores/simulation/constants';
import styles from './index.module.css';

interface Props {
  edgeId: number;
}

export default function EdgeActions({ edgeId }: Props) {
  const edge = useAtomValue(edgesAtom).find((e) => e.id === edgeId);
  const updateLabel = useSetAtom(updateEdgeLabelActionAtom);
  const deleteEdge = useSetAtom(deleteEdgeActionAtom);
  const updateSettings = useSetAtom(updateEdgeSettingsActionAtom);
  const setContextMenu = useSetAtom(contextMenuAtom);
  const { historyKey, onFocus } = useEditHistoryKey();

  if (!edge) {
    return null;
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      setContextMenu(null);
    }
  };

  return (
    <div>
      <div className={styles['edge-actions__label']}>
        <Input
          aria-label="Connection label"
          placeholder="Label"
          autoFocus
          value={edge.label}
          onFocus={onFocus}
          onKeyDown={onKeyDown}
          onChange={(event) => updateLabel({ edgeId, label: event.target.value, historyKey: historyKey.current })}
        />
      </div>
      <div className={styles['edge-actions__number']} onKeyDown={onKeyDown}>
        <span>Share %</span>
        <DraftNumberInput
          aria-label="Traffic share percent"
          value={edge.sharePct ?? 100}
          max={100}
          onFocus={onFocus}
          onCommit={(sharePct) => updateSettings({ edgeId, settings: { sharePct }, historyKey: historyKey.current })}
        />
      </div>
      <div className={styles['edge-actions__number']} onKeyDown={onKeyDown}>
        <span>Retries</span>
        <DraftNumberInput
          aria-label="Retries"
          value={edge.retries ?? 0}
          max={MAX_RETRIES}
          onFocus={onFocus}
          onCommit={(value) =>
            updateSettings({ edgeId, settings: { retries: Math.floor(value) }, historyKey: historyKey.current })
          }
        />
      </div>
      <div className={styles['edge-actions__number']} onKeyDown={onKeyDown}>
        <span>Timeout ms</span>
        <DraftNumberInput
          aria-label="Timeout in milliseconds, 0 for none"
          value={edge.timeoutMs ?? 0}
          onFocus={onFocus}
          onCommit={(value) =>
            updateSettings({ edgeId, settings: { timeoutMs: value || undefined }, historyKey: historyKey.current })
          }
        />
      </div>
      <label className={styles['edge-actions__toggle']}>
        <span>Circuit breaker</span>
        <input
          type="checkbox"
          checked={edge.breaker ?? false}
          onChange={(event) => updateSettings({ edgeId, settings: { breaker: event.target.checked || undefined } })}
        />
      </label>
      <div className={styles['edge-actions__divider']} />
      <Button onClick={() => deleteEdge(edgeId)}>
        <Icon icon={X} />
        Delete connection
      </Button>
    </div>
  );
}
