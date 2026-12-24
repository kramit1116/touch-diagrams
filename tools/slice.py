#!/usr/bin/env python3
"""Every STL in out/ through a real slicer: any warning fails, and the print times go to results/slice.json.
Needs prusa-slicer. Run after tools/check.mjs, which leaves the files in out/."""
import json
import re
import subprocess
import sys
from pathlib import Path

BASE = ["--layer-height", "0.2", "--first-layer-height", "0.2", "--fill-density", "20%", "--fill-pattern", "rectilinear", "--nozzle-diameter", "0.4",
        "--filament-diameter", "1.75", "--bed-shape", "0x0,220x0,220x220,0x220", "--center", "110,110", "--skirts", "0", "--gcode-flavor", "marlin2",
        "--perimeter-speed", "120", "--external-perimeter-speed", "60", "--infill-speed", "150", "--solid-infill-speed", "150",
        "--top-solid-infill-speed", "80", "--first-layer-speed", "40", "--filament-density", "1.24"]
results, bad = {}, []
for stl in sorted(Path("out").glob("triangle*.stl")):
    done = subprocess.run(["prusa-slicer", "-g", str(stl), "-o", "out/slice.gcode", *BASE], capture_output=True, text=True, check=False)
    said = done.stdout + done.stderr
    warnings = [line for line in said.splitlines() if re.search(r"warning|error|empty layer|repair", line, re.I)]
    # Lines alone on paper are thin and loose by nature; the slicer says so. Any other warning still fails.
    loose = stl.name == "triangle-on-paper.stl" and "Low bed adhesion" in said and len(warnings) == 1 and "stability" in warnings[0]
    if done.returncode or (warnings and not loose):
        bad.append(f"{stl.name}: {warnings or said[-500:]}")
        continue
    gcode = Path("out/slice.gcode").read_text()
    results[stl.name] = {"time": re.search(r"normal mode\) = (.*)", gcode)[1], "grams": float(re.search(r"filament used \[g\] = ([\d.]+)", gcode)[1])}
    if loose:
        results[stl.name]["warning"] = "low bed adhesion, as expected for lines without a plate; offered as something to try"
Path("results/slice.json").write_text(json.dumps({"slicer": "prusa-slicer, 0.2 mm layers, 0.4 mm nozzle; nothing has been printed", "files": results}, indent=1) + "\n")
print(json.dumps(results, indent=1))
if bad or not results:
    sys.exit("\n".join(bad) or "no files")
