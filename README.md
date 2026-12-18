# Gambit Mirror
Set up any chess position (free placement + off-board tray), press SCAN, get best
catalogued gambits ranked top-to-bottom with lines to play out. Legal play mode,
searchable catalog, practice mode. Installable PWA, works offline.
Learning aid for family/bot games — not for rated live games.
Catalog: 632 named gambits/traps from public chess theory, own-words ideas, every
line validated legal by test.mjs. No scraped course text.
Openings tab: all 3,865 named opening lines from the Lichess chess-openings
dataset (lichess-org/chess-openings), CC0 public domain — credit to Lichess
contributors. Lazy-loaded (openings.js) only when the Openings tab or the
SCAN 'Include openings' toggle (off by default) is used; service worker
precaches it in the background so it works offline after first visit.
Install: open https://josephvand-del.github.io/-gambit-mirror/ in Chrome on Android,
tap the Install app button if shown, or browser menu → Add to Home Screen → Install.
Icons are SVG (Chrome installability accepts SVG sizes:any); PNG exports
(icon-192.png, icon-512.png, icon-512-maskable.png) exist locally but cannot be
pushed through the UTF-8-only GitHub connector — optional manual upload via
GitHub web if raster icons are ever wanted, then add them to the manifest.

v5: SVG Staunton pieces, fixed square board grid, pointer drag-and-drop (touch+mouse, tap fallback), tray always under board (captured in Play, spares in Setup), visible version badge.
