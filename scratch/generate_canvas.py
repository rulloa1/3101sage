import math
import os
import random
from PIL import Image, ImageDraw, ImageFont

WIDTH = 2400
HEIGHT = 3200

# Refined Obsidian Cadence Palette
BG_BASE = (7, 9, 14)           # Deep Obsidian Carbon
BG_VIGNETTE = (12, 17, 26)     # Deep Titanium Indigo
CARD_BG = (13, 17, 25)         # Archival Slate
CARD_BORDER = (30, 40, 56)     # Micro-metric hairline
BORDER_FAINT = (22, 29, 41)    # Sub-grid ticks
BORDER_MED = (52, 68, 92)      # Primary architectural grid
BORDER_LIGHT = (95, 120, 155)  # Axis & vector hairlines
WHITE = (248, 250, 252)        # Pure Titanium Bone
WHITE_MUTED = (180, 192, 210)  # Clinical Grey-White
GOLD_LUMINOUS = (255, 243, 196)# Starlight Gold Highlight
GOLD_MAIN = (218, 180, 60)     # Polished Architectural Gold
GOLD_MUTED = (160, 125, 38)    # Burnished Bronze
GOLD_FAINT = (75, 56, 16)      # Umber Gold Locus
EMERALD_LUM = (52, 211, 153)   # Telemetry Clean
RUBY_LUM = (251, 113, 133)     # Telemetry Turnover / High Priority
AMBER_LUM = (251, 191, 36)     # Telemetry In-Progress
INDIGO_LUM = (129, 140, 248)   # Telemetry Occupied
VIOLET_LUM = (192, 132, 252)   # Telemetry DND

# Create Image
img = Image.new("RGBA", (WIDTH, HEIGHT), BG_BASE)
draw = ImageDraw.Draw(img)

# Load System Typefaces
try:
    font_mono_micro = ImageFont.truetype(r"C:\Windows\Fonts\consola.ttf", 15)
    font_mono_xs = ImageFont.truetype(r"C:\Windows\Fonts\consola.ttf", 18)
    font_mono_sm = ImageFont.truetype(r"C:\Windows\Fonts\consola.ttf", 22)
    font_mono_md = ImageFont.truetype(r"C:\Windows\Fonts\consola.ttf", 26)
    font_mono_lg = ImageFont.truetype(r"C:\Windows\Fonts\consola.ttf", 34)
    font_sans_xs = ImageFont.truetype(r"C:\Windows\Fonts\segoeui.ttf", 18)
    font_sans_sm = ImageFont.truetype(r"C:\Windows\Fonts\segoeui.ttf", 22)
    font_sans_md = ImageFont.truetype(r"C:\Windows\Fonts\segoeui.ttf", 28)
    font_sans_metric = ImageFont.truetype(r"C:\Windows\Fonts\segoeui.ttf", 46)
    font_serif_title = ImageFont.truetype(r"C:\Windows\Fonts\georgia.ttf", 68)
    font_serif_subtitle = ImageFont.truetype(r"C:\Windows\Fonts\georgia.ttf", 30)
except Exception:
    font_mono_micro = font_mono_xs = font_mono_sm = font_mono_md = font_mono_lg = font_sans_xs = font_sans_sm = font_sans_md = font_sans_metric = font_serif_title = font_serif_subtitle = ImageFont.load_default()

# -------------------------------------------------------------
# 1. Archival Paper Atmosphere & Fine Micro-Grid
# -------------------------------------------------------------
# Soft subtle radial luminance behind the astrolabe
cx_amb, cy_amb = WIDTH // 2, 1020
for r in range(800, 0, -20):
    alpha = int(18 * (1.0 - (r / 800.0) ** 1.5))
    draw.ellipse([cx_amb - r, cy_amb - r, cx_amb + r, cy_amb + r], fill=(18, 26, 40, alpha))

