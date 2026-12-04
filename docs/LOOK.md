# LOOK: how 细胞大陆 is meant to look, in numbers

The picture to match is a hand-pressed clay miniature of a plant cell, photographed close up: matte, a little uneven,
saturated but clean, floating in a nebula. The reference sculpts are in `refs-gpt/`.

Rule for changing the look: change this document first, then the number in `src/tune.js` (or the file named below), then
run `node tools/shots.js 1` (the landing) or `node tools/shots.js 2` (the nucleus) and look at the stills. Every number here can be tried on a phone from the address bar
(`?t.sunI=3&t.sat=1.2`).

## 1. Everything is made by code

No model, texture or sound file is loaded. Shapes are distance fields pressed together with a smooth minimum and meshed once
when the game starts (`src/sdf.js`), or ropes swept along a curve. The three canvases that exist (clay grain, haze, glow) are
drawn by code at start.

One exception, asked for: each card carries a painted drawing in the manner of a textbook plate (`art/`, see `docs/CARD_ART.md`).
The paintings came from an image model and carry no lettering; the game lays the labels over them. Nothing in the 3D world is
loaded from a file.

## 2. Clay

| what | number | where |
|---|---|---|
| roughness | 0.8 (ground 0.9, glazed vacuole 0.55) | `clay()` in `src/clay.js` |
| fine grain: dents per metre | 0.2 (ground 0.085) | `grain` |
| depth of a dent | 0.22 m of height picture (wall 0.5, ground 0.5) | `bumpScale` |
| broad thumb dents | the same picture again at 0.19x, weight 3 (wall 4.5, ground 5) | `uBroad` |
| lumps in the silhouette | 0.012 to 0.1 m | `lumps()` in each shape |
| crease darkening, baked | down to 50% red, 38% green, 44% blue of the colour | `AO_LO` in `src/sdf.js` |

- The grain is laid on from three sides by position. Nothing has texture coordinates, so nothing can stretch.
- Close up, the slope of the grain is never measured over less than 1.5 pixels of the height picture (`CLAY_TEXEL`), or
  the surface shows facets.
- Colours are per vertex and baked together with the creases. One material draws almost everything.
- Seams and cut faces are part of the look: the cut through the nucleus has a cream rope along it.

## 3. Colour

Deep and saturated, never pastel; one colour family per organelle (`PAL` in `src/world.js`).

| thing | colour |
|---|---|
| ground (cytoplasm) | orange `#e87d48`, mottled to `#cf5f3a` and `#f6a068` |
| cell wall | dark greens `#184a1d` / `#286d27` / `#4a9a38`; its outer skin (middle lamella) olive `#86ad42`; fibres `#4a9c3a`; the membrane inside it pale yellow-green `#c4d763` |
| nucleus | purple outside `#7638b4`; inside lilac `#b68ce8` at the gateway, deep violet `#5c38ac` under the dome; pink pores, magenta nucleolus |
| rough and smooth ER | blue with red ribosomes; mint tubes |
| mitochondria | orange-red, cream cristae |
| chloroplasts | greens, coin stacks |
| vacuole | pale blue glaze, marbled |
| astronaut | warm white suit `#f5f1e9`, black glass visor with a rainbow glint, purple trim `#8a4fdc`, orange `#f68b1f` and teal `#2cc5cb` studs |

## 4. Light

| what | number |
|---|---|
| key light (the local star) | intensity 2.5, 54 degrees up, from the front right (`sunElev` 0.94, `sunAz` -0.73) |
| sky fill | 0.42 |
| environment | 0.34 |
| back fill | 0.55 |
| exposure | 1.0, neutral tone mapping |

The key light must leave a readable shadow side on every organelle. If a still looks pastel, the fills are too high.

## 5. Lens

