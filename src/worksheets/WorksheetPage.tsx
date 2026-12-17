import { useEffect, useMemo, useRef, useState } from 'react';
import { VICTORIAN_LETTERS, type CharacterKind, type Hand, type LetterForm } from '../letters/victorian.ts';
import type { Profile } from '../ot/model.ts';
import { sendFile } from '../ot/share.ts';
import { DEFAULT_SETTINGS } from '../settings.ts';
import { resolvePicture, roundPicturePng } from '../storage/pictures.ts';
import type { WritingLines } from '../ui/writingLines.ts';
import { layoutWorksheet, type LineSize } from './layout.ts';
import { SheetPreview } from './SheetPreview.tsx';

const GROUPS: { kind: CharacterKind; title: string }[] = [
  { kind: 'lower', title: 'Lower case' },
  { kind: 'capital', title: 'Capitals' },
  { kind: 'numeral', title: 'Numerals' },
];

function Choice<T extends string>(props: {
  name: string;
  legend: string;
  choices: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="choice-group">
      <legend>{props.legend}</legend>
      {props.choices.map((c) => (
        <label key={c.value} className={c.value === props.value ? 'chip chip-on' : 'chip'}>
          <input type="radio" name={props.name} checked={c.value === props.value} onChange={() => props.onChange(c.value)} />
          {c.label}
        </label>
      ))}
    </fieldset>
  );
}

/** Keeps the file name to letters, digits and dashes, which every device's Files app accepts. */
function fileName(name: string, chars: string[]): string {
  const who = name.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  const which = chars.join('').replace(/[^A-Za-z0-9]/g, '').slice(0, 20);
  return `worksheet-${who || 'letters'}-${which}.pdf`;
}

