# Letter tracing (working title)

A free handwriting tracing app for the children an occupational therapist (OT) works with,
written for the iPad and usable in any modern browser. It is an installable web app: no server,
no accounts, and everything it saves stays in the device's own storage.

The plan, the remix and the build order are in [`docs/PLAN.md`](docs/PLAN.md). The Victorian
Modern Cursive stroke facts every letter must match are in
[`docs/victoria-letters.md`](docs/victoria-letters.md).

## What is here so far

The tracing engine and app shell (piece 1 of the plan):

- Three Victorian letters, **a**, **b** and **t**, drawn from the Department of Education's charts.
- The tracing rules: start only at the green start dot, follow the stroke without short-cuts,
  pass its key points in order, and finish at the red end dot. Going off the path does what is
  chosen: stay where they are, go back to the last key point, or go back to the start.
- Path width (wide, medium, thin) and trail (pictures or a pencil line).
- A picture per letter, chosen from the device, repeated along the trail and kept on the device.
- The **Pencil speed check**: scribble or trace with a finger or Apple Pencil and read how long one
  input event takes to handle (budget 2 ms) and how long input takes to reach the screen.
- Offline use after the first visit, through a service worker, when served over https.

## Commands

Node 24 or later.

```sh
npm install
npm run dev          # live-reloading app on this computer
npm test             # stroke facts and tracing rules
npm run typecheck
npm run test:e2e     # builds, then runs the journeys in WebKit at an iPad's size
npm run icons        # redraws the app icons from scripts/icon.svg
```

## Trying it on an iPad

1. On the computer, run `npm run serve:lan`. It builds the app and serves it to the local network
   on port 4173.
2. On an iPad on the same Wi-Fi, open `http://<the computer's local address>:4173` in Safari.
   Windows may ask once whether to let Node.js accept connections on private networks.
3. Trace a, b and t with a finger and with the Pencil, then open **Pencil speed check**, draw for a
   few seconds and use **Copy results** to paste the numbers into a message.

A plain `http://` address is enough for tracing and the speed check. Installing to the Home
Screen, working offline and keeping saved pictures safe from clearing need an `https://` address,
which the release piece sets up on a public static host.
