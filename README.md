# Letterway

A free handwriting tracing app for the children an occupational therapist (OT) works with,
written for the iPad and usable in any modern browser. It is an installable web app: no server,
no accounts, and everything it saves stays in the device's own storage.

**Try it: [letterway.pages.dev](https://letterway.pages.dev)** (best on an iPad, works in any
modern browser; add it to the Home Screen to use it offline).

<p>
  <img src="docs/screenshots/home.png" alt="Letterway's home screen: an owl mascot above four activities, Shapes, Lower case, Capitals and Numerals" width="49%">
  <img src="docs/screenshots/traced-a.png" alt="A traced letter a, its trail stamped with sea-creature stickers, and the Well done panel" width="49%">
</p>

## At a glance

- **What it does:** children trace letters, numerals, shapes and words in Victorian Modern
  Cursive, stroke by stroke, with their own pictures along the trail. Their occupational
  therapist sets tasks, prints PDF worksheets, records their own voice and replays every
  tracing in a report.
- **Stack:** TypeScript, React 19 and Vite; the tracing surface is plain Canvas 2D driven by
  pointer events outside React's render cycle; Pixi.js for the reward games; pdf-lib for
  worksheets; IndexedDB for storage; a service worker for offline use. Hosted as static files
  on Cloudflare Pages.
- **Engineering choices worth a look:**
  - Letters are stroke data checked by unit tests against a table of facts taken from the
    Department of Education's handwriting guide ([`docs/victoria-letters.md`](docs/victoria-letters.md)),
    including the joins between letters in joined writing.
  - Apple Pencil input uses coalesced and predicted pointer events, and the app has a built-in
    speed check that measures input handling time against a 2 ms budget.
  - Privacy by design: no server, no accounts, no analytics. Children's data never leaves the
    device except in backup files the therapist chooses to share.
  - 244 unit tests and 118 Playwright end-to-end journeys run in WebKit at an iPad's size
    (Chromium for microphone and sound journeys).
- **How it was planned:** [`docs/PLAN.md`](docs/PLAN.md) sets out the decisions, the platform
  trade-offs (web app versus native iPad app) and the build order.

<img src="docs/screenshots/report-replay.png" alt="A child's report: the progress grid, and a tracing of t replayed with a colour for each touch" width="60%">

## Background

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
  pass its key points in order, and finish at the red end ring. Going off the path does what is
  chosen: stay where they are, go back to the last key point, or go back to the start. The dot on
  i and j is placed with a tap.
- While the model shows, up to three green arrows lead along the next part of the stroke, each
  gone once the child passes it, and a red ring marks the stroke's end. Both are drawn above the
  trail, so pictures never cover them. Road Trip keeps its stop sign, and 5 stars mode hides them
  with the model at stars 4 and 5.
- Path width (extra wide, wide, medium, thin, extra thin) and trail: pictures or stickers, stamped
  under half a picture apart so the trail reads as one line (**Picture spacing**: Close together,
  Normal or Spread out); a pencil line; or a **Pen line**, drawn exactly where the finger or Apple
  Pencil went, so every small wobble shows. **Pen thickness** sets it thin, medium (the default),
  thick or extra thick. The pen line is thicker where the Pencil presses harder, and a part drawn
  off the path shows pale red until the next touch.
- **Blue band** turns off the light blue band around the dotted guide line; the band's edge still
  counts as leaving the path. **Guide line** draws the dotted line thin, medium, thick or extra
  thick.
- The chosen picture for each letter, repeated along the trail and kept on the device.
- **Check the letters**, under the home screen's grown-ups row: the OT's check screen. Each character plays its strokes in order beside
  its row of the facts document, and her tick stays on the device. **Print check sheet** prints
  the same characters on A4 with a box to tick.
- The **Pencil speed check**, under the home screen's grown-ups row: scribble or trace with a finger or Apple Pencil and read how long one
  input event takes to handle (budget 2 ms) and how long input takes to reach the screen.
- Offline use after the first visit, through a service worker, when served over https.

The child tracing flow (piece 3):

- A home screen with four activities: **Shapes**, **Lower case**, **Capitals** and **Numerals**.
  Each opens a picker of its characters, showing how often each has been traced or, in 5 stars
  mode, its stars.
- **Pre-writing shapes**: lines down and across, slants, a circle, a cross, a square, an x, a
  triangle, a zigzag, waves, bridges, cups, loops and a spiral, traced with the same rules as
  letters. Round shapes go anticlockwise like c, a, d and o.
