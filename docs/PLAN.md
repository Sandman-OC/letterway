# Writing Wizard remake: the plan

A free handwriting tracing app for the children an occupational therapist (OT) works with.
It rebuilds what the app "Writing Wizard: Learn to write" does, with original art, sound and
name, and with the remix described below. It is designed for the iPad and runs on any device
with a modern browser.

The research behind this plan describes every screen, setting and mode of the original app.
This plan does not repeat it; it says what we build, with what, and in which order.

## What is already decided

These come from the person who asked for the remake:

- **Completely free.** No purchases, no locked letters, no subscriptions, no ads.
- **Correct strokes first.** Some users reported wrong stroke instructions in the original.
  Every letter is built from the official guide of the handwriting style the children learn,
  checked automatically, and then checked by the OT before use.
- **Victorian Modern Cursive first, both forms.** The children learn Victoria's school
  handwriting and write both its unjoined and its joined form, so both are in the main build.
  See [`victoria-letters.md`](victoria-letters.md) for the official stroke facts.
- **The OT sets up, the child follows.** The OT creates a profile for each child, sets the
  task, and chooses the pictures. The child sees only the task.
- **Pictures per letter, per child.** Each letter can have its own picture, and that picture
  is what repeats along the child's trail while they trace. Each child can have their own set,
  with a shared default set behind it.