| what | number |
|---|---|
| field of view while playing | 52 degrees (a tall phone never sees less than 34 degrees across) |
| distance behind the astronaut | 8.5 m (7.5 m on a wide screen), pitch 0.26 rad |
| aim | 0.5 m above the astronaut on a wide screen, 2.3 m on a tall one, so the land and sky fill the top half |
| saturation, contrast, vignette | 1.12, 0.10, 0.26 |
| macro softness top and bottom | 0.0045 of the screen while playing (highest level only) |
| crease shadow (GTAO) | radius 2.4 m, strength 0.9 (highest level only) |

## 6. Space

A nebula painted once into a cube (purple, blue, a little orange, dark lanes), 2,700 stars, 14 glints, three clay planets. The
sky must stay darker than the land: the land is the brightest and most saturated thing in every frame.

## 7. Dust

Dust is clay too: little clouds made of six balls pressed together, which pop up, roll outward and shrink away; crumbs that
bounce; a thin haze of sprites underneath. No transparent smoke as the main effect: it does not hold up in a still.

## 8. The three moments

1. **Landing** (10.6 s: dive 5.6, retro burn 2.8, touchdown and settle 2.2). The astronaut passes the lens, the land grows from
   a speck, the lens comes down level behind them over the wall, then gets to the ground first and looks up: the astronaut
   comes down on two flames in front of the nucleus, lands, the dust ring runs out, a wave.
2. **Into the nucleus.** The dome has a slice cut out of it toward the landing site: a pointed gateway 13 m wide and 14 m high,
   with the two membranes of the envelope showing on the cut. Walking in:
   - *Dim.* The dimness is painted into the clay: the inner wall and the floor go down to 42% and 50% of their colour 7 m under
     the dome, the beads to 70%. The lights themselves only drop a little (sky wash x0.85, fills x0.6, surroundings x0.75), so the
     astronaut stays white, not grey.
   - *Light through the pores.* 31 pores: one at the top and three rings (36 were laid out; the gateway takes five). Each has a glowing disc on the inside (top ring full,
     middle ring half and pinker, bottom ring a fifth). The 8 pores that face the star throw a beam: a see-through cone
     (brightness 0.11, warm white), dust motes drifting down it, and a hole in the dome's shadow so the beam really lights the
     floor, the beads, the nucleolus and the astronaut.
   - *Beads at the feet.* Five strings of chromatin, 0.42 m beads 1.2 m apart on a cream thread, two white turns of DNA round
     each; two strings run in from the gateway on either side of the path.
   - *The nucleolus ahead.* A 10 m ball on the axis of the gateway, 6.8 m behind the middle, lit a little from inside (0.26).
   - *The lens.* Under the dome it comes in to 68% of its distance, drops to about waist height and looks up (pitch 0.36 rad lower, so about -0.10,
     aim +0.25 m on a wide screen, -0.5 m on a tall one), and opens 9 degrees wider; the macro softness goes down to 15%.
3. **Low-gravity flight over the ER.**
   - *The folds.* The rough ER stands in terraces round the nucleus: the outer fold about 4 m high, the middle 6, the inner 9,
     each 1.8 m thick with a scalloped rim, red ribosomes on both faces (after the clay reference).
   - *Soft.* Land on a rim and it throws the astronaut up (fall speed x0.92 + 3 m/s, at least 7.8, at most 13); fly into the
     side of a fold and it throws them back and up (4.6 m/s). A ripple runs out through the fold from where it was hit, a few
     clay puffs come off, and every bounce in a row plays the next note of a five-note scale. In the air nothing slows a
     drifting astronaut.
   - *The jetpack.* Jump held for 0.28 s in the air lights it: 15 m/s² of push up to 10.5 m/s, two flames, and a trail of clay
     clouds left hanging where the astronaut went up (they get fatter with height, so the trail reads from far off). Let go and it
     is a slow fall again. The ceiling is 70 m.
   - *The lens.* From 9 m to 46 m up it falls back to 1.95 times its distance, tips down 0.1 rad and opens 6 degrees wider; the
     macro softness goes up by half (a tilt-shift miniature from above); the shadow picture widens to take in the whole land.
   - *What is seen.* From over the west end, looking east: the dome and the folds below, the vacuole, the far wall 150 m
     off, drifting rocks, the nebula and a ringed planet behind.

