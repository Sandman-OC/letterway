import { useEffect, useState } from 'react';
import { VICTORIAN_LETTERS } from './letters/victorian.ts';
import { loadSettings, saveSettings, type Settings } from './settings.ts';
import { TraceScreen } from './ui/TraceScreen.tsx';
import { SpeedCheck } from './ui/SpeedCheck.tsx';
import { SettingsPanel } from './ui/SettingsPanel.tsx';
import { usePictureUrl } from './ui/usePicture.ts';
import { LetterGlyph } from './ui/LetterGlyph.tsx';

type Screen = { name: 'home' } | { name: 'trace'; char: string } | { name: 'speed' };

export interface AppStatus {
  storage: 'kept' | 'may-be-cleared' | 'unknown';
  offline: 'ready' | 'not-yet' | 'unsupported';
}

export function App({ status }: { status: AppStatus }) {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [settings, setSettings] = useState<Settings>(loadSettings);

  useEffect(() => saveSettings(settings), [settings]);

  if (screen.name === 'trace') {
    return <TraceScreen char={screen.char} settings={settings} onBack={() => setScreen({ name: 'home' })} />;
  }
  if (screen.name === 'speed') {
    return <SpeedCheck settings={settings} onBack={() => setScreen({ name: 'home' })} />;
  }
  return (
    <main className="home">
      <h1>Trace a letter</h1>
      <div className="letter-tiles">
        {VICTORIAN_LETTERS.map((l) => (
          <LetterTile key={l.char} char={l.char} onOpen={() => setScreen({ name: 'trace', char: l.char })} />
        ))}
      </div>
      <SettingsPanel settings={settings} onChange={setSettings} />
      <button type="button" className="wide-button" onClick={() => setScreen({ name: 'speed' })}>
        Pencil speed check
      </button>
      <p className="status" data-testid="status">
        {status.offline === 'ready' ? 'Works offline. ' : status.offline === 'not-yet' ? 'Getting ready to work offline. ' : 'Offline use needs a secure (https) address. '}
        {status.storage === 'kept'
          ? 'Saved pictures are kept on this device.'
          : status.storage === 'may-be-cleared'
            ? 'Add the app to the Home Screen so saved pictures are kept.'
            : ''}
      </p>
    </main>
  );
}

function LetterTile({ char, onOpen }: { char: string; onOpen: () => void }) {
  const url = usePictureUrl(char);
  return (
    <button type="button" className="letter-tile" onClick={onOpen} aria-label={`Trace ${char}`}>
      <LetterGlyph char={char} />
      {url && <img className="letter-picture" src={url} alt="" />}
    </button>
  );
}
