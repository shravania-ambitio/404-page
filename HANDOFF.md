# Handoff: the lost page

| | |
|---|---|
| What it is | One page for every broken link, moved page or wrong address |
| Live preview | https://ambitio-404-page.vercel.app |
| Status | Draft, waiting for design approval. Not on ambitio.club yet |
| Built with | Plain HTML, CSS and JavaScript with WebGL2. No libraries, no build step |
| Last updated | 29 December 2026 |

## What the visitor gets

1. A plain message: "This link is broken. Let's get you home."
2. **Go to the home page**, which opens `https://ambitio.club/`.
3. **Talk to us**, which opens `https://ambitio.club/contact-us/`.

The logo also goes home. The scene moves on its own: the water flows, the two boat halves bob separately, the clouds drift, the grass sways and the lighthouse beam sweeps the sea. The beam follows the cursor, and touching the water leaves a ripple.

## Run it

```bash
npm start
```

Open http://localhost:4040, or any address that does not exist, such as http://localhost:4040/blog/old-post. Use `PORT=5000 npm start` for another port. Opening `404.html` by double-clicking will not work, because its files are loaded from the site root.

## Put it on ambitio.club

The main site is Next.js (App Router), so the page goes in as `not-found.js`.

| From this repo | To the main site |
|---|---|
| `nextjs/not-found.js` | `app/not-found.js` (replaces the current one) |
| `src/lighthouse.js`, `src/shader.js`, `src/webgl.js`, `src/lost-page.css` | `components/lost-page/` |
| the `lost-page/` folder | `public/lost-page/` |

Leave behind `404.html`, `fonts/`, `serve.mjs`, `vercel.json`, `art/` and `docs/`. The main site already loads Host Grotesk.

Then check:

- a wrong address answers with a real 404 status, not 200
- the page has no site header above it. It carries its own logo and is as tall as the screen
- leaving and coming back works. `mountLighthouse` returns a function that stops everything, and the component already calls it

This file was tested in a small, empty Next.js 16 app: it builds, runs, and starts and stops cleanly when moving between pages. It has not been tried inside the main site.

## Update the live preview

The preview is a Vercel project named `ambitio-404-page`. It does not update when you push to GitHub. From this folder, someone with access to that project runs `vercel deploy --prod`.

## Files

| File | What it does |
|---|---|
| `404.html` | The page itself |
| `src/lost-page.css` | Text, buttons and layout. Every class starts with `lost`, so nothing leaks into other pages |
| `src/lighthouse.js` | Where everything stands, how it moves, cursor and touch |
| `src/shader.js` | How the sky, water, beam and reflections are drawn |
| `src/webgl.js` | Small helper that loads pictures and starts WebGL2 |
| `lost-page/` | The pictures, logo and red phrase the page loads |
| `nextjs/not-found.js` | The same page for the main site |
| `art/` | Original pictures and the script that cuts them out |
| `serve.mjs`, `vercel.json` | Local server and preview hosting |

## Design values

Matched to the live ambitio.club home page and the [design system buttons](https://ambitio-design-system.vercel.app/design-system/buttons).

| Part | Value | From |
|---|---|---|
| Heading | Host Grotesk 400, 28px on phones to 43px on desktop, spacing -2%, `#212121` | Home page heading |
| Red phrase | Ws Paradose, gradient `#B10612` to `#8A0007` to `#B10612` | Home page heading |
| Second line | Host Grotesk 400, 16px to 20px, `#773E32` | Home page sizes. The colour is the brown of its main button text |
| Both buttons | 48px tall with a 3.5px bottom edge, 12px design system corner, 16px medium text, 32px sides (20px on phones) | Design system |
| Dark button | `#212121` to `#575757`, white text, `#212121` edge | Design system |
| White button | `#FFFFFF`, `#212121` text, `#C4C4C4` edge | Design system, edge changed |

Two deliberate differences:

- **White button edge.** The design system uses `#E7E7E7`, which is made for white pages. On the pink sky it disappears and the button looks shorter than the dark one. `#C4C4C4` is the next grey in the same system.
- **Second line colour.** The home page uses `#945B4D`. On this lighter sky it only reaches about 4.0 to 4.4 to 1 contrast, below the 4.5 to 1 accessibility minimum. `#773E32` reaches at least 6 to 1.

## The red phrase and its font

Ws Paradose is a paid font and this repo is public, so the font file is not here. "Let's get you home." is a drawn shape in `lost-page/get-you-home.svg`, with the words in its `alt` text for screen readers.

To change those words, replace the picture. Inside the main site, where the font is already set up, you can use real text instead with the site's own `GradientText` component. Remove `.lost__title img` from the CSS if you do.

Host Grotesk is open source. Its licence is in `fonts/OFL.txt`.

## Common changes

| To change | Go to |
|---|---|
| Words, links, button labels | `404.html` and `nextjs/not-found.js`. Keep both the same |
| Size or place of the boat | `half`, `boatX` and `waterY` in `layout()`, `src/lighthouse.js` |
| How much the boat rocks | `uSternMove` and `uBowMove` in `paint()`, `src/lighthouse.js` |
| How fast the beam sweeps | `time * 0.46` in `moveBeam()`, `src/lighthouse.js` |
| Sky and water colours | `src/shader.js`. Also update the plain background in `.lost`, `src/lost-page.css` |
| A picture | Put the new one in `art/source/`, then run `python3 art/cut_out.py` (needs numpy and Pillow). The crop numbers belong to the current pictures, so measure them again |

If the boat or headland picture changes, also update the measurements at the top of `src/lighthouse.js`. They tell the scene where the water meets each one.

## When things go wrong

- **No WebGL2, or a picture fails to load:** the words and buttons stay on a plain dawn background.
- **Visitor prefers less motion:** the scene is a still picture.
- **Slow device:** the scene draws fewer pixels to stay smooth.
- **Search engines:** the page is marked `noindex`.

## Checked

- the live preview, signed out: home, broken addresses (real 404 status), both buttons
- screen sizes 320, 375, 390, 820, 844 (phone held sideways), 1366, 1440 and 2560 wide, with no sideways scroll
- about 60 frames a second on a desktop computer
- the still version for people who prefer less motion, and the plain version without WebGL2
- keyboard focus on the logo and both buttons, and the heading as a screen reader gets it
- about 600 KB to load on a desktop, 400 KB on a phone

## Not checked yet

- a real phone or tablet. Phone sizes were checked in a desktop browser
- Safari and Firefox. The rounded corner shape on the buttons is newer than some browsers, and they show a normal 12px corner instead
- inside the main ambitio.club site
