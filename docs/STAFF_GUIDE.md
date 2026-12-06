# RoomSync Pro — Staff Guidebook

**For Front Office & Housekeeping · 3101 Sage Rd, Houston, TX 77056**

This is the day-to-day guide to RoomSync Pro, the operations dashboard used to run
Front Desk and Housekeeping at this property. No login, no install — open it on
any phone, tablet, or front-desk computer and it stays in sync with every other
device in real time.

**Live app:** https://rulloa1.github.io/3101sage/

---

## 1. Getting Started

### Opening the app
Open the link above on any device with a browser. Bookmark it on the front-desk
PC and on each housekeeper's phone home screen.

### The sidebar
Down the left side are the sections you'll use:

| Section | Who uses it | What it's for |
|---|---|---|
| **Front Desk** | Front office | Room status board, check-in/checkout, suite filters |
| **Housekeeping** | Housekeeping | Turnover board, staff assignment, QC inspection |
| **Reservations** | Front office | Direct bookings (not through OYO) |
| **Messages** | Front office | WhatsApp conversations with guests/handyman (once connected — see note at the end) |
| **Cash & Folios** | Front office | Guest charges, payments, cash drawer |
| **Property Audit** | Management | Brand/revenue report, not a daily-use screen |

### Language toggle
The **EN / ES** button in the top bar switches the entire app between English
and Spanish instantly — useful for mixed-language housekeeping teams. It
remembers nothing between devices; each device keeps its own choice.

### Light / dark toggle
The sun/moon icon next to the language toggle switches the whole app's color
theme. Either works the same — pick whichever is easier to read in your light
conditions (dark is easier on the eyes at the front desk at night; light reads
better in bright daylight).

### The sync status dot
Top bar, next to the search box. **Green = live** — every change you make
appears on every other open device within a second or two. **Amber = reconnecting**
— the app still works, but changes may take a moment to reach other devices
once the connection returns. You never lose data; it's all saved locally on
your device too.

---

## 2. Reading a Room's Status

Every suite is always in exactly one of these states. Both Front Desk and
Housekeeping use the same colors, so a room reads the same way no matter which
screen you're looking at it from.

| Color | Status | Meaning |
|---|---|---|
| 🔴 Rose | **Dirty** | Guest checked out (or never cleaned) — needs housekeeping |
| 🟡 Amber | **Cleaning / In Progress** | A housekeeper has started the room |
| 🟢 Emerald | **Clean / Ready / Inspected & Ready** | Passed inspection — sellable to the next guest |
| 🔵 Blue | **Occupied** | A guest is currently staying in the room |
| 🟣 Purple | **DND** | Do Not Disturb — guest has asked not to be interrupted |
| 🟠 Orange/Violet | **Maintenance** | Out of service, something needs repair |

---

## 3. Front Office Guide

### Daily flow at a glance
1. Check the **status tiles** at the top of Front Desk for the day's shape: how
   many rooms are dirty, cleaning, ready, occupied, or need maintenance.
2. Click any tile to filter the room board to just that status.
3. Use **Walk-In Ready** to instantly show only rooms that are Clean and ready
   to sell — the fastest way to answer "do we have anything right now?"

### Checking a walk-in guest in
There's no single "check in" button for a walk-in — check-in means putting a
guest in a ready room:
1. Find a **Clean** room (use **Walk-In Ready** to filter).
2. Click the room's **edit** (pencil/sliders) icon, set status to **Occupied**,
   and add the guest's name in the notes field. Save.
3. If it's a **reservation** you already created (see Section 5), open
   **Reservations** and press **Check In** on that guest instead — it fills in
   the room and guest name for you automatically.

### Collecting an Early Check-In fee
If a guest arrives before the 3:00 PM check-in time and you want to collect the
early-arrival fee:
1. Click **Early Check-In** (sidebar, under Property Tools).
2. Pick the ready room, choose the fee tier ($25 standard / $35 priority),
   enter the guest's name.
3. Confirm. This automatically occupies the room, logs the fee for the Shift
   Report, and posts it to Cash & Folios as cash already collected — you don't
   need to enter it again anywhere else.

### Checking a guest out
On the room's card in **Front Desk**, press **Check Out**, confirm the guest
name if asked, and the room flips straight to **Dirty** and is logged in
**Today's Checkouts** for Housekeeping to see. If that guest had a direct
reservation open, it closes automatically too — nothing else to do.

### Reporting a maintenance issue / calling the handyman
1. Open the room's **edit** icon.
2. Describe the issue in the notes box (there are quick-tap chips for common
   ones: AC Issue, Extra Towels, VIP, etc.).
3. Press **WhatsApp Handyman** (or **SMS Dispatch**). The first time, you'll be
   asked to save the handyman's WhatsApp number — after that it's remembered on
   that device. This opens WhatsApp with the room number, type, floor, and
   issue already filled in — just hit send.
4. The room is automatically marked **Maintenance** so it won't get sold by
   accident.

### Keycard & Wi-Fi slip
**Keycard Slip** (sidebar) generates a printable slip with the Wi-Fi login,
checkout time, and the direct-booking discount pitch — hand it to every
checking-in guest, or print a stack ahead of a busy day.

### Cash & Folios
Each suite keeps its own running tab:
- **Add Charge** — post something the guest owes (extra night, damage, etc.).
- **Add Payment** — record cash or card received. Cash automatically goes into
  that suite's "envelope."
- **Drop cash to safe** — closes out all open cash envelopes into one stamped
  batch once you've physically moved the cash to the safe, so the batch can be
  counted against the report.
- The **guest statement** (link/QR from a folio) is a read-only page you can
  text or show a guest — it never exposes other suites' balances.

