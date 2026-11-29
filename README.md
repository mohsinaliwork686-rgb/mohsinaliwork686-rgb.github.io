# The Portfolio Console

Personal site for Mohsin Ali, software engineer. A photographed mechanical-switch case with
real, clickable keycaps placed over its switch wells and a terminal screen that types.

**Live:** https://mohsinaliwork686-rgb.github.io

---

## Run it

No build step and no framework — open it with any static file server:

```bash
python3 -m http.server 4173
# then visit http://localhost:4173
```

## Check it

The design brief's verification list runs as browser tests at 1440, 768 and 390px wide:

```bash
npm install
npx playwright test
```

They check that the page never scrolls sideways, every key stays at its photo coordinates
at every width, every screen title fits inside the screen, all sections open from mouse
and keyboard, Escape closes and hands focus back, switching keys mid-typing never mixes two
titles, and reduced-motion settings stop all movement.

## How the keys line up

Every overlay is positioned in the photo's own 1536 × 1024 pixel coordinates, carried on
each key in the markup:

```html
<button class="key" style="--cx:379; --cy:590; --w:156; --h:130; ...">
```

and converted to percentages in CSS with the placement formula from the design brief:

```css
left: calc((var(--cx) - var(--w) / 2) / 1536 * 100%);
```

Because the photo and every key share one coordinate system and scale together, nothing
can drift apart at any screen size. Sizes inside the device use container units (`cqw`),
so the screen text, the keys and their motion all scale with the photo.

The lower row's centres were re-measured against the photo; the brief's original values
sat a few pixels high and showed each switch's contact below its cap. Both sets are
recorded in a comment in `index.html`.

## Structure

```
index.html                    the page, the device, and the four sections
styles.css                    layout, keycaps, motion
script.js                     screen typing, the idle wave, the section dialogs
assets/device-reference.*     the case photograph (PNG original, WebP for speed)
assets/refusal-demo.js        "Where should an AI refuse?": grounded's refusal line, draggable
assets/refusal-questions.json the 47 labelled questions and scores it draws, from grounded's eval
assets/og.jpg                 the link preview card, built from tools/og-image/
assets/work/                  card images, and each flagship project's clip and still
tests/                        the verification suite
```

The link preview is `tools/og-image/card.html` rendered to 1200 × 630. After changing the card
(the fix count, say), rebuild it with `node tools/og-image/build.mjs`; a test keeps it under 300 KB,
which WhatsApp needs.

The refusal demo's data is copied from grounded's `eval/results/refusal.json` and
`eval/questions.jsonl`. Tests check that it still gives the measured result: 2 of 28 refused,
0 of 19 let through, at 0.55.

## Keeping it current

After each weekly project ships:

1. **Projects** (`dialog#work` in `index.html`): add a card for the new project, with two or
   three highlights that are facts and results, not adjectives.
   Give it one real visual: a screenshot, a chart that shows a finding, or a few lines of real
   terminal output (`.shot` with an image in `assets/work/`, or `.console`). Nothing decorative.
2. **In progress** (`dialog#progress`): move the "Up next" project into "Shipped", and name
   the next one.
3. **Selected work** (`section.selected`, on the page itself): four projects and two
   contributions. Each project card leads with its result, numbers first (`p.result`), and plays a
   short clip of it running (`NAME-clip.webp`, 1000 × 625, with `NAME-still.jpg` shown instead
   when motion is reduced). The recorders are in `~/Documents/portfolio-clips/`. Swap a card in
   when the new project, or a new merged contribution, is stronger than one already there.
   Update the counts under the name too (`.proof`); a test checks they match the work section.
4. **CV**: if the CV changed, run `~/Documents/cv/build-public.sh` and copy `cv-public.pdf`
   over `assets/Mohsin-Ali-CV.pdf`. That copy has no phone number; the CV source stays private.
5. Run `npx playwright test`.
6. Push to `main`. The workflow runs the same checks, and only deploys if they pass.

The keys stay as they are: each one already has its own destination, and a test fails if
two of them ever share one.