- The trace screen says the letter's name (a device voice, Australian English where installed)
  and a hand shows the strokes in order before the child starts. **Show me** plays it again, a
  touch stops it, and the name button says it again. The hand is drawn for the side the child
  writes with.
- A star for each finished tracing, then **Next**, **Trace it again** or **Choose another**.
- **5 stars** mode: five tracings of the same character in a row, each harder than the last:
  wide path with the model, medium, thin, the start dot only, then nothing until a touch misses
  the start. A run left part way carries on at the next star.
- **Free drawing** (Off by default, **Stars 4 and 5** in 5 stars mode, or **Every tracing**): no
  path to stay on, so the trail follows the hand anywhere. Once the letter's strokes are drawn and
  the hand rests, the app compares the drawing with the letter's Victorian Modern Cursive strokes,
  sliding it sideways and allowing it bigger or smaller on the thirds: where each stroke starts,
  which way it goes, its shape and where it ends, then the order of the strokes and the tall parts
  and tails. A drawing that misses shows the model, the arrows on the stroke that went wrong and
  the green dot on stroke 1, with a short tip such as "Go the other way. Follow the arrows. Start
  again at the green dot." or "That looks like d. Start again at the green dot."; the next touch
  starts the whole letter again. Letter Show, Sound Detective and words judge free drawing the same way; Road Trip
  keeps its road. Reports say a tracing was free drawing and name its first problem. The
  recogniser's tests use pen samples from [UJI Pen Characters](https://archive.ics.uci.edu/dataset/150/uji+pen+characters)
  (Llorens et al., CC BY 4.0) and tracings recorded in the app.
- Writing lines: **Dotted thirds** (the default), a coloured ruling: a blue dashed top line over a
  light blue third, a green dashed body line over a light green third, a bold dark green
  baseline over a light brown third, and a brown dashed bottom line; or **Plain lines**. The check
  screen and the reports always draw dotted thirds; Road Trip draws the lines on its grass.
  **Colours on the thirds** Off draws the same dashed and bold lines in grey, with no fills. With
  colours on, **Colour fills** sets how strongly the trace screen fills the thirds: dark (the
  default), so the pale path band stands out, medium or light. Worksheets and the check and report
  figures keep the light fills.
- The trace screen zooms in on the thirds a letter or word uses: n fills the screen with its body
  third, b and g show two thirds, and f and j all three. The path band, dots and pictures keep
  their size on screen.
- The rest of the tracing settings: letter size, easier key points (a wider band around each key
  point), draw only on the model (the trail lies on the model, or follows the finger), show the
  model, demo speed and saying letter names. The gear on the home and trace screens opens them.
  The OT can lock them, per child or for tracing with no child chosen; the gear then asks for
  the OT's PIN.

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
- For a child, the sheet carries their name, their letter form, hand and writing lines, and the picture they see
  for each letter (their own, else the shared one, else a star). Pictures can be left off.
- Unjoined or joined, right- or left-handed, dotted thirds or plain lines, and large lines (24 mm
  deep, 3 letters a page) or small (18 mm, 5).
- The pages are previewed on screen. **Share or print the PDF** opens the iPad's share sheet
  (Print, Save to Files, Mail, AirDrop), and downloads the file elsewhere.

Reports (piece 5), opened from a child's **Report** in the OT area, or **Report for tracing with no
child chosen**:

- Every tracing is saved on the device once it ends, finished or left part way: each touch of the
  finger or Pencil with its timing, how long it took, the 5 stars step, the path width, and how often
  the hand left the path or missed the start dot.
- A progress grid of every shape, letter and numeral: finished tracings out of all tries, green once
  finished, amber when tried but not yet finished.
- Each character's tracings, newest first. **Replay** plays one back as it was drawn, each touch in
  its own colour with a key naming the stroke it traced; long pauses are shortened to a second.
- **Print summary** prints an A4 summary: totals, a table of every character traced, and the first and
  latest tracing of each side by side.
- Saved tracings go in backup files and a child's file, and are deleted with the child or with
  **Clear this history**.

Words (piece 9), opened from **Word lists** in the OT area:

- Word lists the OT makes by typing words or importing a text or CSV file (one word per line, or
  separated by spaces, commas or semicolons). Words with characters the style has no letter for,
  such as an apostrophe or hyphen, or longer than 12 letters, are left out with the reason.
