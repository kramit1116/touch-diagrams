# Prototype

Rough on purpose, to try the ideas in `docs/design.md`. Remove it when the real thing has overtaken it.

- `npm ci && npm run make`: the triangle as a closed STL, measured again from the finished file, and sliced for a print time (needs `apt-get install prusa-slicer`).
- `node awkward.mjs`: 300 odd triangles with short and long words; does the layout keep its gaps? (about 25 s)
- `npm run look`, then http://localhost:8123: the sheet under a lamp, and under one fingertip. `node shots.cjs` takes pictures of it (needs the preinstalled Playwright).
- `TABLES=<folder> npm run braille`: compares our braille with liblouis. Needs `apt-get install python3-louis`, and `hi-in-g1.utb` and `devanagari.cti` from
  `https://raw.githubusercontent.com/liblouis/liblouis/master/tables/` in that folder. **The tables in Ubuntu are from 2014 and wrong for us**: they have the old फ and leave out the number sign before Devanagari digits.
