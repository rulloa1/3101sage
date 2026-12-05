#!/usr/bin/env python3
"""Print-ready door sign for OYO 90631 (3101 Sage Rd) after-hours arrivals.

Renders sign/arrival-door-sign.pdf (vector, embedded fonts) and
sign/arrival-door-sign.png (300 DPI, letter paper), both with the QR from
qr/arrival-qr.png, so the code on the door matches the deployed page.

    python3 scripts/generate-door-sign.py

Needs: reportlab, pymupdf  (pip install reportlab pymupdf)
Fonts are fetched once into scripts/fonts/ if missing (both SIL OFL).
"""

import os
import sys
import urllib.request

import pymupdf
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import letter
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT_DIR = os.path.join(ROOT, "scripts", "fonts")
QR_PATH = os.path.join(ROOT, "qr", "arrival-qr.png")
LOGO_PATH = os.path.join(ROOT, "assets", "oyo-logo-transparent.png")
OUT_DIR = os.path.join(ROOT, "sign")

CREAM = HexColor("#f6f2ec")
INK = HexColor("#171410")
MUTED = HexColor("#6b6156")
ACCENT = HexColor("#7d6035")
RULE = HexColor("#bfb09a")

FONTS = {
    # Instrument Serif is the same serif the arrival page uses.
    "InstrumentSerif-Regular.ttf": "https://raw.githubusercontent.com/google/fonts/main/ofl/instrumentserif/InstrumentSerif-Regular.ttf",
    "InstrumentSerif-Italic.ttf": "https://raw.githubusercontent.com/google/fonts/main/ofl/instrumentserif/InstrumentSerif-Italic.ttf",
    "Lato-Regular.ttf": "https://raw.githubusercontent.com/google/fonts/main/ofl/lato/Lato-Regular.ttf",
    "Lato-Bold.ttf": "https://raw.githubusercontent.com/google/fonts/main/ofl/lato/Lato-Bold.ttf",
}

W, H = letter  # 612 × 792 pt


def ensure_fonts():
    os.makedirs(FONT_DIR, exist_ok=True)
    for name, url in FONTS.items():
        path = os.path.join(FONT_DIR, name)
        if not os.path.exists(path):
            print(f"fetching {name}…")
            urllib.request.urlretrieve(url, path)
    pdfmetrics.registerFont(TTFont("Serif", os.path.join(FONT_DIR, "InstrumentSerif-Regular.ttf")))
    pdfmetrics.registerFont(TTFont("Serif-Italic", os.path.join(FONT_DIR, "InstrumentSerif-Italic.ttf")))
    pdfmetrics.registerFont(TTFont("Sans", os.path.join(FONT_DIR, "Lato-Regular.ttf")))
    pdfmetrics.registerFont(TTFont("Sans-Bold", os.path.join(FONT_DIR, "Lato-Bold.ttf")))


def tracked_width(text, font, size, tracking):
    return pdfmetrics.stringWidth(text, font, size) + tracking * max(0, len(text) - 1)


def draw_tracked(c, text, font, size, tracking, y, color, cx=W / 2):
    """Centered, letter-spaced line — drawn glyph by glyph, so the tracking is
    real and the line stays optically centered."""
    c.setFont(font, size)
    c.setFillColor(color)
    x = cx - tracked_width(text, font, size, tracking) / 2
    for ch in text:
        c.drawString(x, y, ch)
        x += pdfmetrics.stringWidth(ch, font, size) + tracking


def draw_centered(c, text, font, size, y, color):
    c.setFont(font, size)
    c.setFillColor(color)
    c.drawCentredString(W / 2, y, text)


def draw_block(c, lines, font, size, leading, top, color):
    """Left-aligned lines, the block itself centred on the page."""
    width = max(pdfmetrics.stringWidth(line, font, size) for line in lines)
    x = (W - width) / 2
    c.setFont(font, size)
    c.setFillColor(color)
    for index, line in enumerate(lines):
        c.drawString(x, top - index * leading, line)


