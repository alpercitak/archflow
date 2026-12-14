import { useAtomValue } from 'jotai';
import { selectionBoxAtom } from '@/stores/diagram';
import styles from './index.module.css';

export default function SelectionBox() {
  const box = useAtomValue(selectionBoxAtom);

  if (!box) {
    return null;
  }

  const style = {
    left: Math.min(box.a.x, box.b.x),
    top: Math.min(box.a.y, box.b.y),
    width: Math.abs(box.b.x - box.a.x),
    height: Math.abs(box.b.y - box.a.y),
  };

  return <div className={styles['selection-box']} style={style} />;
}