- **Worksheets stay.** The OT can print tracing worksheets.
- **Original art only.** The app ships only art we make. The OT may add any picture she has
  (for example a child's favourite characters) on her own device; those pictures never ship
  with the app and never leave the device.
- **Fast tracing.** A school OT reviewer reported the original lagging up to 10 seconds.
  Tracing must draw within the next screen frame.
- **Children's data stays on the device.** No accounts, no server, no analytics.
- **iPad first, as compatible as possible.** Android tablets, Chromebooks and computers
  should work too.

## The remix, area by area

| Area | Original | Remake |
| --- | --- | --- |
| Art | Pinwheel mascot, stickers, demo hand, A to Z pictures | New original mascot, sticker sets and demo hand; the OT's own pictures per letter and per child |
| Games | Reward mini games after each letter | Four original reward games that use the child's own pictures; the OT turns them on or off and sets a time limit |
| Handwriting styles | 18 school styles, worldwide | Victoria first, built from the Department of Education's guide; other Australian styles later, each from its own state guide |
| Voice and sounds | Recorded voices, effects, music | The device's Australian English voice for letter names; the OT can record her own voice for letters, sounds and words; original sound effects |
| Parent tools | Parent area behind a sum, reports, word lists, worksheets | An OT area behind a PIN: child profiles, picture sets, tasks, reports, worksheets, word lists, backup and sharing a profile |
| Price | Free sample, then in-app purchases | Free, everything unlocked |

## Platform

Chosen: **an installable web app** (a progressive web app), with two properties:

1. **No server.** Everything the app saves lives in the iPad's own storage, so there is nothing
   to host but the app's files.
2. **A public address.** Clinic and family iPads need to reach it from anywhere, so the remake
   is published on a free static host with HTTPS. Publishing the app's files exposes no
   children's data, because none is stored there.

Why, in short:

- It costs nothing to publish. An App Store app needs the yearly Apple Developer Program
  membership (US$99, commonly A$149 in Australia).
- It builds on the Windows PC. A native iPad app needs a Mac with Xcode, or a rented one.
- One link works on iPad, Android, Chromebook and computers. Families install it with
  "Add to Home Screen" and it then works offline.
- No App Store review, so no risk from Apple's rule against copycat apps, and updates arrive
  the next time the app opens.
- Apple Pencil works through standard pointer events: pen versus finger, pressure and tilt.
  Safari added coalesced and predicted pointer events in iPadOS 18.2, which give the full
  Pencil sample rate and a little look-ahead.

What it gives up, and how we cover it:

- **Pencil latency** is a frame or so behind Apple's native PencilKit. Tracing a letter does not
  need PencilKit's drawing speed; the first piece measures it on a real iPad before anything
  else is built on it.
- **Storage can be cleared** by Safari in rare cases. The app asks for persistent storage
  (granted to Home Screen apps), and the OT can save a backup file and restore it, which is also
  how a profile moves to a family's iPad.
- **No App Store listing.** Families get a link or a QR code instead. If App Store listing is ever
  wanted, the same code can be wrapped as an App Store app later (Capacitor), at the cost of the
  membership and a Mac build.

The alternatives weighed: a native iPad app (Swift, PencilKit) has the best Pencil feel and
storage, but is iPad-only, needs a Mac and the yearly membership, and goes through App Review. A
cross-platform app (Flutter or React Native) reaches iPad and Android stores from one code base,
but still needs the Mac and membership for the iPad, and its web build is heavier.

## Stack

- **App:** TypeScript, React 19 and Vite. Installable and offline through a service worker and a
  web app manifest with iPad icons.
- **Tracing surface:** plain Canvas 2D driven directly by pointer events, outside React's render
  cycle. Coalesced and predicted events where the browser has them, the low-latency canvas hint
  where supported, `touch-action: none`, palm rejection by ignoring finger touches while a pen
  is down, and pictures pre-decoded to `ImageBitmap` so stamping them costs almost nothing.
- **Reward games:** Pixi.js, with the child's pictures as sprites.
  The tilt game asks for motion permission on the iPad.
- **Storage:** IndexedDB for profiles, picture sets, tasks and every attempt. Pictures are cropped
  and downscaled when the OT adds them. Persistent storage is requested on launch.
- **Backup and sharing:** one file holds a child's profile, pictures and history, or everything;
  the iPad share sheet saves or sends it.
- **Worksheets:** PDF built in the app (pdf-lib), A4, from the same stroke data the tracing uses.
- **Voice:** the Web Speech API's Australian English voice for letter names; the OT's own
  recordings (MediaRecorder) for letters, sounds and words; Web Audio for effects.
- **Tests:** Node's test runner for the stroke data and tracing rules; Playwright for journeys,
  including WebKit with an iPad screen and touch, as Safari's nearest stand-in on this PC.
- **Hosting:** Cloudflare Pages, free, over HTTPS at `https://letterway.pages.dev`, chosen in the
  release piece. The app is named Letterway.

## How tracing works

Each character is a list of strokes. Each stroke is a centre line drawn in a box with fixed
guide lines (baseline, body top, ascender top, descender bottom) and the style's slope.

1. The app speaks the letter's name and plays the demo: an animated hand draws each stroke in
   order from its start dot.
2. The child starts at the current stroke's green start dot. Starting elsewhere does nothing.
3. The trail follows the finger or Pencil, stamping the child's picture for that letter at an
   even spacing (or stickers, a pencil line, or a pen line drawn exactly where the hand went).
4. Progress is the distance travelled along the stroke. The nearest point is searched only a short
   way ahead of the current progress, so a stroke that goes back over itself (h, b, m, n, p, d)
   or a loop (a, g) cannot be short-cut.
   Within that window it takes the nearest point of the first stretch the hand is on, so
   near a turn back along the same line the way back is not taken for the way there.
5. Key points along each stroke must be passed in order. Leaving the path band does what the OT
   chose: stay in place, go back to the last key point, or go back to the start, with or
   without a sound.
6. Reaching the red end ring finishes the stroke; the next stroke's start dot appears.
7. A finished character gives stars, a sound and, if switched on, a reward game.

The OT's settings per child: size, path width (extra wide, wide, medium, thin, extra thin), blue
band, guide line thickness, coloured thirds, trail (pictures, stickers or pencil), off-path rule,
easier key points, draw only on the model, show the model, demo speed,
left-handed formations, and the five-step "5 stars" mode (wide path with model, medium, thin,
start dots only, model hidden; the last two keep the medium path). In 5 stars mode a task's tracing
counts only when all five stars are earned. The child's settings panel can be locked with the
OT's PIN.

Performance budget: handling one pointer event takes under 2 ms on the slowest iPad in use, the
trail is drawn in the next frame, and attempts are saved after a character finishes, never while
the child is drawing.

## Getting the strokes right

1. **One source per style.** Victoria's letters come from *The Teaching of Handwriting* (Revised
   Edition), Department of Education and Training, Victoria (first published 1985, revised 2002
   and 2018). Its charts mark each character's start, end, stroke order and direction.
