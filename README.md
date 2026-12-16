# Letter tracing (working title)

A free handwriting tracing app for the children an occupational therapist (OT) works with,
written for the iPad and usable in any modern browser. It is an installable web app: no server,
no accounts, and everything it saves stays in the device's own storage.

The plan, the remix and the build order are in [`docs/PLAN.md`](docs/PLAN.md). The Victorian
Modern Cursive stroke facts every letter must match are in
[`docs/victoria-letters.md`](docs/victoria-letters.md).

## What is here so far

The tracing engine and app shell (piece 1 of the plan) and the Victorian letters (piece 2):

- Every Victorian character: **a to z**, **A to Z** and **0 to 9**, drawn from the Department of
  Education's charts and checked by tests against [`docs/victoria-letters.md`](docs/victoria-letters.md).
- **Joined** lower-case forms (each letter with the diagonal entry that joins it to the letter
  before) and the **left-handed** formations the guide allows, chosen under Letter form
  and Formations in the tracing settings.
- The tracing rules: start only at the green start dot, follow the stroke without short-cuts,
  pass its key points in order, and finish at the red end dot. Going off the path does what is
  chosen: stay where they are, go back to the last key point, or go back to the start. The dot on
  i and j is placed with a tap.
- Path width (wide, medium, thin) and trail (pictures or a pencil line).
- The chosen picture for each letter, repeated along the trail and kept on the device.
- **Check the letters**: the OT's check screen. Each character plays its strokes in order beside
  its row of the facts document, and her tick stays on the device. **Print check sheet** prints
  the same characters on A4 with a box to tick.
- The **Pencil speed check**: scribble or trace with a finger or Apple Pencil and read how long one
  input event takes to handle (budget 2 ms) and how long input takes to reach the screen.
- Offline use after the first visit, through a service worker, when served over https.

The OT area (piece 4), opened from **OT area** on the home screen:

- A 4-digit PIN, chosen on the first visit. A forgotten PIN is replaced after answering a
  times-table question. The PIN keeps children out; it is not a lock against adults.
- Child profiles: add, rename and delete children, and choose who is tracing on this device.
  With no child chosen, tracing shows every letter with the shared pictures.
- Pictures: a shared default set, and each child's own set in front of it. A letter shows the
  child's own picture, else the shared one, else a star.
- A task per child: the letters to trace and how many times each. The child's home screen shows
  only those letters, ticks each tracing off and says when the task is done. Tracing settings are
  kept per child.
- Backup and sharing: one file with everything, or one child's file (their task, settings and the
  pictures they see) to move them to a family's iPad. Files go to the iPad's share sheet where the
  browser can share files, and to Downloads elsewhere. Restoring a whole backup replaces everything;
  a child's file adds that child, or replaces the same child. The PIN is never written to a file.

Worksheets (piece 6), opened from **Worksheets** in the OT area or **Worksheet for** a child:

- A4 PDF worksheets drawn from the same stroke data the children trace. Each chosen character has
  a model with green start dots, red end dots, arrows and stroke numbers, a row of dashed copies to
  trace, and a row of start dots to write from.
- For a child, the sheet carries their name, their letter form and hand, and the picture they see
  for each letter (their own, else the shared one, else a star). Pictures can be left off.
- Unjoined or joined, right- or left-handed, and large lines (3 letters a page) or small (5).
- The pages are previewed on screen. **Share or print the PDF** opens the iPad's share sheet
  (Print, Save to Files, Mail, AirDrop), and downloads the file elsewhere.

## Commands

Node 24 or later.

```sh
npm install
npm run dev          # live-reloading app on this computer
npm test             # stroke facts and tracing rules
npm run typecheck
npm run test:e2e     # builds, then runs the journeys in WebKit at an iPad's size
                     # (set E2E_PORT if port 4173 is already in use)
npm run icons        # redraws the app icons from scripts/icon.svg
```

## Trying it on an iPad

1. On the computer, run `npm run serve:lan`. It builds the app and serves it to the local network
   on port 4173.
2. On an iPad on the same Wi-Fi, open `http://<the computer's local address>:4173` in Safari.
   Windows may ask once whether to let Node.js accept connections on private networks.
3. Trace a few letters with a finger and with the Pencil, then open **Pencil speed check**, draw for a
   few seconds and use **Copy results** to paste the numbers into a message.

A plain `http://` address is enough for tracing and the speed check. Installing to the Home
Screen, working offline and keeping saved pictures safe from clearing need an `https://` address,
which the release piece sets up on a public static host.
