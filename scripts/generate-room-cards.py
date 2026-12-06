#!/usr/bin/env python3
"""In-room sign-in cards: one QR per suite, four to a letter page.

Renders sign/arrival-room-cards.pdf from qr/rooms/manifest.json, which
scripts/generate-room-qr.mjs writes. Each card carries the OYO mark, the suite
number, the code that opens that suite's arrival page (?room=<suite>), and the
desk number for a guest with no camera.

    node scripts/generate-room-qr.mjs      # first: codes + manifest
    python3 scripts/generate-room-cards.py  # then: the print sheet

Needs: reportlab, pymupdf  (pip install reportlab pymupdf)
Fonts come from scripts/fonts/, fetched once by the other print scripts.
"""

import json
import os
import sys
import urllib.request

import pymupdf
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import letter
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT_DIR = os.path.join(ROOT, "scripts", "fonts")
QR_DIR = os.path.join(ROOT, "qr", "rooms")
MANIFEST = os.path.join(QR_DIR, "manifest.json")
LOGO_PATH = os.path.join(ROOT, "assets", "oyo-logo-transparent.png")
OUT_DIR = os.path.join(ROOT, "sign")

# Must match PROPERTY in src/constants/brand.js
PROPERTY_NAME = "OYO Hotel & Apartments Houston Galleria"
LOCATION = "3101 Sage Rd at Sage & Richmond"

CREAM = HexColor("#f6f2ec")
INK = HexColor("#171410")
MUTED = HexColor("#6b6156")
ACCENT = HexColor("#7d6035")
HAIRLINE = HexColor("#e2dad0")
CUT = HexColor("#d9d2c7")

FONTS = {
    "InstrumentSerif-Regular.ttf": "https://raw.githubusercontent.com/google/fonts/main/ofl/instrumentserif/InstrumentSerif-Regular.ttf",
    "InstrumentSerif-Italic.ttf": "https://raw.githubusercontent.com/google/fonts/main/ofl/instrumentserif/InstrumentSerif-Italic.ttf",
    "Lato-Regular.ttf": "https://raw.githubusercontent.com/google/fonts/main/ofl/lato/Lato-Regular.ttf",
    "Lato-Bold.ttf": "https://raw.githubusercontent.com/google/fonts/main/ofl/lato/Lato-Bold.ttf",
}

W, H = letter  # 612 × 792 pt

MARGIN = 24
GUTTER = 16
COLUMNS = 2
ROWS = 2
CARD_W = (W - MARGIN * 2 - GUTTER * (COLUMNS - 1)) / COLUMNS
CARD_H = (H - MARGIN * 2 - GUTTER * (ROWS - 1)) / ROWS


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


def draw_tracked(c, text, font, size, tracking, y, color, cx):
    c.setFont(font, size)
    c.setFillColor(color)
    x = cx - tracked_width(text, font, size, tracking) / 2
    for ch in text:
        c.drawString(x, y, ch)
        x += pdfmetrics.stringWidth(ch, font, size) + tracking


