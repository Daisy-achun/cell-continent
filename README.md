# 细胞大陆 The Cell Continent

A 3D exploration demo for the phone browser. An astronaut finds a floating land in deep space, lands, and discovers it is a
giant plant cell: walk, jump in low gravity, fly with a jetpack, and learn the structures of the cell.

Everything on screen and everything you hear is made by code when the page opens: no model, texture or sound files.

## Run

```bash
npm install
```

```bash
npm run build
```

Then upload the whole `dist/` folder to any static host (GitHub Pages, Netlify, Vercel, a CDN bucket) and open `index.html`.
The hosted game is `dist/index.html`, `dist/game.js`, `dist/fonts/` (local subsets, no CDN), and the pictures in `dist/art/` (about 2.5 MB in all).

To send someone a file they can double-click, use `dist/cell-continent.html` (about 3 MB). It is the same game with the script, fonts, and card drawings baked in, so no web server and no network are needed.

### Skill delivery ZIP（创意生成助手）

Root of the ZIP must contain exactly three files — nothing else:

| file | role |
|---|---|
| `index.html` | single offline HTML (all JS / fonts / art inlined) |
| `preview.png` | real 16:9 screenshot of the phone small-window layout (`宽×9 = 高×16`) |
| `metadata.jsonl` | one UTF-8 JSON line: `{"name","description"}` |

```bash
npm run pack
# writes dist/细胞大陆.zip
```

Or by hand after `npm run build`:

```bash
mkdir -p dist/skill-pack
cp dist/cell-continent.html dist/skill-pack/index.html
cp preview.png metadata.jsonl dist/skill-pack/
cd dist/skill-pack && zip -r -X ../细胞大陆.zip index.html preview.png metadata.jsonl
```

To try the multi-file `dist/` locally:

```bash
cd dist && python3 -m http.server 8080
```

A phone held upright is asked to turn sideways first. Choosing 仍然竖屏玩 keeps portrait for that visit; turning upright again shows the hint unless that was chosen. There is no rotation lock. 16:9 embedded windows are already landscape-aspect, so the rotate hint does not cover them.

## Where things are

| file | what |
|---|---|
| `src/sdf.js` | shapes as distance fields pressed together and meshed once at start; ropes swept along curves |
| `src/clay.js` | the one clay material: grain laid on from three sides by position |
| `src/world.js` | the cell: wall, membrane, nucleus, ER, Golgi, vacuole, chloroplasts, mitochondria, cytoskeleton |
| `src/hero.js` | the astronaut |
| `src/space.js` | nebula, stars, planets, the wisps and streaks of the landing |
| `src/main.js` | lights, lens, landing, movement, camera, interface |
| `src/tune.js` | every number of feel and look, in one place |
| `src/quality.js` | three levels and the frame-rate governor |
| `src/data.js` | the 19 things to learn: their texts, questions, and where the lens stands for each one's photograph |
| `src/diagrams.js` | the small explaining drawings on the cards, drawn in code (SVG) |
| `art/` | the painted drawing of each card ("图解"), as WebP, fetched one at a time when a card opens; `thumbs.webp` is the sheet of small pictures of the codex page |
| `src/art.js` | which drawing goes on which card and where its labels sit; written by `tools/art.py`, not by hand |
| `tools/art.py` | makes `art/` and `src/art.js` from the paintings in `art-src/` (not in the zip: 13 MB); crops and label positions are set here |
| `docs/CARD_ART.md` | the prompts the paintings were made from, and what was found wrong in each |
| `docs/LOOK.md` | what the game must look like, in numbers |
| `docs/LEDGER.md` | what it costs: download size, start time, triangles per frame |

## Address-bar switches

| switch | what |
|---|---|
| `?quality=0` / `1` / `2` | force a level (高 / 均衡 / 流畅) and switch the governor off |
| `?t.grav=4.5&t.jump=8` | try any number from `src/tune.js` |
| `?intro=0.2` | play the landing five times faster |
| `?dpr=3` | draw at exactly this pixel ratio |
| `?step=1` | nothing moves until a script calls `__nv.step(dt, n)` (used by the tools) |

## Checks

```bash
npm run shots
```

Plays the landing frame by frame and saves stills with the interface hidden, at 1170 x 2532 and 2532 x 1170, into `shots/`.
`node tools/shots.js 2` does the same for the walk into the nucleus, `node tools/shots.js 3` for the bounces on the ER and the flight over the land.

```bash
npm run ledger
```

Measures download size, start time and triangles per frame at each level and writes `docs/LEDGER.md`.

Both need Playwright with Chromium (`npm i -D playwright && npx playwright install chromium`). They draw in software, so they
check the picture and the budgets but not frames per second: that needs a real phone.
