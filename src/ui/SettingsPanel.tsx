import type { OffPathRule, PathWidth } from '../engine/tracer.ts';
import type { Hand, LetterForm } from '../letters/victorian.ts';
import type { Settings, TrailKind } from '../settings.ts';

interface Choice<T extends string> {
  value: T;
  label: string;
}

const WIDTHS: Choice<PathWidth>[] = [
  { value: 'wide', label: 'Wide' },
  { value: 'medium', label: 'Medium' },
  { value: 'thin', label: 'Thin' },
];

const OFF_PATH: Choice<OffPathRule>[] = [
  { value: 'stay', label: 'Stay where they are' },
  { value: 'last-key', label: 'Back to the last point' },
  { value: 'start', label: 'Back to the start' },
];

const TRAILS: Choice<TrailKind>[] = [
  { value: 'pictures', label: 'Pictures' },
  { value: 'pencil', label: 'Pencil line' },
];

const FORMS: Choice<LetterForm>[] = [
  { value: 'unjoined', label: 'Unjoined' },
  { value: 'joined', label: 'Joined' },
];

const HANDS: Choice<Hand>[] = [
  { value: 'right', label: 'Right-handed' },
  { value: 'left', label: 'Left-handed' },
];

function Group<T extends string>(props: {
  name: string;
  legend: string;
  choices: Choice<T>[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="choice-group">
      <legend>{props.legend}</legend>
      {props.choices.map((c) => (
        <label key={c.value} className={c.value === props.value ? 'chip chip-on' : 'chip'}>
          <input
            type="radio"
            name={props.name}
            value={c.value}
            checked={c.value === props.value}
            onChange={() => props.onChange(c.value)}
          />
          {c.label}
        </label>
      ))}
    </fieldset>
  );
}

export function SettingsPanel({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }) {
  return (
    <section className="settings" aria-label="Tracing settings">
      <Group name="pathWidth" legend="Path width" choices={WIDTHS} value={settings.pathWidth} onChange={(pathWidth) => onChange({ ...settings, pathWidth })} />
      <Group name="offPath" legend="Going off the path" choices={OFF_PATH} value={settings.offPath} onChange={(offPath) => onChange({ ...settings, offPath })} />
      <Group name="trail" legend="Trail" choices={TRAILS} value={settings.trail} onChange={(trail) => onChange({ ...settings, trail })} />
      <Group name="form" legend="Letter form" choices={FORMS} value={settings.form} onChange={(form) => onChange({ ...settings, form })} />
      <Group name="hand" legend="Formations" choices={HANDS} value={settings.hand} onChange={(hand) => onChange({ ...settings, hand })} />
    </section>
  );
}