- A recording per word in the OT's own voice, made in the app (Record, Stop, Play, Delete
  recording). When a child opens the word, the recording plays; without one, the device's voice
  says the word. Recording needs the app opened from an `https://` address (or this computer).
- On a child's page, **Word lists** chooses which lists the child traces; with no child chosen,
  every list shows. The home screen then has a **Words** activity.
- A word is traced letter by letter with the same rules and settings as a letter, each letter's
  own Victorian strokes set side by side with even spacing, and each letter's own picture along its
  trail. Stars and 5 stars mode count per word.
- Backups carry the word lists and recordings; a child's file carries the lists given to them.

Joined writing (piece 11), with **Joined** chosen under Letter form:

- Words are written in Victorian joined form, following the guide's joined charts and the rules in
  [`docs/victoria-letters.md`](docs/victoria-letters.md) under "Joins between letters". A diagonal
  exit rises into the next letter, a horizontal exit (b, o, r, v, w and the crossbars of f and t)
  runs along the body top, and the pen lifts after a tail (g, j, q, y, z), a capital or a numeral.
  The first letter of a word has no entry.
- Joined letters are traced without lifting: reaching the end of one letter carries straight on
  into the join. The dot on i is placed before its join, and the demo hand runs through each join.
- A report's replay splits a touch where it runs on through a join, so each colour names one stroke.
- **Check the letters** has a **Joins** set in the joined form: each of the 13 kinds of join, played
  on an example pair beside the facts document's words, with a tick that covers every pair joined
  that way. The printed check sheet includes them.

Art, voice and sound (piece 8):

- An owl mascot holding a pencil, on the home screen, cheering on the finish panel, and as the
  app icon. All art is drawn in code; no artwork ships that was not made for the app.
- A **Stickers** trail with four sticker sets: stars, hearts, flowers and sea creatures, stamped in
  turn along the trail with a slight tilt.
- The demo hand holds a pencil on the stroke, in a skin tone chosen under **Demo hand**.
- **Voice recordings** in the OT area: the OT records their own voice saying each character's name,
  and each letter's sound. A recording plays in place of the device's voice. **Say** in the tracing
  settings chooses a letter's name, or its name then its sound ("a", a short pause, "ah"), wherever
  a letter is said; a letter with no sound recorded says its name alone. Sound Detective says the sound alone.
  Recordings stay on the device and travel in backup files and children's files (a child's file
  adds only the recordings the other device lacks). Recording needs the app opened from an `https://` address (or this computer).
- Sound effects made with Web Audio: a pop as a stroke starts, a chime at each end dot, a rising
  tune for a finished character, and a soft falling sound when the finger leaves the path. **Sound
  effects** and **Sound when going off the path** switch them off. Sounds start after the first
  touch, as iPadOS asks.

Stroke tips:

