import { useState } from 'react';
import { PinPad } from '../ot/PinGate.tsx';
import type { Settings } from '../settings.ts';
import { loadPin } from '../storage/profiles.ts';
import { SettingsPanel } from './SettingsPanel.tsx';

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
  onClose: () => void;
}

/**
 * The tracing settings, opened from the gear. When the OT has locked them,
 * the OT PIN is asked first; the lock itself is changed only in the OT area.
 */
export function SettingsSheet({ settings, onChange, onClose }: Props) {
  const [open, setOpen] = useState(!settings.locked);
  const [error, setError] = useState<string | undefined>();
  return (
    <div className="sheet-backdrop">
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Tracing settings">
        <header className="sheet-head">
          <h2>Tracing settings</h2>
          <button type="button" onClick={onClose}>
            {open ? 'Done' : 'Cancel'}
          </button>
        </header>
        {open ? (
          <SettingsPanel settings={settings} onChange={onChange} />
        ) : (
          <PinPad
            label="Enter the OT PIN to change the settings"
            error={error}
            onDone={(pin) =>
              void loadPin().then((saved) => {
                if (saved !== undefined && pin === saved) setOpen(true);
                else setError('That PIN is not right.');
              })
            }
          />
        )}
      </div>
    </div>
  );
}
