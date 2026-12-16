import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, type AppStatus } from './App.tsx';
import { unlockOnTouch } from './sound/audio.ts';
import { requestPersistence } from './storage/db.ts';
import './styles.css';

async function offlineStatus(): Promise<AppStatus['offline']> {
  // Service workers need a secure address: https, or localhost while developing.
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return 'unsupported';
  if (!import.meta.env.PROD) return 'not-yet';
  await navigator.serviceWorker.register('/sw.js');
  const ready = await Promise.race([
    navigator.serviceWorker.ready.then(() => true),
    new Promise<boolean>((r) => setTimeout(() => r(false), 3000)),
  ]);
  return ready ? 'ready' : 'not-yet';
}

unlockOnTouch();

const root = createRoot(document.getElementById('root')!);
const render = (status: AppStatus) =>
  root.render(
    <StrictMode>
      <App status={status} />
    </StrictMode>,
  );

const status: AppStatus = { storage: 'unknown', offline: 'not-yet' };
render(status);
void Promise.all([requestPersistence().catch(() => 'unknown' as const), offlineStatus().catch(() => 'not-yet' as const)]).then(
  ([storage, offline]) => render({ storage, offline }),
);
