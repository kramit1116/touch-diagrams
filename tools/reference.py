#!/usr/bin/env python3
"""Writes tests/fixtures/braille.json: what liblouis, the trusted reference, says for every word in tools/words.txt.
Needs python3-louis and liblouis's current Hindi tables (the ones in Ubuntu are from 2014 and differ):
    mkdir -p out/tables && for f in hi-in-g1.utb devanagari.cti; do
      curl -so out/tables/$f https://raw.githubusercontent.com/liblouis/liblouis/master/tables/$f; done
    /usr/bin/python3 tools/reference.py out/tables
"""
import json
import sys
from pathlib import Path

import louis

root = Path(__file__).resolve().parent.parent
tables = {"hi": ["unicode.dis", str(Path(sys.argv[1]).resolve() / "hi-in-g1.utb")], "en": ["unicode.dis", "en-ueb-g1.ctb"]}
rows = []
for line in (root / "tools/words.txt").read_text().splitlines():
    lang, *words = line.split()
    rows += [[lang, w, louis.translateString(tables[lang], w)] for w in words]
(root / "tests/fixtures/braille.json").write_text(json.dumps(rows, ensure_ascii=False, indent=0) + "\n")
print(len(rows), "words")
