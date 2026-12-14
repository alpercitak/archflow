import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Toast from '@/components/ui/toast';
import ContextMenu from '@/features/context-menu';
import SimTimeline from '@/features/sim-timeline';
import StatusBar from '@/features/status-bar';
import TopBar from '@/features/top-bar';
import Workspace from '@/features/workspace';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import './styles/global.css';

// biome-ignore lint/style/noNonNullAssertion: #root is defined in index.html
const elem = document.getElementById('root')!;

const app = (
  <StrictMode>
    <div>
      <TopBar />
      <Workspace />
      <SimTimeline />
      <StatusBar />
      <Toast />
      <ContextMenu />
    </div>
  </StrictMode>
);

createRoot(elem).render(app);
