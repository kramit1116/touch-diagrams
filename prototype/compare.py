"""Compare our braille with liblouis (test reference only). Needs python3-louis and the current Hindi tables: see README.md."""
import json, os, sys
import louis
T = os.environ.get("TABLES", "tables")
tab = {"hi": ["unicode.dis", T + "/hi-in-g1.utb"], "en": ["unicode.dis", "en-ueb-g1.ctb"]}
rows = json.load(open("out/ours.json")); bad = 0
for lang, word, ours, unknown in rows:
    ref = louis.translateString(tab[lang], word)
    if ref != ours or unknown: bad += 1; print(lang, word, "ours", ours, "liblouis", ref, unknown)
print(f"{len(rows) - bad} of {len(rows)} the same")
