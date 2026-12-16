import type { OffPathRule, PathWidth } from '../engine/tracer.ts';
import type { Hand, LetterForm } from '../letters/victorian.ts';
import type { DemoSpeed, LetterSize, PlayMode, Settings, TrailKind } from '../settings.ts';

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

const MODES: Choice<PlayMode>[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'five-stars', label: '5 stars' },
];

const SIZES: Choice<LetterSize>[] = [
  { value: 'big', label: 'Big' },
  { value: 'medium', label: 'Medium' },
  { value: 'small', label: 'Small' },
];

const SPEEDS: Choice<DemoSpeed>[] = [
  { value: 'slow', label: 'Slow' },
  { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Fast' },
];

type Switch = 'on' | 'off';
const ON_OFF: Choice<Switch>[] = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
];

const LOCK: Choice<Switch>[] = [
  { value: 'off', label: 'Anyone can open it' },
  { value: 'on', label: 'Locked with the OT PIN' },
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

interface PanelProps {
  settings: Settings;
  onChange: (s: Settings) => void;
  /** The lock is set in the OT area only, where the PIN is known. */
  showLock?: boolean;
}

export function SettingsPanel({ settings, onChange, showLock = false }: PanelProps) {
  const set = <K extends keyof Settings>(key: K) => (value: Settings[K]) => onChange({ ...settings, [key]: value });
  const toggle = (key: 'easyKeys' | 'drawOnModel' | 'showModel' | 'sayNames' | 'locked') => ({
    value: (settings[key] ? 'on' : 'off') as Switch,
    onChange: (v: Switch) => onChange({ ...settings, [key]: v === 'on' }),
  });
  return (
    <section className="settings" aria-label="Tracing settings">
      <Group name="mode" legend="Mode" choices={MODES} value={settings.mode} onChange={set('mode')} />
      <Group name="size" legend="Letter size" choices={SIZES} value={settings.size} onChange={set('size')} />
      <Group name="pathWidth" legend="Path width" choices={WIDTHS} value={settings.pathWidth} onChange={set('pathWidth')} />
      <Group name="offPath" legend="Going off the path" choices={OFF_PATH} value={settings.offPath} onChange={set('offPath')} />
      <Group name="trail" legend="Trail" choices={TRAILS} value={settings.trail} onChange={set('trail')} />
      <Group name="easyKeys" legend="Easier key points" choices={ON_OFF} {...toggle('easyKeys')} />
      <Group name="drawOnModel" legend="Draw only on the model" choices={ON_OFF} {...toggle('drawOnModel')} />
      <Group name="showModel" legend="Show the model" choices={ON_OFF} {...toggle('showModel')} />
      <Group name="demoSpeed" legend="Demo speed" choices={SPEEDS} value={settings.demoSpeed} onChange={set('demoSpeed')} />
      <Group name="sayNames" legend="Say letter names" choices={ON_OFF} {...toggle('sayNames')} />
      <Group name="form" legend="Letter form" choices={FORMS} value={settings.form} onChange={set('form')} />
      <Group name="hand" legend="Formations" choices={HANDS} value={settings.hand} onChange={set('hand')} />
      {showLock && <Group name="locked" legend="Settings panel" choices={LOCK} {...toggle('locked')} />}
      {settings.mode === 'five-stars' && (
        <p className="hint">5 stars: five tracings in a row, each harder: wide path, medium, thin, start dots only, then the model hidden. Path width and Show the model apply in Normal mode.</p>
      )}
    </section>
  );
}