The astronaut walks: boots on the ground, legs swinging from the hip, arms against them, a little rock of the body, a puff at
each step when sprinting. Something low in the way (a bead of chromatin) is stepped over by itself.

The astronaut is a moulded toy, after the owner's reference sheet (front, side, back): a round white helmet wider than it is
tall, a wide visor of glossy black glass that bulges out of a rolled white lip, with a rainbow glint painted on its upper
right and a soft window light on its left; purple ear cups with an orange stud; a twisted antenna with an orange ball; purple
collar and shoulder straps; a purple chest panel with a teal and an orange button; purple cuffs, mittens with a thumb, and
boots; on the back a rounded white pack with a purple badge, an orange knob on top and a stud on either side. No face is
drawn: the glass is the face. Its clay is smoother than the land's (bump 0.07 against 0.22), and the glass has its own
glossy material, so the sky moves in it.

A card (the page that opens at a light) is read like a field guide written by its subject. From the top: a photograph, the name
with a nickname pinned beside it, the thing introducing itself in its own voice, one comparison, one number, what to find on
the spot, what would happen without it, a drawing that explains (where there is one), the textbook points, something to tell
a friend, a question.
- The photograph is of the clay itself: the game takes it with its own lens the first time the card opens, from a spot set
  for each entry (`pic` in `src/data.js`), 16:10, the astronaut and the lights taken out. No picture file is downloaded.
- Numbered pins on the photograph are the lines of "find it": touch a pin or its line, and both answer. Things that move
  (cargo, messengers) get no pin.
- The drawing ("图解") is the textbook view of the same thing: a painted picture with its labels laid over it as text, each
  with a leader that ends in a dot on the part it names. Labels are 11 px, white, ringed in the entry's colour; a label that
  names an area has no ring and no leader. "藏起标注，考考自己" turns every label into a question mark; touching one shows it.
  A painting is used only where it is right: what was painted wrong is cut off, and a painting that cannot be mended is left
  out (plasmodesma, for now). All 19 drawings together are under 600 KB and none is fetched before its card opens.
- The codex ("图鉴") is an album: under the labelled overview of the whole cell, one tile per entry, a 4:3 cut-out of its
  drawing with its number, name and English name. An entry not yet found shows the same cut-out as a grey blur with a question
  mark, and the hint of where to look. The cut-outs are one sheet (`art/thumbs.webp`, 134 KB), fetched when the album opens.
- The step drawings are SVG made in `src/diagrams.js`, in the colours of the clay they explain. One exists so far: how
  two metres of DNA is packed (helix, spools, coil, chromosome).

The wall is a wall: straight faces, a flat top, 9.4 m high all the way round. It is cut in steps so that its layers show, from
outside in: middle lamella (7.9 m), wall (9.4 m), cell membrane (3.3 m, with a foot on the ground). Cellulose strands cross
the inner face in two directions.

## 9. Levels

Three levels (`src/quality.js`), the same colours at each; a level only removes work.

| | 高 | 均衡 | 流畅 |
|---|---|---|---|
| drawing ratio, at most | 2 | 1.5 | 1.1 |
| mesh coarseness | 1 | 1.18 | 1.38 |
| shadow picture | 2048, every frame | 1536, every 2nd frame | 1024, every 3rd frame |
| crease shadow, macro softness | yes | no | no |
| grade | yes | yes | no |
| grain | two sizes, 18 reads | one size, 3 reads | one size, 3 reads |

A phone that cannot hold 45 frames a second for 4 s is first drawn smaller (x0.85, down to 0.75), then moved a level down, and
the level is remembered. Measured costs are in `docs/LEDGER.md`.

## 10. What a still must pass

- Interface hidden, it would do as a phone wallpaper, tall or wide.
- No part of the astronaut inside another object; no flicker between frames; no stretched or faceted texture; no stair-steps
  on edges at the phone's own resolution.
- No large flat area of one colour: the ground always has crumbs, pits and a shadow in it; the sky always has a cloud in it.