def draw_card(c, suite, url, png_path, x, y):
    """One suite card, its lower-left corner at (x, y)."""
    top = y + CARD_H
    cx = x + CARD_W / 2

    c.setFillColor(CREAM)
    c.rect(x, y, CARD_W, CARD_H, stroke=0, fill=1)
    c.setStrokeColor(HAIRLINE)
    c.setLineWidth(0.6)
    c.rect(x, y, CARD_W, CARD_H, stroke=1, fill=0)

    # OYO mark
    logo_h = 15
    logo_w = logo_h * 175 / 90
    c.drawImage(LOGO_PATH, cx - logo_w / 2, top - 22 - logo_h, width=logo_w, height=logo_h, mask="auto")

    # Suite number and what the code does
    c.setFillColor(INK)
    c.setFont("Serif", 27)
    c.drawCentredString(cx, top - 64, f"Suite {suite}")

    draw_tracked(c, "SIGN IN", "Sans-Bold", 8, 2.4, top - 80, ACCENT, cx)

    # QR on a white tile
    qr_size = 148
    qr_y = y + 96
    pad = 9
    c.setFillColor(HexColor("#ffffff"))
    c.rect(cx - qr_size / 2 - pad, qr_y - pad, qr_size + pad * 2, qr_size + pad * 2, stroke=0, fill=1)
    c.setStrokeColor(HAIRLINE)
    c.setLineWidth(0.5)
    c.rect(cx - qr_size / 2 - pad, qr_y - pad, qr_size + pad * 2, qr_size + pad * 2, stroke=1, fill=0)
    c.drawImage(png_path, cx - qr_size / 2, qr_y, width=qr_size, height=qr_size, mask=None)

    # Instructions, the same words the page uses
    c.setFillColor(INK)
    c.setFont("Sans", 8.6)
    c.drawCentredString(cx, y + 74, "Scan with your phone camera")
    c.setFillColor(MUTED)
    c.setFont("Sans", 8.2)
    c.drawCentredString(cx, y + 61, "Tap “I’m in my room”, then press Send")
    c.setFillColor(INK)
    c.setFont("Sans-Bold", 8.4)
    c.drawCentredString(cx, y + 43, "No camera? Call the desk 832.834.0203")
    c.setFillColor(MUTED)
    c.setFont("Sans", 6.6)
    c.drawCentredString(cx, y + 28, url.replace("https://", ""))

    # Which property this is, as OYO lists it, and the corner it stands on
    c.setStrokeColor(HAIRLINE)
    c.setLineWidth(0.5)
    c.line(cx - 60, y + 22, cx + 60, y + 22)
    c.setFillColor(MUTED)
    c.setFont("Sans", 6.4)
    c.drawCentredString(cx, y + 12, f"{PROPERTY_NAME}  ·  {LOCATION}")


def build():
    ensure_fonts()
    if not os.path.exists(MANIFEST):
        sys.exit("qr/rooms/manifest.json is missing — run: node scripts/generate-room-qr.mjs")

    with open(MANIFEST, encoding="utf-8") as handle:
        cards = json.load(handle)

    os.makedirs(OUT_DIR, exist_ok=True)
    pdf_path = os.path.join(OUT_DIR, "arrival-room-cards.pdf")

    from reportlab.pdfgen import canvas  # imported late so --help style runs stay quick

    c = canvas.Canvas(pdf_path, pagesize=letter)
    c.setTitle(f"{PROPERTY_NAME} · {LOCATION} — in-room sign-in cards")
    c.setSubject("One QR code per suite")
    c.setAuthor(f"{PROPERTY_NAME} (OYO 90631)")

    per_page = COLUMNS * ROWS
    for index, card in enumerate(cards):
        slot = index % per_page
        if slot == 0 and index > 0:
            c.showPage()
        row = slot // COLUMNS
        column = slot % COLUMNS
        x = MARGIN + column * (CARD_W + GUTTER)
        y = H - MARGIN - CARD_H - row * (CARD_H + GUTTER)
        draw_card(
            c,
            card["suite"],
            card["url"],
            os.path.join(QR_DIR, card["file"]),
            x,
            y,
        )

    # Cut guides down the gutters, so a straight cut never eats a card edge
    c.setStrokeColor(CUT)
    c.setLineWidth(0.4)
    c.setDash(3, 3)
    c.line(MARGIN + CARD_W + GUTTER / 2, MARGIN / 2, MARGIN + CARD_W + GUTTER / 2, H - MARGIN / 2)
    c.line(MARGIN / 2, H - MARGIN - CARD_H - GUTTER / 2, W - MARGIN / 2, H - MARGIN - CARD_H - GUTTER / 2)
    c.setDash()

    c.showPage()
    c.save()

    doc = pymupdf.open(pdf_path)
    first = doc[0].get_pixmap(dpi=300)
    first.save(os.path.join(OUT_DIR, "arrival-room-cards.png"))
    pages = doc.page_count
    doc.close()

    print(f"wrote {os.path.relpath(pdf_path, ROOT)} ({pages} pages, {len(cards)} suites, "
          f"4 per page) and sign/arrival-room-cards.png (page 1, 300 DPI)")


if __name__ == "__main__":
    build()