# Fine procedural archival starlight grain
random.seed(3101)
for _ in range(8000):
    gx = random.randint(0, WIDTH - 1)
    gy = random.randint(0, HEIGHT - 1)
    g_lum = random.randint(25, 55)
    draw.point((gx, gy), fill=(g_lum, g_lum + 4, g_lum + 10, random.randint(40, 100)))

# Precise 100px telemetric grid marks
for x in range(120, WIDTH - 120, 100):
    for y in range(160, HEIGHT - 160, 100):
        draw.point((x, y), fill=(50, 65, 88, 120))
        if x % 300 == 0 and y % 300 == 0:
            draw.line([(x - 5, y), (x + 5, y)], fill=(70, 92, 125, 140), width=1)
            draw.line([(x, y - 5), (x, y + 5)], fill=(70, 92, 125, 140), width=1)

# -------------------------------------------------------------
# 2. Outer Border & Vernier Calibration Framing
# -------------------------------------------------------------
M_L, M_R = 90, WIDTH - 90
M_T, M_B = 90, HEIGHT - 90

draw.rectangle([M_L, M_T, M_R, M_B], outline=BORDER_MED, width=2)
draw.rectangle([M_L + 14, M_T + 14, M_R - 14, M_B - 14], outline=CARD_BORDER, width=1)

# Precision Optical Crosshairs at four corners
for (px, py) in [(M_L, M_T), (M_R, M_T), (M_L, M_B), (M_R, M_B)]:
    dx = 1 if px == M_L else -1
    dy = 1 if py == M_T else -1
    draw.line([(px - 30 * dx, py), (px + 45 * dx, py)], fill=GOLD_MAIN, width=2)
    draw.line([(px, py - 30 * dy), (px, py + 45 * dy)], fill=GOLD_MAIN, width=2)
    draw.ellipse([px - 10, py - 10, px + 10, py + 10], outline=GOLD_MAIN, width=1)
    draw.ellipse([px - 3, py - 3, px + 3, py + 3], fill=GOLD_LUMINOUS)

# Outer millimeter edge rulers
for x in range(M_L + 50, M_R - 50, 25):
    is_major = ((x - M_L) % 100 == 0)
    tick_len = 10 if is_major else 5
    t_col = GOLD_MAIN if is_major else BORDER_MED
    draw.line([(x, M_T), (x, M_T + tick_len)], fill=t_col, width=1)
    draw.line([(x, M_B), (x, M_B - tick_len)], fill=t_col, width=1)
    if is_major and (x - M_L) % 200 == 0:
        draw.text((x - 14, M_T + 14), f"{(x - M_L)//25:03d}", font=font_mono_micro, fill=BORDER_LIGHT)

for y in range(M_T + 50, M_B - 50, 25):
    is_major = ((y - M_T) % 100 == 0)
    tick_len = 10 if is_major else 5
    t_col = GOLD_MAIN if is_major else BORDER_MED
    draw.line([(M_L, y), (M_L + tick_len, y)], fill=t_col, width=1)
    draw.line([(M_R, y), (M_R - tick_len, y)], fill=t_col, width=1)

# -------------------------------------------------------------
# 3. Master Header: High Specimen Architectural Plate
# -------------------------------------------------------------
Y_HDR = M_T + 42

draw.text((M_L + 36, Y_HDR), "PLATE NO. 01 // ARCHIVAL FOLIO: 3101-SAGE-TX", font=font_mono_sm, fill=GOLD_MAIN)
draw.text((M_R - 440, Y_HDR), "RECORD ARCHIVE: HISTORIC GALLERIA SUITE MATRIX", font=font_mono_xs, fill=BORDER_LIGHT)
draw.line([(M_L + 36, Y_HDR + 32), (M_R - 36, Y_HDR + 32)], fill=CARD_BORDER, width=1)

# Main Title: OBSIDIAN CADENCE
draw.text((M_L + 36, Y_HDR + 52), "OBSIDIAN CADENCE", font=font_serif_title, fill=WHITE)
draw.text((M_L + 40, Y_HDR + 138), "A Systematic Metric of Nocturnal Transition & Architectural Occupancy", font=font_serif_subtitle, fill=GOLD_LUMINOUS)

