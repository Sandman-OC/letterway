import type { OffPathRule, PathWidth } from '../engine/tracer.ts';
import type { PenThickness, PictureSpacing } from '../engine/trail.ts';
import type { Hand, LetterForm } from '../letters/victorian.ts';
import { STICKER_SETS, type StickerSet } from '../art/stickers.ts';
import type { DemoSpeed, FreeDrawing, GuideLine, LetterSize, PlayMode, Settings, Spoken, StrokeTips, TrailKind } from '../settings.ts';
import type { HandTone } from './demoHand.ts';
import type { FillStrength, WritingLines } from './writingLines.ts';

interface Choice<T extends string> {
  value: T;
  label: string;
}

const WIDTHS: Choice<PathWidth>[] = [
  { value: 'extra-wide', label: 'Extra wide' },
  { value: 'wide', label: 'Wide' },
  { value: 'medium', label: 'Medium' },
  { value: 'thin', label: 'Thin' },
  { value: 'extra-thin', label: 'Extra thin' },
];

const GUIDE_LINES: Choice<GuideLine>[] = [
  { value: 'thin', label: 'Thin' },
  { value: 'medium', label: 'Medium' },
  { value: 'thick', label: 'Thick' },
  { value: 'extra-thick', label: 'Extra thick' },
];

const OFF_PATH: Choice<OffPathRule>[] = [
  { value: 'stay', label: 'Stay where they are' },
  { value: 'last-key', label: 'Back to the last point' },
  { value: 'start', label: 'Back to the start' },
];

const TRAILS: Choice<TrailKind>[] = [
  { value: 'pictures', label: 'Pictures' },
  { value: 'stickers', label: 'Stickers' },
  { value: 'pencil', label: 'Pencil line' },
  { value: 'pen', label: 'Pen line' },
];

const SPACINGS: Choice<PictureSpacing>[] = [
  { value: 'close', label: 'Close together' },
  { value: 'normal', label: 'Normal' },
  { value: 'spread', label: 'Spread out' },
];

