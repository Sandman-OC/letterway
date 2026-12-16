import { useState } from 'react';
import { APP_NAME } from '../app.ts';
import { copyText } from './copyText.ts';

/**
 * How a family puts the app on their iPad and brings in their child's file,
 * for the OT to print or send. The address is the one this page was opened
 * from, so the guide is right wherever the app is hosted.
 */
export function InstallGuide({ onBack }: { onBack: () => void }) {
  const address = window.location.host;
  const [copied, setCopied] = useState<boolean | null>(null);
  return (
    <main className="ot-page install-guide">
      <header className="bar no-print">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <span className="bar-title">Install guide</span>
        <button
          type="button"
          onClick={() => void copyText(`${window.location.origin}/`).then(setCopied)}
        >
          Copy the link
        </button>
        <button type="button" onClick={() => window.print()}>
          Print
        </button>
      </header>
      <div className="ot-body">
        <h1>Putting {APP_NAME} on your iPad</h1>
        {copied !== null && (
          <p className="ot-status no-print" role="status">
            {copied ? 'Link copied. Paste it into a message or email.' : 'The link could not be copied; select the address below instead.'}
          </p>
        )}
        <p>
          {APP_NAME} is a free handwriting app. It needs no account, and everything it saves stays on your iPad: your
          child's pictures, letters and tracings are never sent anywhere.
        </p>
        <p className="guide-address" data-testid="guide-address">
          {address}
        </p>
        <section className="ot-panel">
          <h2>Install it</h2>
          <ol className="guide-steps">
            <li>
              On the iPad, open <strong>Safari</strong> and go to <strong>{address}</strong>.
            </li>
            <li>
              Tap the <strong>Share</strong> button (a square with an arrow pointing up), then <strong>Add to Home Screen</strong>. If
              you see <strong>Open as Web App</strong>, leave it on. Tap <strong>Add</strong>.
            </li>
            <li>
              Close Safari and open {APP_NAME} from its new icon on the Home Screen. Always open it from the icon: Safari keeps a
              separate copy, and anything saved there can be cleared by the iPad.
            </li>
            <li>
              Wait until the bottom of the first screen says <strong>Works offline</strong>. From then on it works without the
              internet.
            </li>
          </ol>
        </section>
        <section className="ot-panel">
          <h2>Add your child's letters</h2>
          <p className="hint">Your child's OT may send you a file with their letters, pictures and settings.</p>
          <ol className="guide-steps">
            <li>
              Save the file to the iPad: in Mail or Messages, touch and hold the file, then choose <strong>Save to Files</strong>.
              AirDrop saves it to Files by itself.
            </li>
            <li>
              In {APP_NAME}, tap <strong>OT area</strong> and choose a 4-digit PIN of your own. It keeps the settings away from
              little fingers.
            </li>
            <li>
              Tap <strong>Backup and sharing</strong>, then <strong>Open a file</strong>. Choose the file and tap{' '}
              <strong>Add</strong> with your child's name.
            </li>
            <li>
              Tap <strong>Back</strong>, tap your child's name, then <strong>Start tracing as</strong> your child.
            </li>
          </ol>
          <p className="hint">
            Opening a newer file from the OT replaces everything saved for your child on this iPad, their tracings included. To
            show the OT how your child is going first, open your child in the OT area, tap <strong>Save this child's file</strong>{' '}
            and send it to them.
          </p>
        </section>
        <section className="ot-panel">
          <h2>Good to know</h2>
          <ul className="guide-steps">
            <li>Open {APP_NAME} with the internet on now and then. It updates itself the next time it opens.</li>
            <li>
              Deleting the icon deletes your child's pictures and tracings on this iPad. To keep them, use{' '}
              <strong>Save everything to a file</strong> under <strong>Backup and sharing</strong> first.
            </li>
            <li>
              It also works on other tablets and computers in Chrome, Edge, Firefox or Safari. On Android, use Chrome's menu and
              choose <strong>Add to Home screen</strong>.
            </li>
          </ul>
        </section>
      </div>
    </main>
  );
}
