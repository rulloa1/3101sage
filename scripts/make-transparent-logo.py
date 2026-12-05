#!/usr/bin/env python3
"""Derive the transparent OYO wordmark shared by the arrival page and both PDFs.

assets/oyo-logo.png is the supplied mark: red on an opaque white box. Dropped on
the arrival page's cream ground that box shows as a rectangle, so this removes
the white and writes assets/oyo-logo-transparent.png — same 175×90 pixels. Core
pixels are left exactly as supplied; only anti-aliased edge pixels are un-matted
against white, which keeps a pale halo from surviving on cream.

    python3 scripts/make-transparent-logo.py

Needs: pymupdf.
"""

import os

import pymupdf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "oyo-logo.png")
OUT = os.path.join(ROOT, "assets", "oyo-logo-transparent.png")

CORE = 120  # min channel at or below this is solid mark, kept untouched
FLOOR = 0.06  # alpha below this is white paper, dropped entirely


def main():
    pix = pymupdf.Pixmap(SRC)
    if not pix.alpha:
        pix = pymupdf.Pixmap(pix, 1)

    cleared = 0
    for y in range(pix.height):
        for x in range(pix.width):
            r, g, b, _ = pix.pixel(x, y)

            if min(r, g, b) <= CORE:
                pix.set_pixel(x, y, (r, g, b, 255))
                continue

            alpha = 1 - min(r, g, b) / 255
            if alpha < FLOOR:
                pix.set_pixel(x, y, (255, 255, 255, 0))
                cleared += 1
                continue

            rgb = tuple(
                max(0, min(255, round((channel - 255 * (1 - alpha)) / alpha)))
                for channel in (r, g, b)
            )
            pix.set_pixel(x, y, (*rgb, round(alpha * 255)))

    pix.save(OUT)
    print(
        f"wrote {os.path.relpath(OUT, ROOT)} "
        f"({pix.width}×{pix.height}, {cleared} white pixels cleared)"
    )


if __name__ == "__main__":
    main()