def draw_wordmark(c, y_bottom, height=26):
    """The OYO lockup, centred, at its 175:90 proportion."""
    width = height * 175 / 90
    c.drawImage(LOGO_PATH, W / 2 - width / 2, y_bottom, width=width, height=height, mask="auto")


def build():
    ensure_fonts()
    if not os.path.exists(QR_PATH):
        sys.exit("qr/arrival-qr.png is missing — run scripts/generate-qr.mjs first")
    os.makedirs(OUT_DIR, exist_ok=True)

    pdf_path = os.path.join(OUT_DIR, "arrival-door-sign.pdf")
    png_path = os.path.join(OUT_DIR, "arrival-door-sign.png")

    c = canvas.Canvas(pdf_path, pagesize=letter)
    c.setTitle("OYO 90631 · 3101 Sage Rd — arriving after hours")
    c.setAuthor("OYO 90631 · 3101 Sage Rd")

    # Cream ground
    c.setFillColor(CREAM)
    c.rect(0, 0, W, H, stroke=0, fill=1)

    # Thin double rule border
    c.setStrokeColor(RULE)
    c.setLineWidth(0.9)
    c.rect(38, 38, W - 76, H - 76, stroke=1, fill=0)
    c.setLineWidth(0.5)
    c.rect(44.5, 44.5, W - 89, H - 89, stroke=1, fill=0)

    top = H - 128

    # Wordmark
    draw_wordmark(c, 648)

    # Small accent rule under the wordmark
    c.setStrokeColor(ACCENT)
    c.setLineWidth(1)
    c.line(W / 2 - 18, 632, W / 2 + 18, 632)

    # Kicker
    draw_tracked(c, "ARRIVING AFTER HOURS?", "Sans", 11.5, 3.4, top - 66, ACCENT)

    # Headline, sub-line and the three real steps — the same wording as the door
    # sheet, so neither printable promises more than a scan and a Send do.
    draw_centered(c, "You’re at the right door.", "Serif", 31, 556, INK)
    draw_centered(c, "Scan the code and we’ll open a message to security.", "Sans", 11.5, 526, MUTED)
    draw_block(
        c,
        [
            "1    Scan the code with your phone camera.",
            "2    Tap “I’m at the door”.",
            "3    Press Send in WhatsApp.",
        ],
        "Sans",
        11,
        18,
        496,
        INK,
    )
    draw_centered(c, "Nothing reaches us until you press Send.", "Serif-Italic", 12, 434, MUTED)

    # QR, on a white tile so it scans even under warm lobby light
    qr_size = 190
    qr_x = (W - qr_size) / 2
    qr_y = 214
    pad = 12
    c.setFillColor(HexColor("#ffffff"))
    c.rect(qr_x - pad, qr_y - pad, qr_size + pad * 2, qr_size + pad * 2, stroke=0, fill=1)
    c.setStrokeColor(HexColor("#e2dad0"))
    c.setLineWidth(0.6)
    c.rect(qr_x - pad, qr_y - pad, qr_size + pad * 2, qr_size + pad * 2, stroke=1, fill=0)
    c.drawImage(QR_PATH, qr_x, qr_y, width=qr_size, height=qr_size, mask=None)

    # Phone line
    draw_tracked(
        c,
        "PREFER TO CALL?  832.834.0203  ·  TONY 713.446.0395",
        "Sans",
        9.2,
        1.5,
        172,
        MUTED,
    )

    # Closing line
    draw_centered(c, "We look forward to welcoming you.", "Serif", 15, 124, INK)

    c.showPage()
    c.save()

    # 300 DPI raster for anyone who just wants to print a PNG
    doc = pymupdf.open(pdf_path)
    doc[0].get_pixmap(dpi=300).save(png_path)
    doc.close()

    print(f"wrote {os.path.relpath(pdf_path, ROOT)} (letter, vector) and "
          f"{os.path.relpath(png_path, ROOT)} (2550×3300, 300 DPI)")


if __name__ == "__main__":
    build()
