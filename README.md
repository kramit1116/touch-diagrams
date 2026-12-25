# छूकर देखो · touch-diagrams

Turns a school diagram into something a blind student can read with their fingers. For the student whose braille science
book says "see the figure" and has no figure, and for the one teacher who tries to help, sighted or blind.

Pick "triangle with its height", type शीर्ष, आधार, ऊँचाई, and print. Next day a finger runs along the base, goes round a small
square, and finds the right angle.

**Open it: https://touch-diagrams.vercel.app** (nothing to install).

The page lets a sighted teacher try that first. On the first visit the sheet is dark: find the right angle, in the book's drawing and then
in ours.

<img src="docs/pictures/phone-finger.jpg" width="300" alt="A phone screen: a dark sheet where only the base and the right-angle mark glow under the finger, and the words: here is the right angle">

![The page: the sheet seen under a lamp, the three names with their braille, and what was changed for the fingers](docs/pictures/page.jpg)

*Nothing has been printed or touched yet, and no blind person or teacher has used it. All sizes come from published guidance
and need a braille reader to confirm them: see [what only a person can judge](docs/for-people.md).*

## What it does

- Twelve diagrams: triangle, right triangle with squares, circle, parallel lines, two graphs, bar chart, circuit, plant cell, eye, water cycle, an island map.
- Names in Hindi (Bharati Braille) or English (uncontracted). A name that does not fit becomes its first letters on the sheet and the whole word in a key.
- **Feel it first:** the page goes dark and shows only what is under one fingertip. On a phone that spot is held a thumb's width above the
  finger, so the finger does not hide it. Once both drawings of the triangle have been felt, they are shown side by side.
- A diagram is chosen by its little drawing, and each way of making it shows a small picture of what will come out.
- Three ways to make it: a normal printer with a cone of glue and thread; swell paper; a 3D printer (STL, 3MF). Also a braille text file (BRF).
- Every part is also listed in words, and can be changed by typing. Arrow keys walk the sheet and say what is under the finger.
- Works with no internet after the first visit. Nothing is sent anywhere; a sheet can be saved as a small file and given to another teacher.

## Run it

Node 22 or later.

    npm ci
    npm run dev        # the page, for working on it
    npm run build      # the finished page in dist/
    npm test && npm run lint

`node tools/check.mjs` (after a build; needs Playwright and poppler) drives the page in a browser; `python3 tools/slice.py` then puts the
3D files through PrusaSlicer.

## How it works

A sheet is a list of things that mean something ("base", "height, dashed", "right-angle mark"), not a drawing. The tool decides the millimetres,
places the braille with 3 mm of room, and builds a closed solid. The tests then cut that solid just above the plate and measure the gaps in it.
The core is in `src/core/`, with no page in it. Why it is this way, and the rules with their sources: [docs/design.md](docs/design.md). [CREDITS.md](CREDITS.md). Licence: MIT.

## Measured

| What | Result | From |
|---|---|---|
| Our braille against liblouis, 303 Hindi and English words, numbers and signs | all the same | `tests/braille.test.ts` |
| Twelve diagrams in both languages, measured on the finished mesh | closed; at least 3 mm between lines, braille and words | `tests/diagrams.test.ts` |
| 300 awkward triangles with short and long names | every name on the sheet or in the key, 3 mm clear | `tests/triangle.test.ts` |
| The page: accessibility rules, keys alone, offline, the printed 10 cm line, the sound | [results/page.json](results/page.json) | `tools/check.mjs` |
| Typing a name on a phone page with the processor slowed six times | under 0.1 s a letter; the sheet follows when the typing pauses | [results/speed.json](results/speed.json) |
| Print time, sliced but not printed | [results/slice.json](results/slice.json) | `tools/slice.py` |

## Limits

- Diagrams are changed by typing, not by dragging. Photos cannot be traced yet.
- Textured areas are not used.
- Other Indian languages and contracted braille are not there.
- The fingertip view is an estimate, not what a blind person feels.
- The map is invented. A map of India must come from the Survey of India and is not included.