### Reservations (direct bookings)
This tracks bookings the property takes itself — phone, walk-up, or repeat
guests — **separately from OYO**, so direct business is never lost in the OYO
channel. Each booking shows which **source** it came from (Direct vs. OYO).
- **New Reservation** — guest name, room (or leave unassigned until arrival
  day), dates, rate.
- The page groups bookings into **Arriving Today**, **Departing Today**, **In
  House**, and **Upcoming** automatically — nothing to sort by hand.
- **Check In** / **Check Out** on a reservation does the same thing as doing it
  from Front Desk — it's the same room, just reached from a different list.
- **On-call manager**: if nobody is at the desk when a guest arrives, a guest
  can be marked "waiting for key," which timestamps their arrival and lets you
  text the on-call manager directly, with an ETA, right from that reservation.

### Messages (WhatsApp)
A real two-way WhatsApp inbox lives in this tab — guest and handyman messages
arrive here live and you can reply without leaving the dashboard. **This needs
a one-time technical setup by the property owner/admin before it's active** —
until then this tab will say "WhatsApp bridge not connected yet," which is
expected and not a bug.

### Shift Report
**Shift Report** (sidebar or right-side Quick Actions) builds a timestamped
summary of the shift — room counts, checkouts, early-check-in revenue, cash
collected — formatted to paste straight into a WhatsApp message or email to
management. One click to copy.

---

## 4. Housekeeping Guide

### Daily flow at a glance
1. Open **Housekeeping**. The top bar shows **Shift Progress** — how many of
   today's suites are already serviced.
2. Filter by **Floor** or by **Cleaning Priority** (Priority Queue puts the
   most urgent rooms first: in-progress, then dirty, then everything else).
3. Each room card shows its status, which staff member it's assigned to, and
   one clear next action button.

### Working a room
The button on each card always tells you the one next step:
- **Dirty** → press **Start Cleaning**. The room flips to In Progress and the
  turnover timer starts.
- **In Progress** → press **Request Inspection** when the room is done. This
  **always opens the 3-point QC checklist** — a room can never be marked Ready
  without it.
- **Inspected & Ready / Occupied / Maintenance** → **View Details** opens the
  full editor if you need to add a note or change something.
- **DND** → **Snooze / Skip**, check back later.

### The 3-point QC inspection — why it's mandatory
Before any room can be marked ready, all three boxes must be checked:
1. **Fresh bedding & linens** — crisp, taut, no hair or stains.
2. **Bathroom sanitized & restocked** — streak-free mirror, sanitized toilet,
   fresh towels.
3. **Thermostat & amenities** — AC tested and set to 70°F, TV remote sanitized.

This isn't paperwork for its own sake — it's the property's main defense
against cleanliness complaints and the single biggest lever on the OTA star
rating. **There's no way to skip it**, by design.

### Staff assignment
Tap the **Staff: name** line on any room card to cycle to the next staff
member (or to "Unassigned"). **Assign All Staff** (Quick Actions) fills in
every unassigned room at once at the start of a shift.

### Quick Actions panel
- **Assign All Staff** — bulk-assign everyone not yet assigned.
- **Request Inspector** — jumps straight to QC on the next room that's ready
  for inspection.
- **Report Maintenance** — opens the editor on the next room already flagged
  maintenance/DND, so you can add detail or re-dispatch the handyman.

### Guest request QR flyers
**Housekeeping Request Flyers** (sidebar, Property Tools) prints one bilingual
QR flyer per suite. A guest scans it with their phone — no app, no login — and
picks a request (fresh towels, extra pillows, please clean now, do-not-
disturb, or a maintenance issue). It lands on your dashboard as a live
notification and gets attached to that room's notes automatically, the same
instant it's submitted.

---

## 5. Quick Reference Cheat Sheet

| I need to... | Where |
|---|---|
| See which rooms are ready right now | Front Desk → **Walk-In Ready** |
| Put a guest in a room | Front Desk → edit room → Occupied, or Reservations → Check In |
| Collect an early arrival fee | Sidebar → **Early Check-In** |
| Check a guest out | Room card → **Check Out** |
| Call the handyman | Room → edit → **WhatsApp Handyman** |
| Print a Wi-Fi/keycard slip | Sidebar → **Keycard Slip** |
| Post a charge or payment | **Cash & Folios** |
| Track a direct (non-OYO) booking | **Reservations** → New Reservation |
| Start cleaning a room | Housekeeping → **Start Cleaning** |
| Certify a room clean | Housekeeping → **Request Inspection** → complete 3-point checklist |
| Reassign a housekeeper | Housekeeping → tap the **Staff:** line on the room card |
| Let a guest request towels/cleaning themselves | Sidebar → **Housekeeping Request Flyers** |
| Send the shift summary to management | Sidebar → **Shift Report** |

---

## 6. Troubleshooting

- **"Reconnecting" instead of "Live"**: the app lost its connection to the
  cloud sync. Everything still works and saves locally — it'll reconnect on
  its own, or tap the sync icon to force a retry.
- **A number looks different on another device**: give the sync a few
  seconds, or tap the sync icon on either device.
- **Housekeeping Request Flyers' QR codes don't work / "not connected"**: the
  WhatsApp inbox and guest-request pages both need a one-time setup by the
  property's technical admin — ask them if something looks disconnected.
- **I don't see a room I expect**: check the floor/wing filters at the top
  aren't narrowed down — press **Reset Filters** or **All Floors**.

---

*This guide reflects RoomSync Pro as configured for 3101 Sage Rd. If a button
or screen looks different from what's described here, the app may have been
updated since this was written — ask your manager for the current version.*
