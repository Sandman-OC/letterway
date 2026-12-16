import { useState } from 'react';
import { VICTORIAN_LETTERS } from '../letters/victorian.ts';
import { clearPicture, savePicture } from '../storage/pictures.ts';
import { LetterGlyph } from '../ui/LetterGlyph.tsx';
import { useOwnPictureUrl, usePictureUrl } from '../ui/usePicture.ts';
import type { PictureOwner } from './model.ts';

function PictureTile({ owner, char, version, onChanged }: { owner: PictureOwner; char: string; version: number; onChanged: () => void }) {
  const own = useOwnPictureUrl(owner, char, version);
  // What shows when this set has no picture: for a child, the shared set's.
  const behind = usePictureUrl(null, char, version);
  const child = owner !== 'shared';
  const shown = own ?? (child ? behind : null);
  const note = own ? (child ? 'Own picture' : 'Shared picture') : child && behind ? 'Shared picture' : 'Star';
  return (
    <li className="picture-tile" data-testid={`picture-tile-${char}`}>
      <div className="picture-face">
        <LetterGlyph char={char} />
        {shown ? <img className={own ? 'set-picture' : 'set-picture set-picture-behind'} src={shown} alt="" /> : <span className="set-star">★</span>}
      </div>
      <span className="picture-note">{note}</span>
      <div className="row">
        <label className="bar-button">
          {own ? 'Change' : 'Choose'}
          <input
            type="file"
            accept="image/*"
            hidden
            aria-label={`Choose a picture for ${char}`}
            data-testid={`choose-picture-${char}`}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void savePicture(owner, char, file).then(onChanged);
            }}
          />
        </label>
        {own && (
          <button type="button" aria-label={`Remove the picture for ${char}`} onClick={() => void clearPicture(owner, char).then(onChanged)}>
            Remove
          </button>
        )}
      </div>
    </li>
  );
}

/** A picture for each letter in one set: the shared default set, or one child's own set. */
export function PictureSet({ owner, title, onBack }: { owner: PictureOwner; title: string; onBack: () => void }) {
  const [version, setVersion] = useState(0);
  return (
    <main className="ot-page">
      <header className="bar">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <span className="bar-title">{title}</span>
      </header>
      <div className="ot-body">
        <p className="hint">
          {owner === 'shared'
            ? 'Every child sees these pictures, unless they have their own picture for that letter. Letters without a picture show a star.'
            : 'Pictures chosen here are for this child only. Letters without one show the shared picture, or a star.'}{' '}
          Pictures stay on this device.
        </p>
        <ul className="picture-grid">
          {VICTORIAN_LETTERS.map((l) => (
            <PictureTile key={l.char} owner={owner} char={l.char} version={version} onChanged={() => setVersion((v) => v + 1)} />
          ))}
        </ul>
      </div>
    </main>
  );
}