# Right-hand Metadata Table
telemetry_data = [
    ("GEODETIC DATUM", "29°44'05.5\"N  95°27'59.8\"W  (EL. 18.2M)"),
    ("STRUCTURAL APPARATUS", "30 SUITES (DUAL HORIZON, TRI-WING SPLIT)"),
    ("CHRONOMETRIC ARCH", "11:00 VACANCY DISPERSION ➔ 15:00 RESET"),
    ("MONETARY RESTORATION", "18%–22% OTA COMMISSION DEFENSE ACTIVE")
]
for i, (k, v) in enumerate(telemetry_data):
    row_y = Y_HDR + 56 + i * 22
    draw.text((M_R - 680, row_y), f"{k:<22} : {v}", font=font_mono_micro, fill=WHITE_MUTED)

draw.line([(M_L + 36, Y_HDR + 195), (M_R - 36, Y_HDR + 195)], fill=GOLD_MUTED, width=1)

# -------------------------------------------------------------
# 4. Monumental Celestial Astrolabe (Turnover Mandala)
# -------------------------------------------------------------
CX = WIDTH // 2
CY = 990
R_MAX = 490

# Concentric geometric rings
concentric_rings = [
    (R_MAX, GOLD_MAIN, 2),
    (R_MAX - 10, BORDER_MED, 1),
    (R_MAX - 40, CARD_BORDER, 1),
    (R_MAX - 75, GOLD_MUTED, 1),
    (R_MAX - 130, BORDER_LIGHT, 1),
    (R_MAX - 190, GOLD_MAIN, 2),
    (R_MAX - 250, BORDER_MED, 1),
    (R_MAX - 310, GOLD_MUTED, 1),
    (R_MAX - 380, BORDER_FAINT, 1),
    (R_MAX - 430, GOLD_LUMINOUS, 2),
    (55, GOLD_MAIN, 2),
    (10, WHITE, -1)
]

for r, col, stroke in concentric_rings:
    if stroke == -1:
        draw.ellipse([CX - r, CY - r, CX + r, CY + r], fill=col)
    else:
        draw.ellipse([CX - r, CY - r, CX + r, CY + r], outline=col, width=stroke)

# 360-Degree Vernier Scale
for deg in range(360):
    rad = math.radians(deg)
    ca, sa = math.cos(rad), math.sin(rad)
    
    if deg % 30 == 0:
        r_in = R_MAX - 32
        w = 2
        col = GOLD_MAIN
        # Degree numerals outside
        nr = R_MAX + 22
        draw.text((CX + nr * ca - 12, CY + nr * sa - 9), f"{deg:03d}°", font=font_mono_micro, fill=GOLD_LUMINOUS)
    elif deg % 10 == 0:
        r_in = R_MAX - 18
        w = 1
        col = BORDER_LIGHT
    elif deg % 5 == 0:
        r_in = R_MAX - 12
        w = 1
        col = BORDER_MED
    else:
        r_in = R_MAX - 6
        w = 1
        col = BORDER_FAINT

    draw.line([(CX + r_in * ca, CY + r_in * sa), (CX + R_MAX * ca, CY + R_MAX * sa)], fill=col, width=w)

# Inscribed Golden Sacred Geometry (Octagram and Dodecagram chords)
def draw_sacred_chords(n, radius, offset_deg, col, width=1):
    pts = []
    for i in range(n):
        ang = math.radians(offset_deg + (i * 360.0 / n))
        pts.append((CX + radius * math.cos(ang), CY + radius * math.sin(ang)))
    for i in range(n):
        draw.line([pts[i], pts[(i + 1) % n]], fill=col, width=width)
        # Inner chords
        skip = n // 3 if n >= 6 else 2
        draw.line([pts[i], pts[(i + skip) % n]], fill=(col[0], col[1], col[2], 80), width=1)

