# Ledger

Measured 2026-12-04 by `node tools/ledger.js` (headless Chromium, software drawing, processor slowed 4x, 390 x 844 at 3x).

## Download

| file | size | gzip | brotli |
|---|---|---|---|
| index.html | 31 KB | 9 KB | 8 KB |
| game.js | 898 KB | 250 KB | 205 KB |
| **to start** | 929 KB | 260 KB | 213 KB |
| art/ (20 pictures: one drawing fetched per card opened, one sheet of small ones for the codex; largest 135 KB) | 724 KB | already compressed | |
| **everything** | 1652 KB | 983 KB | 937 KB |

## Start

| level | page open to title ready | of which building the world | drawing buffer |
|---|---|---|---|
| 高 | 7.0 s | 3.3 s | 780 x 1688 |
| 均衡 | 6.5 s | 3.0 s | 585 x 1266 |
| 流畅 | 5.9 s | 2.7 s | 429 x 928 |

## Drawn per frame (all passes, shadows included)

| level | title | dive | touchdown | play | in the nucleus | 60 m up |
|---|---|---|---|---|---|---|
| 高 | 1998k tris, 593 calls | 1852k tris, 471 calls | 1816k tris, 360 calls | 1852k tris, 365 calls | 1311k tris, 238 calls | 1568k tris, 380 calls |
| 均衡 | 837k tris, 328 calls | 779k tris, 260 calls | 794k tris, 196 calls | 693k tris, 194 calls | 328k tris, 65 calls | 676k tris, 220 calls |
| 流畅 | 619k tris, 325 calls | 572k tris, 258 calls | 609k tris, 193 calls | 505k tris, 190 calls | 214k tris, 62 calls | 223k tris, 109 calls |

## Game logic

One frame of logic (no drawing) with the processor slowed 4x: 2.40 ms / 1.53 ms / 2.28 ms (budget at 60 fps: 16.7 ms).

Frames per second are not in this table: they need a real GPU. On a phone, open the game and read the level it settles at in 帮助 → 画质.
