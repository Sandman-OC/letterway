import { useEffect, useMemo, useState } from 'react';
import { loadPin, savePin } from '../storage/profiles.ts';

const LENGTH = 4;

export function PinPad({ label, onDone, error }: { label: string; onDone: (pin: string) => void; error?: string }) {
  const [digits, setDigits] = useState('');
  const press = (d: string) => {
    const next = (digits + d).slice(0, LENGTH);
    setDigits(next);
    if (next.length === LENGTH) {
      onDone(next);
      setDigits('');
    }
  };
  return (
    <div className="pin">
      <h2 id="pin-label">{label}</h2>
      <div className="pin-dots" aria-label={`${digits.length} of ${LENGTH} digits entered`}>
        {Array.from({ length: LENGTH }, (_, i) => (
          <span key={i} className={i < digits.length ? 'pin-dot pin-dot-on' : 'pin-dot'} />
        ))}
      </div>
      {error && (
        <p className="pin-error" role="alert">
          {error}
        </p>
      )}
      <div className="pin-keys" role="group" aria-labelledby="pin-label">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" onClick={() => press(d)}>
            {d}
          </button>
        ))}
        <span />
        <button type="button" onClick={() => press('0')}>
          0
        </button>
        <button type="button" aria-label="Delete a digit" onClick={() => setDigits(digits.slice(0, -1))}>
          ⌫
        </button>
      </div>
    </div>
  );
}

type Step =
  | { name: 'loading' }
  | { name: 'enter'; error?: string }
  | { name: 'choose'; reason: 'first' | 'forgot' | 'change'; error?: string }
  | { name: 'confirm'; pin: string; reason: 'first' | 'forgot' | 'change' }
  | { name: 'forgot' };

/** A sum an adult answers at once and a young child cannot, as the way back in after a forgotten PIN. */
function grownUpSum() {
  const a = 6 + Math.floor(Math.random() * 4);
  const b = 6 + Math.floor(Math.random() * 4);
  return { text: `${a} × ${b}`, answer: a * b };
}

function ForgotPin({ onPass, onCancel }: { onPass: () => void; onCancel: () => void }) {
  const sum = useMemo(grownUpSum, []);
  const [answer, setAnswer] = useState('');
  const [wrong, setWrong] = useState(false);
  return (
    <form
      className="pin"
      onSubmit={(e) => {
        e.preventDefault();
        if (Number(answer) === sum.answer) onPass();
        else setWrong(true);
      }}
    >
      <h2>Choose a new PIN</h2>
      <label className="field">
        To choose a new PIN, answer: what is {sum.text}?
        <input inputMode="numeric" value={answer} onChange={(e) => setAnswer(e.target.value)} autoFocus />
      </label>
      {wrong && (
        <p className="pin-error" role="alert">
          That is not the answer.
        </p>
      )}
      <div className="row">
        <button type="submit" className="primary">
          Continue
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/**
 * Keeps children out of the OT area. The first visit chooses a PIN; later
 * visits enter it. `change` opens straight at choosing a new one.
 */
export function PinGate({ change = false, onOpen, onCancel }: { change?: boolean; onOpen: () => void; onCancel: () => void }) {
  const [step, setStep] = useState<Step>(change ? { name: 'choose', reason: 'change' } : { name: 'loading' });
  const [saved, setSaved] = useState<string | undefined>();

  useEffect(() => {
    if (change) return;
    void loadPin().then((pin) => {
      setSaved(pin);
      setStep(pin ? { name: 'enter' } : { name: 'choose', reason: 'first' });
    });
  }, [change]);

  let body;
  if (step.name === 'loading') body = null;
  else if (step.name === 'enter') {
    body = (
      <>
        <PinPad
          label="Enter the OT PIN"
          error={step.error}
          onDone={(pin) => (pin === saved ? onOpen() : setStep({ name: 'enter', error: 'That PIN is not right.' }))}
        />
        <button type="button" className="link" onClick={() => setStep({ name: 'forgot' })}>
          Forgot the PIN?
        </button>
      </>
    );
  } else if (step.name === 'forgot') {
    body = <ForgotPin onPass={() => setStep({ name: 'choose', reason: 'forgot' })} onCancel={() => setStep({ name: 'enter' })} />;
  } else if (step.name === 'choose') {
    const label = step.reason === 'first' ? 'Choose a 4-digit PIN for the OT area' : 'Choose a new 4-digit PIN';
    body = <PinPad key="choose" label={label} error={step.error} onDone={(pin) => setStep({ name: 'confirm', pin, reason: step.reason })} />;
  } else {
    body = (
      <PinPad
        key="confirm"
        label="Enter the same PIN again"
        onDone={(pin) => {
          if (pin !== step.pin) {
            return setStep({ name: 'choose', reason: step.reason, error: 'The two PINs were different. Choose one again.' });
          }
          void savePin(pin).then(onOpen);
        }}
      />
    );
  }

  return (
    <main className="ot-page pin-page">
      <header className="bar">
        <button type="button" onClick={onCancel}>
          {change ? 'Back' : 'Close'}
        </button>
        <span className="bar-title">OT area</span>
      </header>
      {body}
    </main>
  );
}
