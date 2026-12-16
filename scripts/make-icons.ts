// Renders the app icon - the mascot on the app's paper colour - into the PNG
// icons the manifest and iPadOS ask for.
// Run with: npm run icons (needs Playwright's WebKit installed).
import { webkit } from '@playwright/test';
import { join } from 'node:path';
import { mascotSvg } from '../src/art/mascot.ts';

const here = import.meta.dirname;
const svg = mascotSvg('wave', 'width="100%" height="100%"');
const out = join(here, '..', 'public');

// Every icon leaves a margin so iPadOS's rounded corners miss the ears and
// pencil. The maskable icon keeps its artwork inside the middle 80%, the safe zone
// Android may crop to any shape; iPadOS rounds the corners itself.
const icons = [
  { file: 'apple-touch-icon.png', size: 180, inset: 0.08 },
  { file: 'icon-192.png', size: 192, inset: 0.08 },
  { file: 'icon-512.png', size: 512, inset: 0.08 },
  { file: 'icon-maskable-512.png', size: 512, inset: 0.16 },
];

const browser = await webkit.launch();
for (const icon of icons) {
  const page = await browser.newPage({ viewport: { width: icon.size, height: icon.size } });
  const pad = icon.size * icon.inset;
  await page.setContent(
    `<body style="margin:0;background:#fffdf7"><div style="padding:${pad}px;width:${icon.size}px;height:${icon.size}px;box-sizing:border-box">${svg}</div></body>`,
  );
  await page.screenshot({ path: join(out, icon.file) });
  await page.close();
}
await browser.close();
