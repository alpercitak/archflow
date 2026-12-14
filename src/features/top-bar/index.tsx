import AddGroup from './components/add-group';
import AddNote from './components/add-note';
import ClearAll from './components/clear-all';
import Divider from './components/divider';
import Export from './components/export';
import FitView from './components/fit-view';
import Import from './components/import';
import LoadExample from './components/load-example';
import ResetView from './components/reset-view';
import Share from './components/share';
import Simulate from './components/simulate';
import ZoomDisplay from './components/zoom-display';
import styles from './index.module.css';

export default function TopBar() {
  return (
    <div className={styles['topbar']}>
      <div className={styles['topbar__logo']}>
        arch<span>flow</span>
      </div>
      <Divider />
      <AddNote />
      <AddGroup />
      <ClearAll />
      <LoadExample />
      <Divider />
      <ZoomDisplay />
      <FitView />
      <ResetView />
      <Simulate />
      <div className={styles['topbar__right']}>
        <Share />
        <Import />
        <Export />
      </div>
    </div>
  );
}
