# OYO Guest-Facing and Technology-Driven Operating Practices (pricing, tech, distribution, quality/safety, customer service)

Research date: 2026-12-07. Note: OYO's parent (Oravel Stays) is now referred to as PRISM in some 2026 coverage (e.g., SFGATE, Aug 2026, calls PRISM "the parent company of OYO") — [SFGATE](https://www.sfgate.com/travel/article/vegas-oyo-hotel-expedia-listings-22390471.php).

## 1. Pricing and revenue management (dynamic pricing, centralized rate control, discounting, OYO Wizard, coupons)

### Takeaway
OYO positions revenue management as a core service: proprietary engines price partner hotels dynamically based on local competition and demand, with owners given only bounded override tools (e.g., adjust "within a specified range"). Discount programs (Discover OYO, Flash Sales) and the paid OYO Wizard loyalty program drive demand; critics (NYT 2020, FHRAI) say OYO's pricing power and fees squeezed hotel owners.

### Cited Findings
- Sept 21, 2020 (UK/Europe press release): "Advanced in-house technology enables OYO to dynamically price its hotels based on local competition and demand patterns," and "complete content management from OYO" for visibility across online booking channels; revenue management described as "one of the core capabilities OYO offers" — [Hospitality Net](https://www.hospitalitynet.org/news/4100726/oyo-introduces-new-revenue-management-technology)
- Smart Pricing Manager (in the OYO OS owner app) lets partners "adjust their room prices instantly upwards or downwards within a specified range," working alongside OYO's "dynamic pricing and competitive pricing intelligence engines"; rolled out automatically across the portfolio at no cost to owners — [Hospitality Net](https://www.hospitalitynet.org/news/4100726/oyo-introduces-new-revenue-management-technology)
- Cancellation Prediction Engine: estimates per-booking probability of no-show using booking characteristics, customer profiles and property history, and syncs with OYO's inventory system to "automatically open rooms" (i.e., overbook) based on predicted no-shows and close rooms if overbooking risk rises; trials in London (Earl's Court, Shepherd's Bush, Finchley) reportedly raised occupancy 5–19% — [Hospitality Net](https://www.hospitalitynet.org/news/4100726/oyo-introduces-new-revenue-management-technology)
- IPO DRHP (Sept 2021; addendum Nov 2022) lists pricing/discount products: OYO Tariff Manager (captures last-mile owner pricing inputs), Discover OYO (discounted rates for new customers), Flash Sales (optimize unused inventory), OTA Powerplay (boost OTA sales) — [Tales of SS summary of DRHP](https://talesofss.com/oyo-ipo-drhp-insights/); primary DRHP at [SEBI](https://www.sebi.gov.in/filings/public-issues/oct-2021/oravel-stays-limited_53084.html)
- OYO Wizard is OYO's customer loyalty program; per DRHP, in FY2021 booked nights per customer for paid Wizard members in India were 1.5x non-members — [Tales of SS (DRHP)](https://talesofss.com/oyo-ipo-drhp-insights/)
- "Invite & Earn" referral program gives OYO credits to existing customers for referring new bookers — [Tales of SS (DRHP)](https://talesofss.com/oyo-ipo-drhp-insights/)
- DRHP: 99.9% of storefronts have no minimum-guarantee or fixed pay-out contracts (asset-light, revenue-share model) — [Tales of SS (DRHP)](https://talesofss.com/oyo-ipo-drhp-insights/)
- Criticism (NYT, Jan 2, 2020, as summarized): OYO "included extra fees and refused to pay hotels the full amounts of money they were allegedly owed," allegedly to force renegotiated contracts — [Law Street Media summarizing NYT](https://lawstreetmedia.com/news/tech/softbanks-oyos-business-practices-questioned/?amp=1); original [NYT](https://www.nytimes.com/2020/01/02/technology/oyo-softbank-india.html)
- FHRAI's Pradeep Shetty (Oct 2022): "Oyo especially is responsible for the systemic depredation of the budget segment hotel business and its market as a means to achieve a notional billion-dollar valuation" — [Inc42](https://inc42.com/buzz/cci-slaps-inr-392-cr-fines-on-makemytrip-goibibo-oyo-for-unfair-business-practices/)
- CCI (Oct 2022) found that "deep discounts, coupled with parity conditions" reinforced MMT-Go's dominance (relevant to OTA-side discounting of OYO inventory) — [Inc42](https://inc42.com/buzz/cci-slaps-inr-392-cr-fines-on-makemytrip-goibibo-oyo-for-unfair-business-practices/)

### Inferences
- The "within a specified range" design implies OYO's algorithm sets the base price and guardrails; owners have bounded, not full, rate control.
- The Cancellation Prediction Engine is an explicit algorithmic overbooking mechanism, which plausibly links to the denied-check-in complaints documented in Section 4 (not proven causally by any source found).

### Gaps
- No current (2025–2026) detail found on OYO Wizard tiers/fees or coupon mechanics; no OYO engineering-blog primary source retrieved on pricing algorithms.
- No independent data on how often OYO overrides owner prices or on commission/revenue-share percentages.

## 2. Technology stack/products (OYO OS, Co-OYO, PMS, check-in, data/AI) and control balance

### Takeaway
OYO describes itself in its DRHP as a technology platform, not a hotel chain, with 40+ products bundled into two owner ("Patron") apps, Co-OYO and OYO OS. The stack centralizes pricing, inventory, distribution and content in OYO's hands, while giving owners dashboards and limited levers.

### Cited Findings
- DRHP: OYO's "full-stack technology suite integrates more than 40 products and services across digital sign-up and onboarding, revenue management, daily business management, and D2C stacks" into two flagship Patron apps, Co-OYO and OYO OS — [Tales of SS (DRHP)](https://talesofss.com/oyo-ipo-drhp-insights/)
- OYO 360: fully digital self-sign-up letting owners list a property "in under 30 minutes"; OYO Saathi reseller model accounted for 25.9% of storefronts onboarded in India in June 2021 — [Tales of SS (DRHP)](https://talesofss.com/oyo-ipo-drhp-insights/)
- OYO B (corporate booking) and Super Agent portals for corporates and travel agents — [Tales of SS (DRHP)](https://talesofss.com/oyo-ipo-drhp-insights/)
- OYO's About page: "157K+ storefronts are using our tech globally"; app history includes OYO Lite and passing 100 million downloads — [OYO About](https://www.oyorooms.com/about/)
- Inventory management system automatically opens/closes rooms based on ML no-show predictions; OYO OS owner app hosts Smart Pricing Manager (2020) — [Hospitality Net](https://www.hospitalitynet.org/news/4100726/oyo-introduces-new-revenue-management-technology)
- Updated DRHP filed in 2026 for a Rs 6,650 crore IPO; reported revenue from operations Rs 6,941 crore (period surpassing full-year FY25's Rs 6,259 crore) — [Economic Times](https://m.economictimes.com/tech/startups/oyo-parent-files-updated-drhp-for-rs-6650-crore-ipo-key-things-to-know/articleshow/132084687.cms) (snippet only; not fully read)

### Inferences
- Control asymmetry: OYO owns pricing engines, inventory opening/closing, OTA content and channel management; owners provide "last-mile inputs" (Tariff Manager) and bounded price adjustments.

### Gaps
- Could not retrieve OYO engineering blog posts on AI/data usage, automated/digital check-in, or the PMS architecture; no independent audit of owner-side control. Details of the 2026 updated DRHP's tech section not reviewed.

## 3. Distribution and marketing (app vs OTAs, MMT/Goibibo dispute, branding, listing accuracy)

### Takeaway
OYO sells through its own app/website plus OTAs. Its exclusive-style deal with MakeMyTrip-Goibibo led to a CCI penalty of Rs 168.88 crore on OYO (Oct 2022). Listing accuracy has drawn criticism from the NYT's 2020 investigation (fake/unavailable listings) to an Aug 2026 Expedia/Booking.com probe of the OYO Las Vegas hotel listed under other names.

### Cited Findings
- Oct 19, 2022: CCI fined MMT-Goibibo Rs 223.48 crore and OYO Rs 168.88 crore; OYO was fined for its "anti-competitive arrangement" with MMT-Go under which the OTA delisted OYO competitors (Treebo, FabHotels) in 2018; CCI found MMT "accorded preferential treatment to OYO," denying market access to others — [Inc42](https://inc42.com/buzz/cci-slaps-inr-392-cr-fines-on-makemytrip-goibibo-oyo-for-unfair-business-practices/); [PIB release](https://pib.gov.in/PressReleasePage.aspx?PRID=1869330)
- Case originated with FHRAI complaint (Case No. 14 of 2019); CCI ordered investigation on 28.10.2019 — [CaseMine](https://www.casemine.com/judgement/in/61325c709fca190daaa3f933); FabHotels was later allowed to join the probe — [Inc42](https://inc42.com/buzz/fabhotels-allowed-to-join-cci-probe-against-go-mmt-oyo/)
- OYO response (Oct 2022): "Most OYO customers book directly through our app, website and other channels in India. We continue to work with all OTAs as distribution partners." — [Inc42](https://inc42.com/buzz/cci-slaps-inr-392-cr-fines-on-makemytrip-goibibo-oyo-for-unfair-business-practices/)
- DRHP lists OTA strategic partnerships, OYO Wizard, and referral as customer acquisition channels; same-day bookings rose from 59.5% (FY2020) to 69.5% (FY2021); significant share of bookings are same-city — [Tales of SS (DRHP)](https://talesofss.com/oyo-ipo-drhp-insights/)
- Advertising and sales promotion cost reportedly fell from INR 10,000 million (FY2020) to INR 1,400 million (FY2022) — [Tales of SS (DRHP)](https://talesofss.com/oyo-ipo-drhp-insights/)
- NYT (Jan 2, 2020): employees said managers asked them to briefly insert unavailable properties (lacking AC, water heaters or electricity) into listings "complete with fake photographs — to help impress investors"; OYO allegedly listed rooms from hotels that had left OYO, unlicensed hotels or guesthouses, some shown as "sold out" to entice hotels back — [Law Street Media summarizing NYT](https://lawstreetmedia.com/news/tech/softbanks-oyos-business-practices-questioned/?amp=1); [OfficeChai](https://officechai.com/startups/oyo-rooms-created-fake-hotel-listings-impress-investors-alleges-new-york-times-report/); OYO responded publicly (video) — [WSJ](https://www.wsj.com/video/oyo-hotels-responds-to-reports-it-showed-fake-rooms-to-investors/B7C93E41-E2ED-48CA-8511-5CED7ADB9CCE)
- NYT also reported OYO sometimes offered free accommodation to police/officials to avoid raids on unlicensed hotels — [Law Street Media](https://lawstreetmedia.com/news/tech/softbanks-oyos-business-practices-questioned/?amp=1)
- Aug 16, 2026: Expedia and Booking.com probed listings "Palette" and "Collection O" that shared the OYO Hotel & Casino Las Vegas address and used altered images of it; PRISM said it was reviewing and had suspended the listings; the hotel has poor guest reviews (dirty rooms, broken elevators) — [SFGATE](https://www.sfgate.com/travel/article/vegas-oyo-hotel-expedia-listings-22390471.php); [The Independent](https://www.the-independent.com/travel/news-and-advice/las-vegas-hotel-oyo-investigation-deceptive-listings-b3034542.html)

### Inferences
- OYO's claim that "most" Indian customers book direct is self-reported; no independent split was found.

### Gaps
- No verified current % of bookings via OYO app vs OTAs. Status of OYO's appeal of the CCI order (NCLAT) not verified in this research. No sources retrieved on signage/brand-standardization rules (e.g., "Townhouse," "Collection O," "Capital O" sub-brands) beyond the Vegas listing.

## 4. Quality and safety (audits, check-in guarantees, refused check-ins, couples policy, ID, consumer courts, data breaches)

### Takeaway
Indian consumer commissions repeatedly hold OYO jointly liable with partner hotels for denying check-in on confirmed, prepaid bookings (multiple orders reported in 2026). OYO introduced a Meerut relationship-proof check-in rule from January 2025. A 2025 cyberattack hit the OYO-branded Las Vegas hotel.

### Cited Findings
- Jan 2025: OYO introduced a check-in policy in Meerut (UP) requiring all couples to show valid proof of relationship at check-in, including for online bookings, effectively barring unmarried couples at partner hotels, with partner hotels given discretion; reports said it could expand to other cities — [Times of India](https://timesofindia.indiatimes.com/technology/tech-news/oyo-launches-new-check-in-policy-starting-january-2025-unmarried-couples-will-no-longer-be-/articleshow/116988182.cms); [NDTV](https://www.ndtv.com/india-news/unmarried-couples-wont-be-allowed-in-these-oyo-hotels-of-meerut-7403149)
- NYT (2020): Oyo hotels "are popular with unmarried couples"; staff at company-run properties allegedly kept guests checked in after departure and resold rooms for cash; OYO conducted surprise raids on properties — [Law Street Media](https://lawstreetmedia.com/news/tech/softbanks-oyos-business-practices-questioned/?amp=1)
- NYT (2020): ~80% of employees had been with OYO under a year (training concerns) — [Law Street Media](https://lawstreetmedia.com/news/tech/softbanks-oyos-business-practices-questioned/?amp=1)
- June 17, 2026: Ludhiana District Consumer Commission ordered OYO and a Delhi hotel (Yatri/"Yatari" Palace) to pay Rs 10,000 after a guest with a confirmed booking (Jan 17–18, 2023) was refused check-in and slept in his car; held unfair trade practice and deficiency in service — [Indian Express](https://indianexpress.com/article/legal-news/night-in-car-hotel-denies-confirmed-booking-man-awarded-rs-10000-10744020/); [Tribune](https://www.tribuneindia.com/news/ludhiana/ludhiana-consumer-court-holds-oyo-delhi-hotel-guilty-for-denying-room-despite-confirmed-booking/)
- July 2026: Thiruvananthapuram District Commission held OYO Hotels and Homes and a Puducherry OYO-listed hotel jointly liable after the manager demanded Rs 800 extra on a prepaid Rs 414 booking and refused check-in; ordered refund plus compensation/costs (~Rs 8,400 total) — [LiveLaw, Jul 16, 2026](https://www.livelaw.in/consumer-cases/confirmed-booking-no-check-in-consumer-commission-holds-oyo-liable-for-deficiency-in-service-541587); [Indian Express, Jul 21, 2026](https://indianexpress.com/article/legal-news/oyo-hotels-and-homes-rs-800-guest-gets-rs-8000-in-compensation-10796463/)
- Haridwar Consumer Commission held OYO liable for deficiency in service over a denied confirmed booking, ordering ~Rs 25,029 compensation (reported Sept 2026) — [SupremeToday](https://supremetoday.ai/haridwar-consumer-commission-holds-oyo-liable-for-deficiency-in-service-over-denied-hotel-booking-20260901061) (snippet only)
- Counterexample: in Dinakar Surimilla v. Oyo Rooms, a district commission found no deficiency and rejected a refund claim because booking terms were followed — [CaseMine](https://www.casemine.com/judgement/in/6a1a39be98af093b66d3739a) (snippet only)
- Data breach: OYO Hotel & Casino Las Vegas suffered an external hacking incident Jan 8–11, 2025 exposing personal information of 4,700+ people; disclosed Sept 18, 2025 via Maine AG filings — [KLAS 8 News Now, Oct 2025](https://www.8newsnow.com/news/local-news/hotel-and-casino-near-las-vegas-strip-suffers-data-breach-documents-say/)

### Inferences
- The recurring pattern in consumer orders is OYO's platform liability: commissions reject the argument that OYO is merely an intermediary when partner hotels refuse confirmed bookings.

### Gaps
- No primary source found for OYO's current "check-in guarantee" terms, property audit frequency, or local-ID rejection policy. No India-side OYO platform data breach confirmed in this research (only the Las Vegas property breach). No NCDRC (national-level) OYO order retrieved.

## 5. Customer service, refunds, and ratings trends

### Takeaway
Aggregate ratings are middling: Trustpilot shows 3/5 on ~2,540 reviews, with complaints concentrated on hard-to-reach support, slow refunds and property maintenance.

### Cited Findings
- Trustpilot (accessed Dec 2026): OYO Rooms TrustScore 3/5 ("Average") from 2,540 reviews; praise for easy booking; complaints about unreliable customer service, long refund delays, cancellation difficulties, maintenance and cleanliness — [Trustpilot](https://www.trustpilot.com/review/oyorooms.com)
- Consumer orders (2026) feature refund orders after denied check-ins, indicating refunds often obtained only through litigation in those cases — [Indian Express](https://indianexpress.com/article/legal-news/oyo-hotels-and-homes-rs-800-guest-gets-rs-8000-in-compensation-10796463/); [Indian Express](https://indianexpress.com/article/legal-news/night-in-car-hotel-denies-confirmed-booking-man-awarded-rs-10000-10744020/)
- OYO Las Vegas property has a low Expedia rating with complaints about dirty rooms and broken elevators — [SFGATE](https://www.sfgate.com/travel/article/vegas-oyo-hotel-expedia-listings-22390471.php)

### Inferences
- Trustpilot sample is small relative to OYO's user base and skews to complainants; treat as directional.

### Gaps
- Google Play / Apple App Store rating aggregates and trends were not retrieved. No official OYO refund SLA or customer-support metrics found.
