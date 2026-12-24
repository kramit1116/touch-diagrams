"""The longest black run in the lower part of a page rendered at 10 pixels to the millimetre, in mm: the ruler."""
import sys

from PIL import Image

im = Image.open(sys.argv[1]).convert("L")
w, h = im.size
px = im.load()
best = 0
for y in range(int(h * 0.5), h):
    run = 0
    for x in range(w):
        run = run + 1 if px[x, y] < 100 else 0
        best = max(best, run)
print(best / 10)