/** The picture each letter shows for this child, as PNG bytes and as an address for the preview. */
function useSheetPictures(child: string | null, chars: string[], on: boolean) {
  const [pictures, setPictures] = useState<{ png: Map<string, Uint8Array>; urls: Map<string, string> }>({ png: new Map(), urls: new Map() });
  const key = `${child ?? ''}|${chars.join('')}|${on}`;
  useEffect(() => {
    let live = true;
    const urls: string[] = [];
    void (async () => {
      const png = new Map<string, Uint8Array>();
      const byUrl = new Map<string, string>();
      if (on) {
        for (const char of chars) {
          const { blob } = await resolvePicture(child, char).catch(() => ({ blob: undefined }));
          if (!blob) continue;
          const bytes = await roundPicturePng(blob).catch(() => undefined);
          if (!bytes) continue;
          png.set(char, bytes);
          const url = URL.createObjectURL(new Blob([bytes.slice().buffer], { type: 'image/png' }));
          urls.push(url);
          byUrl.set(char, url);
        }
      }
      if (live) setPictures({ png, urls: byUrl });
    })();
    return () => {
      live = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [key]);
  return pictures;
}

interface Props {
  profiles: Profile[];
  initialChild: string | null;
  onBack: () => void;
}

/**
 * Printable A4 worksheets (PLAN.md, piece "Worksheets"): the chosen letters
 * with the guide's start dots, end dots and numbered arrows, drawn from the
 * stroke data the children trace, with each child's own pictures if wanted.
 */
export function WorksheetPage({ profiles, initialChild, onBack }: Props) {
  const first = profiles.find((p) => p.id === initialChild) ?? null;
  const [childId, setChildId] = useState<string | null>(first?.id ?? null);
  const [chars, setChars] = useState<string[]>(first?.task?.letters ?? ['a']);
  const [form, setForm] = useState<LetterForm>(first?.settings.form ?? DEFAULT_SETTINGS.form);
  const [hand, setHand] = useState<Hand>(first?.settings.hand ?? DEFAULT_SETTINGS.hand);
  const [size, setSize] = useState<LineSize>('large');
  const [lines, setLines] = useState<WritingLines>(first?.settings.writingLines ?? DEFAULT_SETTINGS.writingLines);
  const [withPictures, setWithPictures] = useState(true);
  const [name, setName] = useState(first?.name ?? '');
  const [status, setStatus] = useState<{ text: string; retry?: File } | null>(null);
  const child = profiles.find((p) => p.id === childId) ?? null;

  // Letters stay in the app's order (a to z, A to Z, 0 to 9), whatever order they were picked in.
  const ordered = useMemo(() => VICTORIAN_LETTERS.map((l) => l.char).filter((c) => chars.includes(c)), [chars]);
  const sheet = useMemo(
    () => layoutWorksheet({ chars: ordered, variant: { form, hand }, size, lines, pictures: withPictures, name }),
    [ordered, form, hand, size, lines, withPictures, name],
  );
  const pictures = useSheetPictures(childId, sheet.chars, withPictures);

  // The PDF is made as soon as the choices settle, so tapping Share can open the
  // share sheet at once: Safari allows that only straight after the tap.
  const [pdf, setPdf] = useState<{ file: File; url: string } | null>(null);
  const made = useRef<string | null>(null);
  useEffect(() => {
    setPdf(null);
    if (sheet.pages.length === 0) return;
    let live = true;
    const timer = setTimeout(() => {
      void import('./pdf.ts').then(async ({ worksheetPdf }) => {
        const title = `Handwriting practice${name.trim() ? ` for ${name.trim()}` : ''}: ${sheet.chars.join(' ')}`;
        const bytes = await worksheetPdf(sheet, pictures.png, title);
        if (!live) return;
        const file = new File([bytes.slice().buffer], fileName(name, sheet.chars), { type: 'application/pdf' });
        const url = URL.createObjectURL(file);
        if (made.current) URL.revokeObjectURL(made.current);
        made.current = url;
        setPdf({ file, url });
      });
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [sheet, pictures]);
  useEffect(() => () => void (made.current && URL.revokeObjectURL(made.current)), []);

  const send = async (file: File) => {
    const result = await sendFile(file);
    if (result === 'needs-tap') setStatus({ text: `${file.name} is ready.`, retry: file });
    else if (result === 'cancelled') setStatus(null);
    else setStatus({ text: result === 'shared' ? `Shared ${file.name}.` : `Saved ${file.name} to Downloads.` });
  };

  const toggle = (c: string) => setChars(chars.includes(c) ? chars.filter((l) => l !== c) : [...chars, c]);
  const choose = (id: string | null) => {
    const next = profiles.find((p) => p.id === id) ?? null;
    setChildId(next?.id ?? null);
    setName(next?.name ?? '');
    setForm(next?.settings.form ?? DEFAULT_SETTINGS.form);
    setHand(next?.settings.hand ?? DEFAULT_SETTINGS.hand);
    setLines(next?.settings.writingLines ?? DEFAULT_SETTINGS.writingLines);
  };
  const pages = sheet.pages.length;

  return (
    <main className="ot-page">
      <header className="bar">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <span className="bar-title">Worksheets</span>
      </header>
      <div className="ot-body worksheet-body">
        <section className="ot-panel">
          <fieldset className="choice-group">
            <legend>Worksheet for</legend>
            <label className={childId === null ? 'chip chip-on' : 'chip'}>
              <input type="radio" name="sheet-child" checked={childId === null} onChange={() => choose(null)} />
              No child: shared pictures
            </label>
            {profiles.map((p) => (
              <label key={p.id} className={childId === p.id ? 'chip chip-on' : 'chip'}>
                <input type="radio" name="sheet-child" checked={childId === p.id} onChange={() => choose(p.id)} />
                {p.name}
              </label>
            ))}
          </fieldset>
          <label className="field">
            Name on the sheet
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Leave empty for a line to write it on" />
          </label>
        </section>
        <section className="ot-panel">
          <h2>Letters</h2>
          {GROUPS.map((g) => (
            <fieldset key={g.kind} className="choice-group">
              <legend>{g.title}</legend>
              {VICTORIAN_LETTERS.filter((l) => l.kind === g.kind).map((l) => (
                <label key={l.char} className={chars.includes(l.char) ? 'chip chip-on' : 'chip'}>
                  <input type="checkbox" checked={chars.includes(l.char)} onChange={() => toggle(l.char)} aria-label={`Letter ${l.name}`} />
                  {l.char}
                </label>
              ))}
            </fieldset>
          ))}
          <div className="row">
            {child?.task && (
              <button type="button" onClick={() => setChars(child.task!.letters)}>
                Use {child.name}'s task letters
              </button>
            )}
            <button type="button" disabled={chars.length === 0} onClick={() => setChars([])}>
              Clear letters
            </button>
          </div>
        </section>
        <section className="ot-panel">
          <h2>Look</h2>
          <div className="settings">
            <Choice
              name="sheet-form"
              legend="Letter form"
              value={form}
              onChange={setForm}
              choices={[
                { value: 'unjoined', label: 'Unjoined' },
                { value: 'joined', label: 'Joined' },
              ]}
            />
            <Choice
              name="sheet-hand"
              legend="Formations"
              value={hand}
              onChange={setHand}
              choices={[
                { value: 'right', label: 'Right-handed' },
                { value: 'left', label: 'Left-handed' },
              ]}
            />
            <Choice
              name="sheet-size"
              legend="Line size"
              value={size}
              onChange={setSize}
              choices={[
                { value: 'large', label: 'Large: 3 letters a page' },
                { value: 'small', label: 'Small: 5 letters a page' },
              ]}
            />
            <Choice
              name="sheet-lines"
              legend="Lines"
              value={lines}
              onChange={setLines}
              choices={[
                { value: 'dotted-thirds', label: 'Dotted thirds' },
                { value: 'plain', label: 'Plain lines' },
              ]}
            />
            <Choice
              name="sheet-pictures"
              legend="Pictures"
              value={withPictures ? 'on' : 'off'}
              onChange={(v) => setWithPictures(v === 'on')}
              choices={[
                { value: 'on', label: 'Show pictures' },
                { value: 'off', label: 'No pictures' },
              ]}
            />
          </div>
        </section>
        <section className="ot-panel">
          <div className="row">
            <button type="button" className="primary" disabled={!pdf} onClick={() => pdf && void send(pdf.file)}>
              Share or print the PDF
            </button>
            {pdf ? (
              <a className="bar-button" href={pdf.url} target="_blank" rel="noopener">
                Open the PDF
              </a>
            ) : null}
            <span className="hint" data-testid="sheet-summary">
              {pages === 0
                ? 'Choose at least one letter.'
                : `${pages} ${pages === 1 ? 'page' : 'pages'}, A4. ${pdf ? 'Ready.' : 'Making the PDF…'}`}
            </span>
          </div>
          {status && (
            <p className="ot-status" role="status">
              {status.text}{' '}
              {status.retry && (
                <button type="button" className="primary" onClick={() => void send(status.retry!)}>
                  Share or save the file
                </button>
              )}
            </p>
          )}
          <p className="hint">On the iPad, Share opens the share sheet: choose Print, Save to Files, Mail or AirDrop.</p>
          <div className="sheet-pages">
            {sheet.pages.map((p, i) => (
              <SheetPreview key={i} page={p} pictures={pictures.urls} label={`Worksheet page ${i + 1} of ${pages}`} />
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