const PEN_THICKNESSES: Choice<PenThickness>[] = [
  { value: 'thin', label: 'Thin' },
  { value: 'medium', label: 'Medium' },
  { value: 'thick', label: 'Thick' },
  { value: 'extra-thick', label: 'Extra thick' },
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

const FREE: Choice<FreeDrawing>[] = [
  { value: 'off', label: 'Off' },
  { value: 'stars-4-5', label: 'Stars 4 and 5' },
  { value: 'always', label: 'Every tracing' },
];

const SIZES: Choice<LetterSize>[] = [
  { value: 'big', label: 'Big' },
  { value: 'medium', label: 'Medium' },
  { value: 'small', label: 'Small' },
];

const LINES: Choice<WritingLines>[] = [
  { value: 'dotted-thirds', label: 'Dotted thirds' },
  { value: 'plain', label: 'Plain lines' },
];

const FILLS: Choice<FillStrength>[] = [
  { value: 'light', label: 'Light' },
  { value: 'medium', label: 'Medium' },
  { value: 'dark', label: 'Dark' },
];

const SPEEDS: Choice<DemoSpeed>[] = [
  { value: 'slow', label: 'Slow' },
  { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Fast' },
];

const TONES: Choice<HandTone>[] = [
  { value: 'light', label: 'Light' },
  { value: 'medium', label: 'Medium' },
  { value: 'tan', label: 'Tan' },
  { value: 'brown', label: 'Brown' },
  { value: 'dark', label: 'Dark' },
];

const SPOKEN: Choice<Spoken>[] = [
  { value: 'name', label: 'Its name' },
  { value: 'sound', label: 'Its name, then its sound' },
];

const TIPS: Choice<StrokeTips>[] = [
  { value: 'say', label: 'Say and show' },
  { value: 'show', label: 'Show only' },
  { value: 'off', label: 'Off' },
];

const STICKERS: Choice<StickerSet>[] = STICKER_SETS;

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
  const toggle = (key: 'easyKeys' | 'drawOnModel' | 'showModel' | 'showBand' | 'thirdsColour' | 'sayNames' | 'effects' | 'offPathSound' | 'locked') => ({
    value: (settings[key] ? 'on' : 'off') as Switch,
    onChange: (v: Switch) => onChange({ ...settings, [key]: v === 'on' }),
  });
  return (
    <section className="settings" aria-label="Tracing settings">
      <Group name="mode" legend="Mode" choices={MODES} value={settings.mode} onChange={set('mode')} />
      <Group name="freeDrawing" legend="Free drawing" choices={FREE} value={settings.freeDrawing} onChange={set('freeDrawing')} />
      <Group name="size" legend="Letter size" choices={SIZES} value={settings.size} onChange={set('size')} />
      <Group name="writingLines" legend="Writing lines" choices={LINES} value={settings.writingLines} onChange={set('writingLines')} />
      {settings.writingLines === 'dotted-thirds' && <Group name="thirdsColour" legend="Colours on the thirds" choices={ON_OFF} {...toggle('thirdsColour')} />}
      {settings.writingLines === 'dotted-thirds' && settings.thirdsColour && (
        <Group name="fillStrength" legend="Colour fills" choices={FILLS} value={settings.fillStrength} onChange={set('fillStrength')} />
      )}
      <Group name="pathWidth" legend="Path width" choices={WIDTHS} value={settings.pathWidth} onChange={set('pathWidth')} />
      <Group name="showBand" legend="Blue band" choices={ON_OFF} {...toggle('showBand')} />
      <Group name="guideLine" legend="Guide line" choices={GUIDE_LINES} value={settings.guideLine} onChange={set('guideLine')} />
      <Group name="offPath" legend="Going off the path" choices={OFF_PATH} value={settings.offPath} onChange={set('offPath')} />
      <Group name="trail" legend="Trail" choices={TRAILS} value={settings.trail} onChange={set('trail')} />
      {settings.trail === 'stickers' && <Group name="stickers" legend="Stickers" choices={STICKERS} value={settings.stickers} onChange={set('stickers')} />}
      {(settings.trail === 'pictures' || settings.trail === 'stickers') && (
        <Group name="pictureSpacing" legend="Picture spacing" choices={SPACINGS} value={settings.pictureSpacing} onChange={set('pictureSpacing')} />
      )}
      {settings.trail === 'pen' && <Group name="penThickness" legend="Pen thickness" choices={PEN_THICKNESSES} value={settings.penThickness} onChange={set('penThickness')} />}
      <Group name="easyKeys" legend="Easier key points" choices={ON_OFF} {...toggle('easyKeys')} />
      <Group name="drawOnModel" legend="Draw only on the model" choices={ON_OFF} {...toggle('drawOnModel')} />
      <Group name="showModel" legend="Show the model" choices={ON_OFF} {...toggle('showModel')} />
      <Group name="demoSpeed" legend="Demo speed" choices={SPEEDS} value={settings.demoSpeed} onChange={set('demoSpeed')} />
      <Group name="handTone" legend="Demo hand" choices={TONES} value={settings.handTone} onChange={set('handTone')} />
      <Group name="sayNames" legend="Say letter names" choices={ON_OFF} {...toggle('sayNames')} />
      {settings.sayNames && <Group name="spoken" legend="Say" choices={SPOKEN} value={settings.spoken} onChange={set('spoken')} />}
      <Group name="strokeTips" legend="Stroke tips" choices={TIPS} value={settings.strokeTips} onChange={set('strokeTips')} />
      <Group name="effects" legend="Sound effects" choices={ON_OFF} {...toggle('effects')} />
      <Group name="offPathSound" legend="Sound when going off the path" choices={ON_OFF} {...toggle('offPathSound')} />
      <Group name="form" legend="Letter form" choices={FORMS} value={settings.form} onChange={set('form')} />
      <Group name="hand" legend="Formations" choices={HANDS} value={settings.hand} onChange={set('hand')} />
      {showLock && <Group name="locked" legend="Settings panel" choices={LOCK} {...toggle('locked')} />}
      {settings.mode === 'five-stars' && (
        <p className="hint">5 stars: five tracings in a row, each harder: wide path, medium, thin, start dots only, then the model hidden. Path width and Show the model apply in Normal mode; Blue band and Guide line apply in both.</p>
      )}
      {settings.freeDrawing !== 'off' && (
        <p className="hint">Free drawing: no path to stay on. Once the letter is drawn, it is checked stroke by stroke: where each stroke starts, which way it goes, its shape, the order and the lines. Stars 4 and 5 applies in 5 stars mode only. Road Trip keeps its road.</p>
      )}
    </section>
  );
}