- Every letter, numeral and pre-writing shape has a short tip in words, one phrase per stroke:
  where to start, which way to go, and a picture word on letters children mix up ("Down the
  bat, round the ball" for b, "Drum first, at one o'clock" for d). Left-handed formations and
  the joined form have their own words; word lists have none.
- As the demo plays, the name is said, then the start sentence while the hand waits on the
  green dot, then each stroke's words as the hand draws it. The hand waits for the words, and a
  touch stops both.
- A strip under the trace screen's top bar shows the phrases, the current one in bold. It
  follows the demo, then the stroke the child is on. In 5 stars mode it hides at stars 4 and 5.
- **Stroke tips** in the tracing settings: Say and show (the default), Show only, or Off.
- **Check the letters** shows each tip beside the guide's words, and Play says it with the strokes.
- The OT can change any tip to the words her children know: **Words** under each character's
  **Tip** on **Voice recordings**, a line for each stroke, with **Use the built-in words** to go
  back. Characters with a left-handed formation have a separate left-handed tip. Her words show in
  the strip and on Check the letters (as **Your tip**), and the device's voice says them; joined
  letters use her stroke words after their own entry start.
- She can also record herself reading a tip (up to 12 seconds). Her recording plays with the demo
  in place of the device's voice, and the hand waits at the end until it finishes. Joined letters
  and **Show only** do not play it. Her words and tip recordings travel in backup files and
  children's files; a child's file adds only the words and recordings the other device lacks.

Reward games (piece 7):

- After a finished tracing (in 5 stars mode, after the fifth star), a short game plays with the
  child's pictures: the traced letter's picture (or each letter's of a word) first, then pictures they see for other letters.
  Four original games take turns:
  - **Bubbles**: pictures rise in bubbles; a tap pops one.
  - **Tumble**: pictures drop into a pile; tilting the iPad tips them about, and a finger pushes
    and throws them on any device. On the iPad, **Tilt to play** asks for motion permission.
  - **Parade**: the pictures march in a line behind the traced letter's picture, led by a finger.
  - **Home again**: the pictures make the traced letter or word; a finger scatters them and they spring
    back.
- **Reward games** in the OT area, per child and for tracing with no child chosen: play a game or
  no games, and a game time of 15 seconds, 30 seconds (the default), 1 minute, 2 minutes or no
  limit. A bar shows the time left; **All done** ends a game early, and with no limit it is the
  only way out. The choice goes with the child in their file.

Writing games:

- A **Games** tile on the home screen, and on a child's task home, opens the writing games.
- **Letter Show**: the child picks a letter (lower case or capital, or the letters of their task)
  and traces it again and again. Each finished tracing makes the scene above act out a word
  starting with that letter, once, and a fresh tracing starts after a moment; the scenes queue
  and never hold up the tracing. Opening a letter says "a is for apple" (the OT's recording of
  the letter, if there is one, then the device's voice).
  - **a** and **A**: a child throws an apple and the horse eats it in one bite, its belly a little
    rounder each time. The round's last letter makes it rear and neigh, with hearts.
  - **x** and **X**: the doctor presses a button and the x-ray screen shows the dancer's skeleton;
    with the screen off they look quite ordinary behind the glass. The last letter plays a long
    dance with sparkles and "Wow!".
  - **b** to **m**, each with its own character, sounds and a bigger finale on the round's last
    letter:
    - **b** is for bat: the batter hits the pitch and a puppy in the outfield leaps and catches it.
      Finale: a home run, and the puppy flips.
    - **c** is for cake: a candle drops onto the cake and lights. Finale: two children blow
      the candles out.
    - **d** is for drum: a bear bangs the drum, boom boom. Finale: a drum roll and a cymbal crash.
    - **e** is for egg: the hen knocks and the egg cracks a little more. Finale: a chick hatches,
      wearing the shell as a hat.
    - **f** is for frog: the frog leaps and snaps up a fly. Finale: a belly flop into the pond.
    - **g** is for goal: the cat in goal dives the wrong way and the ball hits the net. Finale:
      the crowd cheers.
    - **h** is for helicopter: it lifts off with the pilot waving, and lands. Finale: a
      loop-the-loop.
    - **i** is for igloo: a seal in a bobble hat pops out of the door. Finale: three seals.
    - **j** is for jelly: a mouse taps the jelly with a spoon and it wobbles and giggles. Finale:
      the jelly bounces off its plate and back.
    - **k** is for kangaroo: a kangaroo in sunglasses hops over a log. Finale: a joey peeks out.
    - **l** is for lion: the lion roars, its mane puffs out and the bird on its head is blown
      off. Finale: it roars a rainbow.
    - **m** is for monkey: the monkey swings from vine to vine. Finale: it swings with a banana
      and eats it.
  - **n** to **z** (all but x), each with a character acting the word out, and a bigger finale:
    - **n** nest: a bird drops a twig on the nest, which grows; at the finale three chicks peep out.
    - **o** octopus: it waves all eight arms in turn, with bubbles; at the finale, a cloud of ink.
    - **p** penguin: it slides on its tummy into the water while the next one waddles up; at the
      finale a whole line of penguins slides in.
    - **q** queen: she waves and her crown hops off, spins and sparkles; at the finale, fireworks
      over the castle.
    - **r** rocket: it blasts off with a child at the window and lands back on its pad; at the
      finale it flies to the moon.
    - **s** snake: it pops out of its basket and sways, hissing; at the finale it ties itself in a bow.
    - **t** train: it toots off and comes back with one more carriage, each carrying the child's
      picture for the letter; at the finale every carriage goes by.
    - **u** umbrella: rain falls and the child opens their umbrella; at the finale, a rainbow and a
      jump in the puddle.
    - **v** volcano: the sleepy volcano rumbles and puffs smoke; at the finale it erupts in confetti.
    - **w** whale: it spouts and lifts the seagull on its head; at the finale, a rainbow in the spray.
    - **y** yo-yo: the child spins it down and back while the cat watches; at the finale, around
      the world.
    - **z** zebra: it kicks up its heels and a meerkat holds up a 10; at the finale its stripes wiggle.
- **Sound Detective**: the app says a letter's sound (the OT's recording of the sound, else the
  letter's name) and shows three cards: the letter and two that look like it, such as b, d and p,
  or m, n and h. The child taps a card and traces that letter. The right letter plays one action
  of its Letter Show scene and the next sound comes; after a wrong letter the sound plays again
  and the right card shows its green start dot. **Hear it**, the speaker and magnifying glass in
  the middle of the screen, plays the sound again. The sounds come from the child's task letters
  when they have a task, else from a to z.
- Each tracing uses the child's own tracing settings (in 5 stars mode each repeat is the next
  star step), is saved for the OT's report and ticks the child's task like any tracing. Scenes are
  drawn in code, and their sounds are made with Web Audio and follow **Sound effects**.
- A Letter Show round ends with Well done (**Play again**, **Next letter**, **Choose another**, **See my garden**), and
  a Sound Detective round (letters found) with **Play again** and **Back to games**; neither plays a
  reward game. Under **Reward games** in the OT area, per child: **Writing games** on or off, and
  **Letters a round**: 3, 5 (the default), 10 or no end. Both go with the child in their file.
- **Letter Garden**, from the Games list or **See my garden**: one plant for each letter, numeral
  or shape the child has traced, grown from the counts already saved: a sprout at 1 tracing, a
  flower at 3 and a big flower at 10, its petals a colour for each letter (shared by its capital).
  The plant of the newest tracing grows in, and tapping a plant says its letter. With no child
  chosen it shows the progress of tracing with no child chosen.
- **Road Trip**: the child picks a shape, letter, numeral or word (from the same activities as
  the home screen, or the letters of their task) and drives it. The path is a road with a dashed
  white centre line, the start is a green Go flag and each end a red stop sign, with a house at
  the last one. A small car drives along the road under the child's finger, facing the way it
  goes. Leaving the road stops the car with a bump, under the child's own off-path rule and its
  sound switch; each finished stroke honks; the finished character parks the car at the house
  with confetti, then Well done. It is the usual tracing surface in a new look, so every tracing
  rule and setting applies, and each drive is saved for the OT's report and ticks the child's
  task like any tracing. No reward game follows a drive.

Release (piece 10):

- The app's name, **Letterway**, on the Home Screen icon, the page title, worksheets and backup
  file names. The name lives in `src/app.ts`, `index.html` and `public/manifest.webmanifest`.
- An **Install guide** under the home screen's grown-ups row, for families: putting the app on the
  Home Screen, bringing in the child's file the OT sent, and keeping it safe. It names the address
  it was opened from, and has **Copy the link** and **Print**.
- Hosted free on Cloudflare Pages over `https://`, so it installs to the Home Screen and works
  offline. `public/_headers` sets the host's caching.

## Commands

Node 24 or later.

```sh
npm install
npm run dev          # live-reloading app on this computer
npm test             # stroke facts and tracing rules
npm run typecheck
npm run test:e2e     # builds, then runs the journeys in WebKit at an iPad's size
                     # (set E2E_PORT if port 4173 is already in use); recording,
                     # voice and sound journeys run in Chromium, as Playwright's
                     # WebKit on Windows has no audio and cannot record sound
npm run icons        # redraws the app icons from the mascot in src/art/mascot.ts
scripts/publish-github.sh  # copies main to github.com/Sandman-OC/letterway (--dry-run to check only)
```

## Putting a new version online

The app is static files on Cloudflare Pages, in the Pages project `letterway`.

1. Run `npm run build`. The app is in `dist`.
2. Upload it, either way:
   - in the Cloudflare dashboard: Workers & Pages, the `letterway` project, **Create deployment**,
     then upload the `dist` folder (or a zip of what is inside it); or
   - with Cloudflare's command-line tool, signed in: `npx wrangler pages deploy dist --project-name letterway`.
3. Open the address once. The service worker stores the new files, and each installed copy takes
   them the next time it opens with the internet on.

## Trying a build on an iPad before it goes online

1. On the computer, run `npm run serve:lan`. It builds the app and serves it to the local network
   on port 4173.
2. On an iPad on the same Wi-Fi, open `http://<the computer's local address>:4173` in Safari.
   Windows may ask once whether to let Node.js accept connections on private networks.
3. Trace a few letters with a finger and with the Pencil, then open **Pencil speed check**, draw for a
   few seconds and use **Copy results** to paste the numbers into a message.

A plain `http://` address is enough for tracing and the speed check. Installing to the Home
Screen, working offline, recording and keeping saved pictures safe from clearing need the
`https://` address the app is hosted at.