draw_sacred_chords(12, R_MAX - 130, 15, BORDER_MED, 1)
draw_sacred_chords(8, R_MAX - 190, 0, GOLD_MAIN, 1)
draw_sacred_chords(6, R_MAX - 250, 30, GOLD_MUTED, 1)

# The 12-Hour Telemetric Clock Ring (Every 2 hours to prevent crowding)
for h in range(0, 24, 2):
    deg = (h * 15) - 90
    rad = math.radians(deg)
    ca, sa = math.cos(rad), math.sin(rad)
    
    # Tick ray
    draw.line([(CX + 60 * ca, CY + 60 * sa), (CX + (R_MAX - 380) * ca, CY + (R_MAX - 380) * sa)], fill=BORDER_FAINT, width=1)
    
    # Text position
    text_r = R_MAX - 345
    label = f"{h:02d}:00"
    is_hot_window = (10 <= h <= 16)
    col = GOLD_LUMINOUS if is_hot_window else BORDER_MED
    draw.text((CX + text_r * ca - 18, CY + text_r * sa - 8), label, font=font_mono_micro, fill=col)

# Highlighted Turnover Window Arc (11:00 AM = 75° to 15:00 = 135°)
arc_r = R_MAX - 75
arc_box = [CX - arc_r, CY - arc_r, CX + arc_r, CY + arc_r]
draw.arc(arc_box, start=75, end=135, fill=GOLD_MAIN, width=6)
draw.arc([b - 8 for b in arc_box[:2]] + [b + 8 for b in arc_box[2:]], start=75, end=135, fill=EMERALD_LUM, width=2)

# Turnover Callout Annotation with pristine clearance below 090°
callout_rad = math.radians(105)
c_origin_x = CX + (arc_r + 8) * math.cos(callout_rad)
c_origin_y = CY + (arc_r + 8) * math.sin(callout_rad)
c_corner_x = CX + 40
c_corner_y = CY + R_MAX + 45
c_end_x = c_corner_x + 440

draw.line([(c_origin_x, c_origin_y), (c_corner_x, c_corner_y), (c_end_x, c_corner_y)], fill=GOLD_MAIN, width=2)
draw.ellipse([c_origin_x - 4, c_origin_y - 4, c_origin_x + 4, c_origin_y + 4], fill=GOLD_LUMINOUS)
draw.text((c_corner_x + 14, c_corner_y - 24), "PRIMARY RESEEDING INTERVAL // 240 MINUTES", font=font_mono_xs, fill=GOLD_LUMINOUS)
draw.text((c_corner_x + 14, c_corner_y + 8), "30-SUITE EXPEDITION CADENCE: Δt = 8.0 MIN/UNIT", font=font_mono_micro, fill=WHITE_MUTED)

# Center Medallion
draw.line([(CX - 120, CY), (CX + 120, CY)], fill=GOLD_MAIN, width=1)
draw.line([(CX, CY - 120), (CX, CY + 120)], fill=GOLD_MAIN, width=1)
draw.text((CX - 48, CY - 38), "DATUM 3101", font=font_mono_sm, fill=GOLD_MAIN)
draw.text((CX - 40, CY + 20), "EQUILIBRIUM", font=font_mono_micro, fill=WHITE)

# -------------------------------------------------------------
# 5. Middle Register: The 30 Spatial Chamber Matrix (Suite Grid)
# -------------------------------------------------------------
Y_MAT = 1600

draw.text((M_L + 36, Y_MAT), "SPATIAL MATRIX // 30-CHAMBER CARDIOGRAM (DUAL-HORIZON REGISTER)", font=font_mono_sm, fill=GOLD_MAIN)
draw.text((M_R - 440, Y_MAT), "PLANAR CONFIGURATION: LEVEL 01 (101-115) • LEVEL 02 (201-215)", font=font_mono_micro, fill=BORDER_LIGHT)
draw.line([(M_L + 36, Y_MAT + 28), (M_R - 36, Y_MAT + 28)], fill=CARD_BORDER, width=1)

