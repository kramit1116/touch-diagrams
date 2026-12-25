# What only a person can judge

**Nothing has been printed, pressed or touched, and no blind person or teacher has used it yet.** All sizes come from documents,
several of which were only read through search results (marked * in the table in design.md).

## First: ten minutes with a braille reader

1. Open https://touch-diagrams.vercel.app on a phone or a computer.
2. Go to the section "सबसे पहले: जाँच का पन्ना", make the test sheet (plate or swell paper), and ask: which of the three line heights is clear?
Do the open and filled squares differ? Can the three textures be told apart? Can the three words be read? Every answer changes one file, `src/core/rules.json`.

## Then

- Print the triangle. Is the right angle found by touch? How long does it take? Which numbers in "Make it" were wrong (time, plastic)?
- Make it with a glue cone and thread. Is the mirrored pricked strip workable? Do glue lines stay 3 mm apart?
- Does a braille printer take the `.brf` file?
- With NVDA or TalkBack: make a diagram from start to file. Where did it get in the way? Is walking the sheet with the arrow keys any use?
- Is the fingertip view honest enough to persuade a sighted teacher, without claiming to be what a blind person feels?
- Does the sound help or annoy?
- On a phone, is the spot above your finger easy to steer, or does it feel wrong? (70 pixels is a guess.)
- Hand a teacher the phone for the first time and say nothing: do they find the right angle, and does the side-by-side picture persuade them?

## To check

- All Hindi on the page: `src/ui/strings.ts`, `src/core/words.ts`, `src/core/paper.ts`, `src/core/diagrams.ts`.
- Hindi braille with somebody who reads it, especially फ (dots 124 now, 235 in older books), conjuncts, and vowels after consonants.
- Are the twelve diagrams drawn the way the textbooks of classes 6 to 10 teach them?
- No Indian standard for braille size was found: 2.5 mm between dots and 6 mm between cells are British figures.
