# Design: touch-diagrams

Hindi name **छूकर देखो** ("look by touching", which is also what people say).

## Who it is for

**The student**, about thirteen, blind, whose braille science book says "see the figure" and has no figure. People who make such books in India describe exactly this:
students drop science and maths because the diagrams are missing and [everything depends on the effort of the teacher](https://www.soundnlight.in/this-foundation-along-with-iit-delhi-produces-tactile-diagrams-textbooks-for-visually-impaired-students/).

**The one teacher who tries.** Tomorrow is the lesson on triangles. They have a phone or an old school computer, perhaps a printer, perhaps a friend with a 3D printer, certainly some glue. They may be sighted and have never read
a dot of braille. **Or they are blind themselves**, use a screen reader, and know better than any of us what a good diagram is.

## The moment

The teacher picks "triangle with its height", types शीर्ष, आधार, ऊँचाई, and presses one button. Next day a finger runs along the base, meets a corner that sticks up, goes round a small square, and stops. "यहाँ समकोण है।"

There is a second, smaller moment that makes the first one happen. **The sighted teacher becomes one fingertip.** The page goes dark. They have to find the right angle in the drawing from the book by moving one finger's width of light about. They cannot. Then they try it in ours.

![The whole of both drawings, as a finger could tell them apart. Left: as the book prints it, hatching and line and mark run together. Right: ours](pictures/one-finger-two-drawings.jpg)

Nobody who has done that will hand a child a raised photocopy again. That is why it is the first thing on the page, and not a preview hidden behind the export button.

![The same, on a phone: only what is under the finger, and a trail that fades in about a second](pictures/phone-finger.jpg)

As built: the first visit begins with the book's drawing in the dark and one thing to find; resting on the right angle of our sheet for 0.8 s says so.
Under a touching finger the spot is drawn 70 screen pixels above it. "Dashed" is said of a line only where gaps come out both on the plate and under
the cone's bead. The list of parts, the corners, adding and saving are folded under "Change the diagram", so that making the sheet is near the names.

## Three ideas that carry everything

**1. You draw the meaning, not the marks.** A sheet is a list of things that mean something: "side", "height, dashed", "right angle here", "label for this side". The tool decides the millimetres. So a teacher cannot make a line too thin, and the same sheet can become plastic, swell paper or glue. The same list, said in words, is the description for a
screen reader. A blind teacher edits the list; a sighted one drags the points; it is one and the same thing.

**2. It measures the thing, not its own intentions.** Every rule is checked again on the finished file: the mesh is cut 0.3 mm above the plate and the gaps between islands are measured. In the prototype this found two faults that nobody saw in the picture (gaps in the dashes 1 mm too small because dashes have round ends, and a dash ending right beside the right-angle mark).

**3. Three ways to make it, and the poorest is not the last.** At home with a cone; on a printer with swell paper; in plastic. The home way is worked out with the same care, because it is the one most teachers can use tomorrow.

## What is on the page

One page, no menu tree. On a phone the sheet is on top and the steps below it.

1. **The sheet**, lying under a lamp. Two buttons beside it: *आँख से* (with the eye) and *उँगली से* (with the finger).
2. **Choose** a diagram (a list with words and small drawings). The first visit opens with the triangle already there, never with an empty sheet.
3. **Name the parts.** One field for each label, already filled in Hindi or English. Under each field its braille in dots, how many cells it takes, and where it went: "on the sheet", or "in the key, as श". Field and part light up together.
4. **What we changed for the fingers.** Plain sentences, each with a place on the sheet: "The square at the right angle is larger, so that a finger fits in." Only problems it cannot solve ask for a decision: "Two lines meet at 12°. A finger will feel one thick line. Move this corner?"
5. **Make it**: three cards of instructions in words, *cone*, *swell paper*, *3D printer*, each with its file and the time and things it needs.
6. **Read it together**: half a page for the teacher on how to put the sheet into a student's hands: whole first, with both hands; then the base; then the names. Printed with every sheet, in print and as a braille text file (`.brf`).

**Drawing**: line, dashed line, curve, circle, area, point, arrow, label. Every tool also works by typing numbers and by arrow keys. No freehand line: a shaking hand makes a line that feels like nothing.
**Tracing a photo**: the picture lies faintly under the sheet, on this device only; one places points on top. No automatic tracing: it brings back exactly the marks that must go.

### For a blind teacher

- The sheet is a list: "1. Base, from bottom left to bottom right, 11 cm. 2. Height, dashed, from the top down to the base, 6.2 cm. Right angle on its right side." Each entry can be changed there in the same words.
- **Walking**: with the sheet in focus, arrow keys move a finger 4 mm (with Shift 1 mm). The page says what comes under it, once, and one *hears* the relief: see Sound. `H` tells where you are, `N` goes to the next thing.
- Every message of point 4 is text with a button that goes to the field it speaks of. Nothing is only on the picture.
- The sheet uses `role="application"` only while it has the focus and says how to leave (Esc). Everything else is ordinary HTML.

## The rules of touch

They stand in one file, `src/core/rules.json`, each with its number, its source and one sentence in Hindi and English. The session could not open these documents, only search in them: the lines marked * must be checked against the document itself before anybody calls them "BANA's rule".

| Rule | Ours | Source |
|---|---|---|
| Free space round every label | at least 3 mm, measured from the dots | 1/8 inch: [BANA 2022](https://www.brailleauthority.org/sites/default/files/tg/Tactile%20Graphics%20Standards%20and%20Guidelines%202022.pdf) 3.4.3.13 * |
| Gap between two separate things | at least 3 mm; 5 mm where there is room | 1/8 inch is the [absolute minimum](https://tactilegraphics.org/readability.html); 5 mm for separate lines, [Round Table](https://printdisability.org/about-us/accessible-graphics/3d-printing/design/) * |
| Shortest line | 13 mm; the right-angle mark is a symbol and has 9 mm sides | 1/2 inch: BANA 3.4.3.2 * |
| Dashes | 8 mm, gap 3.3 mm between their ends | dash 1/4 to 3/8 inch, gap about half: BANA 3.4.3.3 *. We keep the gap over 3 mm |
| Definite line / quiet line, plastic | 1.4 mm wide, 1.0 high / 1.1 wide, 0.7 high | width 1.1 to 3 mm; height 1 mm definite, 0.5 mm faintest: Round Table 2024 * |
| At most | 3 kinds of area, 3 of line, 3 of point (BANA allows [five each](https://library.tsbvi.edu/assoc_files/40645286.pdf)) | our choice: fewer are easier to tell apart |
| Braille cell | dots 2.5 mm apart, cells 6.0, lines 10.0 | [UKAAF](https://www.ukaaf.org/wp-content/uploads/2020/03/Braille-Standard-Dimensions.pdf). No Indian size found: ask |
| Braille dot in plastic | 1.6 mm wide, 0.7 high, domed | 1.5 to 1.6 wide, 0.6 to 0.9 high on [signs](https://www.brailleauthority.org/sites/default/files/2024-01/BANA%20Guidelines%20for%20the%20Creation%20of%20Braille%20Signage%20Approved%2010-2023_0.pdf); printers make dots [smaller than drawn](https://www.astrj.com/Quality-Assessment-of-Braille-Dots-Printed-by-Fused-Deposition-Modeling-3D-Printing,191928,0,2.html) |

No diagram gets a texture unless the lesson is about that area. A label is level, never along a slope. The top left corner of every sheet is cut off, so hands know which way is up.

**Lines that meet at a point** always come closer than 3 mm. That is not a fault, so islands are measured, not every pair of edges. But two lines under 25° feel like one: there the tool asks.

## Braille

- **Hindi: Bharati Braille 2.1**, which India's institute for the blind (NIEPVD) put out [for public comment on 4 January 2026](https://niepvd.nic.in/public-consultation-on-draft-bharati-braille-2-1/). **English: UEB without contractions.** Our own small table (about 60 lines), written from the code and not copied.
- The trusted reference is liblouis, used in tests only and never shipped. The prototype agrees with it in **157 of 157** entries. Use liblouis's *current* Hindi table: the one in Ubuntu is from 2014, writes फ the old way and leaves out the number sign before ९०.
- फ is where old and new differ (old: dots 235, new: 124), and printed books on the shelf still have the old one. A setting "braille as in older books" is not worth it now; the question is in `for-people.md`.
- A letter the table does not know is never dropped in silence. The field says so.
- **Key**: when a word finds no room, one or two of its own first cells go on the sheet and the whole word on a second small sheet. The first letters of the word, not numbers: [numbers are for steps in an order](https://tactilegraphics.org/labels-keys.html), and श for शीर्षलंब needs no learning.
- Large print goes on the paper versions too (18 pt or more). Many students have some sight, and the sighted friend on the next chair needs it.

## Feel it first: how the fingertip is made

`heights()` makes a height map of the sheet; `felt()` blurs it as skin does and shows only one fingertip, 13 mm across. The blur has **one number, tied to something known: braille dots stand 2.5 mm apart, and readers tell them apart.** So a row of bars 1.25 mm wide must just remain visible, and anything finer melts into one. The first try used 2 mm and showed braille itself as unreadable, and it made thin lines vanish. Both are false: **a finger easily notices a thin raised line. It cannot tell close things apart.** Keep that difference.
Blind people also feel finer detail than sighted people of the same age ([Goldreich and Kanics 2003](https://doi.org/10.1523/JNEUROSCI.23-08-03439.2003)). So the page says: "This is an estimate, not what a blind person feels. Close your eyes and try the real sheet; better, ask your student."

## Three ways to make it

| | What the page gives | Lines | Braille |
|---|---|---|---|
| **Cone and glue** | A4 PDF at true size with a 10 cm ruler to check the printer. Lines to follow with a mehndi cone filled with white glue, or a tube of fabric outliner. Thread pressed into the wet glue for the strong lines, glue alone for the quiet ones | the numbers on the page say in which order to go, from the middle outwards, so the hand does not smear them | a **strip for each label, mirrored, to prick from the back** with slate and stylus or a blunt needle, then stuck in its box |
| **Swell paper** | A4 PDF, pure black only; what must not rise is pale (the machine warms black) | 1.4 and 1.0 mm black | black dots; print words in pale blue |
| **3D printer** | STL and 3MF, 150 × 108 mm, 1.2 mm plate; the key as a second small plate | as in the table above | domed dots. For smooth braille a second file stands leaning at 75°: people [read upright-printed braille faster and like it better](https://doi.org/10.1145/3613904.3642719) |

Time, from a real slicer on the prototype triangle (settings in `prototype/make.mjs`, result in `results/prototype-triangle.json`; nothing has been printed):

| | Time | Plastic |
|---|---|---|
| ordinary printer, 0.2 mm layers | 55 min | 25 g |
| fast printer, 0.3 mm layers, thin skins | 16 min | 15 g |
| leaning at 75° | 88 min | 24 g |
| **lines only, straight onto a sheet of thick paper** | **3 min** | **0.5 g** |

So the brief's fifteen minutes are true for a fast printer, and must not be promised for others. The last line is a gift: half a gram, and thirty children can each have one. Printing on paper is known ([study](https://doi.org/10.3390/polym15092180)), and it says lines 0.8 to 1.2 mm wide hold best and that grip falls quickly as height goes from 0.5 to 0.7 mm. So the paper version needs its own profile: **1.2 mm wide, 0.5 mm high**. Offer it as "to try", with a warning about the nozzle height, until a person has done it.

## Look

**A white sheet on a verandah, one lamp from the side.** What is raised is known only by its small shadow: a sighted person sees the diagram with nothing but relief, no black lines. When the finger is chosen, the lamp goes out.

![The sheet under the lamp](pictures/sheet-under-a-lamp.jpg)

The second material is the **mehndi cone**: nearly everybody in India has seen a hand draw a raised line with one. Leaf green for the ground, the dark brown-red of the dried paste for whatever needs the eye. The small drawings in the list of diagrams are single unbroken cone lines, drawn from the same shapes.

| Role | Colour |
|---|---|
| Ground: henna leaf, pale | `#d6dbc6` |
| Ink, borders, chosen button | `#20271a` |
| Sheet | `#f4f5ee` |
| Dried henna: focus, the part you are editing, what needs a decision | `#8f3214` |
| Night, when the lamp is out / what the finger feels | `#171c13` / `#f2c695` |

- Type: **Anek Devanagari** (OFL, `@fontsource`; it has Latin too), 18 px and up, headings only by size. No decoration: borders 2 px, corners 3 px, one shadow on the page, and it belongs to the sheet.
- The lamp must not hide a line that runs along its light: the raised tops are also a little darker (the prototype had this fault).
- Reduced motion: the trail does not fade, it is cleared with each lift of the finger. High-contrast setting: black lines on white instead of the lamp.

## Sound

**A finger on paper.** Soft noise, louder the faster you move, and lower on the bare sheet. On a ridge it becomes brighter and closer; a dashed line purrs; braille crackles; hatching is one long rasp in which nothing can be found. That is the lesson again, for the ears, and for a blind teacher it is a real tool: one can hear that two lines are too close. No notes, no jingles. It starts off for screen reader walking only if the person turns it on, and is never louder than speech.

## How it is built

- TypeScript and Vite, no framework, installable and offline. Nothing is sent anywhere; sheets are saved in the browser and as a small `.json` file to give to another teacher.
- `src/core/` has no page in it: `rules`, `braille`, `sheet` (the list of meaning), `layout`, `heights`, `solid`, `measure`, `words` (description). The page, the PDF, the STL and the description all come from the same laid-out sheet.
- **Solid**: `manifold-3d` (Apache-2.0, WebAssembly), loaded only when a file is made. It gives closed solids by construction; `measure` proves it again from the file. A line is two stacked hulls, so it has sloping shoulders and no sharp edge.
- PDF: written by us, vector lines at true size; Hindi print labels as outlines or an embedded font (try `pdf-lib` with `fontkit`: check that conjuncts such as र्ष come out right, and draw them through the browser if not).
- Speed: the search for a place for a label tries every millimetre and is slow (about 75 ms a triangle here). Search from the anchor outwards and stop at the first good place, in a worker. Aim: under 100 ms on an old phone for a whole sheet.

## The diagrams

First set, twelve, each made as a sheet and not as a picture: triangle with height · right triangle with squares on its sides · circle with radius, chord and tangent · angles at two parallel lines · axes with a straight line · axes with a curve · bar chart · simple circuit (cell, bulb, switch) · plant cell · the eye with light rays · water cycle · an invented island (coast, river, hill, town).

- Big ones (cell, eye, water cycle) are cut into **an overview and one detail**, never one full sheet. Not more than seven labels on a sheet.
- **The map of India is not in the first set.** Its outline is a legal matter in India and must come from the Survey of India, which offers [outline maps for students](https://surveyofindia.gov.in/pages/publications); open world data draws the borders differently. The owner can download one and trace it with our own tool. The island teaches how to read a map until then.

## Choices not taken

- **Turning a photo into a relief automatically.** It is what everybody tries first and it makes the left picture above.
- **Height as shade** (lithophane): beautiful to the eye, soup to the finger.
- **Contracted braille, Nemeth, other Indian languages**: each needs somebody who reads it. The table is built so that they can be added.
- **A library of a hundred diagrams.** Twelve that have been felt are worth more.
- **Showing the preview as "what blind people see".** It is not.

## Risks

| Risk | What we do |
|---|---|
| All of it is theory until a finger has touched it | `for-people.md` starts with **one test sheet**: three line heights, open square against filled square at the right angle, three textures, three words. Ask a braille reader; ten minutes. All numbers are in `rules.json`, so an answer changes one file |
| Labels find no room (55 of 900 in 300 awkward triangles) | milestone 1: sign from the word's first cells, then a lead line, then a larger sheet. Never leave a label out in silence |
| Phones print PDFs "to fit" and shrink the braille | the 10 cm ruler, and the sentence "measure this line first" |
| The tool passes checks and is miserable with a screen reader | drive it by keys alone, reading only the accessibility tree, in a test that makes the whole triangle; a real NVDA or TalkBack try goes in `for-people.md` |
| Glue lines run wider than drawn | the PDF draws the path at 0.5 mm grey, with gaps planned for a 3 mm bead |

## Milestones

1. **The triangle, whole.** Core, layout with sign, lead line and key, braille, solid, `measure`. *Check:* 300 awkward triangles × short and long words: no gap under 3 mm in the *finished mesh* for 30 of them and in the layout for all, every label is on the sheet or in the key; 200 Hindi and 60 English words equal to liblouis; files closed.
2. **The page and the fingertip.** Look, finger, sound, fields, messages. *Check:* pictures at 390, 820 and 1440 px, lamp on and off; braille dots separate and hatching at 2 mm melted, measured in the felt map; the page made and exported by keys alone; a recording of the sound measured (nothing sudden, bare sheet and ridge clearly different).
3. **Three ways to make it.** STL, 3MF, both PDFs, mirrored strips, instructions, `.brf`. *Check:* PDFs turned into pixels and measured in millimetres; mirrored strips read correctly from the other side; every STL goes through the slicer without a warning; times in `results/`.
4. **The twelve diagrams and drawing.** *Check:* every one passes `measure` in both languages; the picture of each looked at with the eye and with the finger; every tool usable by typing.
5. **Finishing.** Tracing, saving, offline, high contrast, "read it together", test sheet. Then "Done means" in RULES.md. Remove `prototype/`.

If time is short, cut in this order: tracing a photo, 3MF, the leaning file, diagrams from the end of the list. Never the fingertip, the measuring, the cone sheet or the list for the blind teacher.

## As built (2026-12-25)

- **Drawing** is by typing: add a line, dashed line, circle or name; move or remove any part. Nothing is dragged with a mouse. There are no arrows, areas or points to add.
- **Textures** are not used in the twelve diagrams; only the test sheet has them.
- **The eye's rays** meet 3 mm in front of the back wall, not on it: on the wall their meeting, the wall and the root of the nerve would be one lump under the finger.
- **Big diagrams** (cell, eye, water cycle) are one plain sheet each, not an overview and a detail.
- **Not built:** tracing a photo, the leaning (upright-printed) file.
- **Additions that stand too near** (under 3 mm and not touching) are said in words, with a way there.