# 2 rows of 15 rooms
BOX_W = 130
BOX_H = 175
GAP_X = 17
GAP_Y = 28
START_X = M_L + 36
START_Y = Y_MAT + 50

# 30 Suites Telemetry
suites = [
    # Floor 1
    ('101', '1Q', 'NW', 'RDY', EMERALD_LUM),
    ('102', '1Q', 'NW', 'DTC', RUBY_LUM),
    ('103', '2Q', 'NW', 'OCC', INDIGO_LUM),
    ('104', '2B', 'NW', 'CLN', AMBER_LUM),
    ('105', 'ST', 'NW', 'RDY', EMERALD_LUM),
    ('106', '1Q', 'WW', 'OCC', INDIGO_LUM),
    ('107', '2Q', 'WW', 'DTC', RUBY_LUM),
    ('108', '2B', 'WW', 'RDY', EMERALD_LUM),
    ('109', '1Q', 'WW', 'OCC', INDIGO_LUM),
    ('110', 'ST', 'WW', 'DND', VIOLET_LUM),
    ('111', '2Q', 'SW', 'OCC', INDIGO_LUM),
    ('112', '1Q', 'SW', 'RDY', EMERALD_LUM),
    ('113', 'AQ', 'SW', 'RDY', EMERALD_LUM),
    ('114', '2B', 'SW', 'OCC', INDIGO_LUM),
    ('115', '1Q', 'SW', 'DTC', RUBY_LUM),
    # Floor 2
    ('201', '1Q', 'NW', 'RDY', EMERALD_LUM),
    ('202', '2Q', 'NW', 'OCC', INDIGO_LUM),
    ('203', '2B', 'NW', 'DTC', RUBY_LUM),
    ('204', '1Q', 'NW', 'CLN', AMBER_LUM),
    ('205', 'ST', 'NW', 'DND', VIOLET_LUM),
    ('206', '2Q', 'WW', 'RDY', EMERALD_LUM),
    ('207', '1Q', 'WW', 'OCC', INDIGO_LUM),
    ('208', '2B', 'WW', 'DTC', RUBY_LUM),
    ('209', 'AQ', 'WW', 'OCC', INDIGO_LUM),
    ('210', 'ST', 'WW', 'RDY', EMERALD_LUM),
    ('211', '1Q', 'SW', 'OCC', INDIGO_LUM),
    ('212', '2Q', 'SW', 'DTC', RUBY_LUM),
    ('213', '2B', 'SW', 'OCC', INDIGO_LUM),
    ('214', '1Q', 'SW', 'DTC', RUBY_LUM),
    ('215', 'ST', 'SW', 'RDY', EMERALD_LUM),
]