2. **A typed facts table.** [`victoria-letters.md`](victoria-letters.md) lists, for every
   character, its start, rotation, stroke count and exit, read from those charts.
3. **Automatic checks.** Tests compare the drawn stroke data with the facts table: stroke count,
   start region, direction of rotation, end and exit. A wrong letter fails the build.
4. **The OT checks every character** on a check screen and printable check sheet that animate each
   letter beside its facts. Letters she has not ticked are marked in the OT area.

The reported "wrong b" was a style mismatch: in Victorian Modern Cursive, b is one stroke (down
the ascender, round the bottom and up to the body top like u, finishing with a short horizontal exit,
the bowl left open), which differs
from the US print b. Matching the children's own state style is what makes the strokes correct.

## The pieces, in build order

Each piece is its own task with its own review. Pieces whose needs are met run at the same time.

| # | Piece | Needs | What it delivers | Only the owner or OT |
| --- | --- | --- | --- | --- |
| 0 | Project setup | plan approved | A new project for the remake, local delivery | |
| 1 | Tracing engine and app shell | 0 | Installable offline shell, tracing engine with three Victorian letters, picture trail, latency measurement | Trace on her iPad with finger and Pencil from a preview link |
| 2 | Victorian letters | 1 | a to z with entries and exits, A to Z, 0 to 9, left-handed formations, facts-table tests, check screen and check sheet | The OT checks every character |
| 3 | Child tracing flow | 1 | Home, pickers, trace screen, demo hand, spoken names, stars, 5 stars mode, settings panel and lock, pre-writing shapes | |
| 4 | OT area: profiles and pictures | 1 | PIN, child profiles, per-letter picture sets with a shared default, tasks, backup, restore and sharing a profile | |
| 5 | Reports | 3, 4 | Every attempt saved, replay with a colour per stroke, progress grid, printable summary | |
| 6 | Worksheets | 2, 4 | A4 PDF worksheets with start dots, end dots and numbered arrows, optional pictures, print or share | |
| 7 | Reward games | 3, 4 | Four original games with the child's pictures, on or off per child, time limit | |
| 8 | Art, voice and sound | 3 | Original mascot, sticker sets, demo hand and icons; device voice and the OT's own recordings; sound effects | |
| 9 | Words | 2, 3, 4 | Word lists the OT types or imports, a recording per word, tracing words with spacing | |
| 10 | Release | 1 to 9, 11 | App name, public hosting, install guide for families, offline check, final iPad run with the OT | Pick the name; sign in to the host |
| 11 | Victorian joined writing | 2, 9 | Joins between letters, joined word tracing and worksheets | The OT checks the joins |
| 12 | More Australian styles | 2 | NSW, Queensland, South Australia, Tasmania, WA, each from its state guide | The OT checks each style |

Piece 12 waits until asked.

## Risks

- **Pencil feel on a real iPad** is the one thing this PC cannot measure. Piece 1 puts it in front of
  the OT before the rest is built on it.
- **Safari clearing storage**: covered by persistent storage, Home Screen install and backup files.
- **A copycat look**: the remake uses its own name, art, sounds and layout; only the ideas carry over.
- **Stroke data errors**: covered by the facts table, the tests and the OT's check; any
  disagreement between the OT and the guide is settled by the OT, and recorded in the table.

## Not in the first release

- Languages other than English.
- Styles other than Victoria (piece 12).
- Built-in US word lists (Dolch, Fry); the OT's own lists come first.
- App Store distribution.
