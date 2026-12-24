# Credits

| What | Used for | Licence | Source |
|---|---|---|---|
| Anek Devanagari, by Ek Type | type on the page and in the printed sheets | SIL Open Font License 1.1 | https://fontsource.org/fonts/anek-devanagari |
| manifold-3d | making closed solids | Apache 2.0 | https://github.com/elalish/manifold |
| Vite, TypeScript, Vitest, ESLint, axe-core | building and checking only | MIT, Apache 2.0, MIT, MIT, MPL 2.0 | npm |
| liblouis (LGPL 2.1+) | the reference our braille is compared with, in tests only; not shipped. `tests/fixtures/braille.json` is what it wrote for our word list | | https://liblouis.io |

The braille tables in `src/core/braille.ts` are our own, written from the codes: [Bharati Braille 2.1 (draft, NIEPVD)](https://niepvd.nic.in/public-consultation-on-draft-bharati-braille-2-1/)
and Unified English Braille, uncontracted. The diagrams, icon and sounds are made by the code here. The rules of touch and their sources are in
[docs/design.md](docs/design.md).