for idx, (r_id, r_type, r_wing, r_st, r_col) in enumerate(suites):
    row = idx // 15
    col = idx % 15
    bx = START_X + col * (BOX_W + GAP_X)
    by = START_Y + row * (BOX_H + GAP_Y)

    # Box background & outline
    draw.rectangle([bx, by, bx + BOX_W, by + BOX_H], fill=CARD_BG, outline=CARD_BORDER, width=1)
    
    # Top Status Bar
    draw.rectangle([bx, by, bx + BOX_W, by + 4], fill=r_col)
    
    # Suite Number
    draw.text((bx + 10, by + 12), r_id, font=font_mono_md, fill=WHITE)
    
    # Suite Type & Wing
    draw.text((bx + 10, by + 46), r_type, font=font_mono_xs, fill=GOLD_MAIN)
    draw.text((bx + BOX_W - 32, by + 46), r_wing, font=font_mono_micro, fill=WHITE_MUTED)

    # Architectural Blueprint Module Sketch
    plan_x1, plan_y1 = bx + 10, by + 72
    plan_x2, plan_y2 = bx + BOX_W - 10, by + 128
    draw.rectangle([plan_x1, plan_y1, plan_x2, plan_y2], fill=(10, 14, 21), outline=CARD_BORDER, width=1)
    
    # Architectural elements inside blueprint
    # Bed block(s)
    draw.rectangle([plan_x1 + 8, plan_y1 + 8, plan_x1 + 42, plan_y1 + 44], fill=(20, 26, 38), outline=BORDER_MED, width=1)
    draw.line([(plan_x1 + 8, plan_y1 + 20), (plan_x1 + 42, plan_y1 + 20)], fill=BORDER_LIGHT, width=1) # Pillow line
    if '2' in r_type:
        draw.rectangle([plan_x1 + 52, plan_y1 + 8, plan_x1 + 86, plan_y1 + 44], fill=(20, 26, 38), outline=BORDER_MED, width=1)
        draw.line([(plan_x1 + 52, plan_y1 + 20), (plan_x1 + 86, plan_y1 + 20)], fill=BORDER_LIGHT, width=1)
    # Door swing arc in lower right
    draw.arc([plan_x2 - 28, plan_y2 - 28, plan_x2 + 28, plan_y2 + 28], start=180, end=270, fill=BORDER_LIGHT, width=1)

    # Status Telemetry Pill at bottom
    draw.rectangle([bx + 10, by + 142, bx + BOX_W - 10, by + 164], fill=(9, 12, 18), outline=CARD_BORDER, width=1)
    draw.ellipse([bx + 16, by + 150, bx + 22, by + 156], fill=r_col)
    draw.text((bx + 28, by + 146), r_st, font=font_mono_micro, fill=r_col)
    draw.text((bx + BOX_W - 38, by + 146), f"#{idx+1:02d}", font=font_mono_micro, fill=BORDER_LIGHT)

# -------------------------------------------------------------
# 6. Lower Register: Golden Waveform Dynamics & Harmonic Filament
# -------------------------------------------------------------
Y_WAV = 2120

draw.text((M_L + 36, Y_WAV), "CHRONOMETRIC WAVE KINETICS // CONTINUOUS FLUID OCCUPANCY", font=font_mono_sm, fill=GOLD_MAIN)
draw.text((M_R - 440, Y_WAV), "DYNAMIC HARMONIC MODEL: Ψ(t) = Σ Ak · sin(ωk t + φk) · e^(-λt)", font=font_mono_micro, fill=BORDER_LIGHT)
draw.line([(M_L + 36, Y_WAV + 28), (M_R - 36, Y_WAV + 28)], fill=CARD_BORDER, width=1)

w_top = Y_WAV + 46
w_bottom = Y_WAV + 350
draw.rectangle([M_L + 36, w_top, M_R - 36, w_bottom], fill=(10, 13, 20), outline=CARD_BORDER, width=1)

# Horizontal reference levels
for k in range(1, 6):
    hy = w_top + k * (w_bottom - w_top) // 6
    draw.line([(M_L + 36, hy), (M_R - 36, hy)], fill=(20, 27, 39), width=1)
    draw.text((M_L + 46, hy - 14), f"+{6 - k}.0 σ", font=font_mono_micro, fill=(55, 72, 98))

