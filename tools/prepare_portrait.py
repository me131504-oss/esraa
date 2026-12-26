"""Clean the alpha channel of the cut-out portrait. RGB values are never altered.
Usage: python tools/prepare_portrait.py input.png src/assets/esraa.webp"""
import sys
import cv2
import numpy as np

src, dst = sys.argv[1:3]
im = cv2.imread(src, cv2.IMREAD_UNCHANGED)
a = im[..., 3]
# keep only the main subject: drops stray specks left by the original cut-out
n, lab, st, _ = cv2.connectedComponentsWithStats((a > 128).astype(np.uint8), connectivity=8)
main = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
mask = np.where(lab == main, 255, 0).astype(np.uint8)
# pull the edge in slightly so no light background fringe survives on black
mask = cv2.erode(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
im[..., 3] = np.minimum(a, mask)
cv2.imwrite(dst, im, [cv2.IMWRITE_WEBP_QUALITY, 101])  # >100 = lossless
print(n - 1, "components, kept", st[main])