# Vertical temporal slices
for s_i, hr in enumerate(range(6, 25, 2)):
    vx = M_L + 120 + s_i * ((M_R - M_L - 240) // 9)
    draw.line([(vx, w_top), (vx, w_bottom)], fill=(20, 27, 39), width=1)
    draw.text((vx - 16, w_bottom + 10), f"{hr:02d}:00", font=font_mono_micro, fill=BORDER_LIGHT)

# Multi-layered wave filaments
wave_defs = [
    # (amplitude, freq, phase, color, thickness, label)
    (88, 0.0034, 0.0, GOLD_MAIN, 3, "PRIMARY OCCUPANCY FLUX [ψ₁]"),
    (64, 0.0048, 1.2, GOLD_LUMINOUS, 2, "VACANCY TURNOVER VELOCITY [ψ₂]"),
    (48, 0.0074, 2.7, EMERALD_LUM, 2, "QC CLEANING EXPEDITION [v]"),
    (32, 0.0112, 4.0, RUBY_LUM, 1, "DIRTY ROOM INVENTORY [δ]"),
    (20, 0.0180, 5.2, BORDER_LIGHT, 1, "RESIDUAL TIME SLACK [ε]")
]

for amp, freq, phase, col, width_stroke, label in wave_defs:
    pts = []
    cy = (w_top + w_bottom) // 2
    for x in range(M_L + 36, M_R - 36, 4):
        rel = x - (M_L + 36)
        envelope = math.sin((rel / (M_R - M_L - 72)) * math.pi)
        y = cy - amp * math.sin(rel * freq + phase) * envelope
        pts.append((x, y))
    
    for i in range(len(pts) - 1):
        draw.line([pts[i], pts[i+1]], fill=col, width=width_stroke)

# Wave Legend inside upper right
leg_x = M_R - 380
leg_y = w_top + 22
for idx, (_, _, _, col, _, label) in enumerate(wave_defs):
    ly = leg_y + idx * 24
    draw.line([(leg_x, ly + 6), (leg_x + 30, ly + 6)], fill=col, width=3)
    draw.text((leg_x + 40, ly), label, font=font_mono_micro, fill=WHITE_MUTED)

# -------------------------------------------------------------
# 7. Lower-Middle Ledger: Quantitative Financial Telemetry
# -------------------------------------------------------------
Y_LED = 2580

draw.text((M_L + 36, Y_LED), "QUANTITATIVE LEDGER // CAPITAL PRESERVATION & TURNOVER VELOCITY", font=font_mono_sm, fill=GOLD_MAIN)
draw.line([(M_L + 36, Y_LED + 28), (M_R - 36, Y_LED + 28)], fill=CARD_BORDER, width=1)

metric_cards = [
    ("ANNUAL EARLY CHECK-IN INTAKE", "+$27,375", "100% Retained at Front Desk • $25/Unit Standard", GOLD_MAIN),
    ("OTA COMMISSION DRAIN ELIMINATED", "+$24,883", "Direct Booking Bridge & Merchant Identification", EMERALD_LUM),
    ("LABOR HOURS REDISTRIBUTED", "2,190 HRS", "12 min saved per room turnover • Zero Desk Calls", GOLD_LUMINOUS),
    ("NET ANNUAL OPERATIONAL RETURN", "+$52,258", "Immediate 1-Year Ownership Financial Impact", WHITE)
]

c_w = (M_R - M_L - 72 - 3 * 24) // 4
for c_i, (m_title, m_val, m_desc, m_col) in enumerate(metric_cards):
    c_x = M_L + 36 + c_i * (c_w + 24)
    c_y = Y_LED + 45
    
    draw.rectangle([c_x, c_y, c_x + c_w, c_y + 160], fill=CARD_BG, outline=CARD_BORDER, width=1)
    draw.rectangle([c_x, c_y, c_x + c_w, c_y + 4], fill=m_col)
    
    draw.text((c_x + 16, c_y + 16), m_title, font=font_mono_micro, fill=BORDER_LIGHT)
    draw.text((c_x + 16, c_y + 46), m_val, font=font_sans_metric, fill=m_col)
    draw.text((c_x + 16, c_y + 120), m_desc, font=font_mono_micro, fill=WHITE_MUTED)

# -------------------------------------------------------------
# 8. Bottom Seal, Historical Provenance & Signature Block
# -------------------------------------------------------------
Y_BOT = 2840

draw.line([(M_L + 36, Y_BOT), (M_R - 36, Y_BOT)], fill=GOLD_MAIN, width=2)
draw.line([(M_L + 36, Y_BOT + 6), (M_R - 36, Y_BOT + 6)], fill=CARD_BORDER, width=1)

# Left Column: Provenance
draw.text((M_L + 36, Y_BOT + 24), "ARCHIVAL IDENTIFIER: OC-3101-SAGE // SER. 2026-FINAL", font=font_mono_sm, fill=WHITE)
draw.text((M_L + 36, Y_BOT + 56), "INSTITUTE OF EMPIRICAL HOSPITALITY ARCHITECTURE • CARTOGRAPHIC DIVISION", font=font_mono_micro, fill=WHITE_MUTED)
draw.text((M_L + 36, Y_BOT + 84), "ON-SITE FIELD RECORDING: OYO PROPERTY #90631 • PARC HOTEL RECONSTRUCTION", font=font_mono_micro, fill=BORDER_LIGHT)
draw.text((M_L + 36, Y_BOT + 112), "ALL TELEMETRY TRACED IN SITU UNDER CONTROLLED PHOTOMETRIC OBSERVATION", font=font_mono_micro, fill=(80, 100, 130))

# Center-Right: Authentic Veritas Seal
SEAL_X = M_R - 380
SEAL_Y = Y_BOT + 90
SEAL_R = 64

draw.ellipse([SEAL_X - SEAL_R, SEAL_Y - SEAL_R, SEAL_X + SEAL_R, SEAL_Y + SEAL_R], outline=GOLD_MAIN, width=2)
draw.ellipse([SEAL_X - SEAL_R + 6, SEAL_Y - SEAL_R + 6, SEAL_X + SEAL_R - 6, SEAL_Y + SEAL_R - 6], outline=GOLD_MUTED, width=1)
draw.ellipse([SEAL_X - 18, SEAL_Y - 18, SEAL_X + 18, SEAL_Y + 18], outline=GOLD_LUMINOUS, fill=(12, 16, 24), width=1)

for i in range(12):
    a = math.radians(i * 30)
    sr1 = 22
    sr2 = SEAL_R - 12
    draw.line([
        (SEAL_X + sr1 * math.cos(a), SEAL_Y + sr1 * math.sin(a)),
        (SEAL_X + sr2 * math.cos(a), SEAL_Y + sr2 * math.sin(a))
    ], fill=GOLD_MAIN if i % 3 == 0 else GOLD_MUTED, width=2 if i % 3 == 0 else 1)

draw.text((SEAL_X - 44, SEAL_Y - 8), "VERITAS", font=font_mono_micro, fill=GOLD_LUMINOUS)

# Far-Right: Certified Plate Box
draw.text((M_R - 260, Y_BOT + 24), "CERTIFIED MASTER EXECUTION", font=font_mono_micro, fill=GOLD_MAIN)
draw.text((M_R - 260, Y_BOT + 52), "PLATE NO. 01 / 01 (SOLO)", font=font_mono_sm, fill=WHITE)
draw.text((M_R - 260, Y_BOT + 84), "EDITION: MUSEUM ARCHIVE PROOF", font=font_mono_micro, fill=BORDER_LIGHT)
draw.text((M_R - 260, Y_BOT + 112), "PIGMENT ON HOT-PRESSED CARBON", font=font_mono_micro, fill=WHITE_MUTED)

# Final Save
OUTPUT_DIR = r"C:\Users\roryulloa\.gemini\antigravity\brain\0a1fb3d7-a95a-4abf-845e-a9c288ac4b28"
png_path = os.path.join(OUTPUT_DIR, "obsidian_cadence_canvas.png")
pdf_path = os.path.join(OUTPUT_DIR, "obsidian_cadence_canvas.pdf")

# Convert RGBA to RGB for saving PDF
rgb_img = Image.new("RGB", img.size, BG_BASE)
rgb_img.paste(img, mask=img.split()[3])

rgb_img.save(png_path, "PNG", quality=98)
rgb_img.save(pdf_path, "PDF", resolution=300.0)

print(f"Refined Masterpiece Canvas successfully created:\nPNG: {png_path}\nPDF: {pdf_path}")
