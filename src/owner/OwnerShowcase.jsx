import React, { useMemo, useState } from 'react';
import { OYO_LISTING_URL, OYO_LOGO, PROPERTY } from '../constants/brand';
import exterior from '../assets/sage-entrance.jpg';
import frontDesk from '../assets/garage-office-parc.jpg';
import suite from '../assets/sage-entrance-corner.jpg';

const FLOW = [
  {
    kicker: '01 · THE REQUEST', title: 'A guest asks. The right team sees it.',
    body: 'A QR request becomes a timestamped task tied to the suite, instead of a note that disappears in a phone call.',
        status: 'New guest request', room: 'Sample room', action: 'Fresh towels', tone: 'sand'
  },
  {
    kicker: '02 · THE TURN', title: 'Housekeeping has the next move.',
    body: 'Room status and the active cleaning timer update across the front desk and housekeeping views as the work moves forward.',
        status: 'Cleaning in progress', room: 'Sample room', action: 'Timer · 08:42', tone: 'amber'
  },
  {
    kicker: '03 · THE RELEASE', title: 'A quality check closes the loop.',
    body: 'The linens, bathroom, and AC / remote checks are recorded before the room returns to the ready list.',
        status: 'Ready for arrival', room: 'Sample room', action: '3 checks complete', tone: 'green'
  }
];

const CAPABILITIES = [
  { icon: 'fa-mobile-screen-button', title: 'Fast room turns', body: 'Live room status, floor filters, and turnover timers give the front desk and housekeeping a shared picture.' },
  { icon: 'fa-clipboard-check', title: 'Quality before ready', body: 'A three-point inspection records linens, bathroom, and AC / remote checks before a room is certified.' },
  { icon: 'fa-language', title: 'Built for the whole shift', body: 'English and Spanish views, guest QR requests, and copy-ready shift reports support the day-to-day handoff.' },
  { icon: 'fa-screwdriver-wrench', title: 'Clear maintenance handoff', body: 'A room issue can be turned into an addressed WhatsApp or SMS draft with the suite and repair details.' }
];

function money(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);
}

export default function OwnerShowcase() {
  const [flowIndex, setFlowIndex] = useState(0);
  const [roomsPerDay, setRoomsPerDay] = useState(3);
  const [fee, setFee] = useState(25);
  const annualScenario = useMemo(() => roomsPerDay * fee * 365, [roomsPerDay, fee]);
  const flow = FLOW[flowIndex];

  return (
    <main className="owner-site">
      <header className="owner-nav">
        <a href="#top" className="owner-logo"><span className="owner-logo-mark"><img src={OYO_LOGO} alt="OYO" /></span><span><b>RoomSync Pro</b><small>3101 SAGE · OPERATIONS</small></span></a>
        <nav aria-label="Showcase navigation"><a href="#workflow">Workflow</a><a href="#value">Value model</a><a href="#owner-view">Owner view</a></nav>
        <a className="owner-nav-cta" href="../app.html">Open the live dashboard <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" /></a>
      </header>

      <section className="owner-hero" id="top" style={{ '--owner-hero': `url(${exterior})` }}>
        <div className="owner-hero-scrim" />
        <div className="owner-hero-content">
          <p className="owner-eyebrow"><span /> A property-specific operations showcase</p>
          <h1>One property.<br /><em>One clear</em> operating picture.</h1>
          <p className="owner-hero-summary">RoomSync Pro connects the front desk, housekeeping, guest requests, and ownership around the work that moves each stay forward.</p>
          <div className="owner-hero-actions"><a className="owner-button owner-button-light" href="#workflow">See the room flow <i className="fa-solid fa-arrow-down" aria-hidden="true" /></a><a className="owner-hero-secondary" href="../app.html">Open operations dashboard <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" /></a></div>
        </div>
        <div className="owner-hero-meta"><span>3101 Sage Road</span><span>Houston, Texas 77056</span><span>OYO property 90631</span></div>
      </section>

      <section className="owner-thesis">
        <p className="owner-eyebrow owner-eyebrow-dark">Made for the actual shift</p>
        <h2>Less chasing status.<br /><em>More confidence</em> at arrival.</h2>
        <p>RoomSync is the operating layer for a smoother stay: the booking remains with OYO, while the property team gets a shared view of room readiness, service requests, and handoffs.</p>
      </section>

      <section className="owner-flow-section" id="workflow">
        <div className="owner-section-head"><div><p className="owner-eyebrow owner-eyebrow-dark">A room, from request to ready</p><h2>See the handoff happen.</h2></div><p>Step through an illustrative demo of how the dashboard keeps a service request and room turn visible to the team.</p></div>
        <div className="owner-flow-layout">
          <div className="owner-flow-steps" role="tablist" aria-label="Room workflow stages">
            {FLOW.map((step, index) => <button type="button" role="tab" aria-selected={flowIndex === index} key={step.kicker} onClick={() => setFlowIndex(index)} className={`owner-flow-step ${flowIndex === index ? 'is-active' : ''}`}><span className="owner-step-number">0{index + 1}</span><span><b>{step.kicker.split(' · ')[1]}</b><small>{index === 0 ? 'Guest QR → team' : index === 1 ? 'Shared live status' : 'QC → ready list'}</small></span><i className="fa-solid fa-arrow-right" aria-hidden="true" /></button>)}
          </div>
          <article className={`owner-flow-card tone-${flow.tone}`} role="tabpanel" aria-live="polite">
            <div className="owner-flow-card-top"><span className="owner-live-dot" /> ROOMSYNC · SHIFT DEMO <span className="owner-demo-badge">ILLUSTRATIVE</span></div>
            <div className="owner-flow-room"><span className="owner-room-icon"><i className={`fa-solid ${flowIndex === 0 ? 'fa-bell-concierge' : flowIndex === 1 ? 'fa-broom' : 'fa-circle-check'}`} aria-hidden="true" /></span><div><small>{flow.room}</small><h3>{flow.status}</h3></div><span className="owner-room-state">{flow.action}</span></div>
            <div className="owner-flow-copy"><p>{flow.kicker}</p><h3>{flow.title}</h3><span>{flow.body}</span></div>
            <div className="owner-flow-progress"><span style={{ width: `${((flowIndex + 1) / FLOW.length) * 100}%` }} /></div>
            <div className="owner-flow-controls"><span>DEMO STEP 0{flowIndex + 1} / 03</span><button type="button" onClick={() => setFlowIndex((flowIndex + 1) % FLOW.length)}>{flowIndex === FLOW.length - 1 ? 'Restart flow' : 'Next handoff'} <i className="fa-solid fa-arrow-right" aria-hidden="true" /></button></div>
          </article>
        </div>
      </section>

      <section className="owner-capabilities">
        <div className="owner-section-head"><div><p className="owner-eyebrow">One connected shift</p><h2>Small actions.<br /><em>Visible outcomes.</em></h2></div><p>Tools match the property's real operating rhythm, from an early arrival to the next shift report.</p></div>
        <div className="owner-capability-grid">{CAPABILITIES.map((capability, index) => <article className="owner-capability" key={capability.title}><span className="owner-capability-number">0{index + 1}</span><i className={`fa-solid ${capability.icon}`} aria-hidden="true" /><h3>{capability.title}</h3><p>{capability.body}</p></article>)}</div>
      </section>

      <section className="owner-value-section" id="value">
        <div className="owner-value-copy"><p className="owner-eyebrow owner-eyebrow-dark">A scenario, not a forecast</p><h2>Make the assumptions visible.</h2><p>Estimate the gross early-arrival fees a property might collect under its own policy. This model uses your inputs and does not subtract labor, taxes, refunds, OYO terms, or unavailable rooms.</p>
          <div className="owner-value-inputs"><label>Chargeable early arrivals per day<input aria-label="Chargeable early arrivals per day" type="number" min="0" max="30" step="1" value={roomsPerDay} onChange={event => setRoomsPerDay(Math.max(0, Math.min(30, Number(event.target.value) || 0)))} /></label><label>Fee per arrival<input aria-label="Fee per arrival" type="number" min="0" max="500" step="5" value={fee} onChange={event => setFee(Math.max(0, Math.min(500, Number(event.target.value) || 0)))} /></label></div>
          <p className="owner-formula">{roomsPerDay} arrivals × {money(fee)} × 365 days</p>
        </div>
        <div className="owner-value-result"><span className="owner-result-label">Illustrative annual gross fees</span><strong>{money(annualScenario)}</strong><p>Scenario math only. Actual fee policy, room availability, collection, and partner terms must be confirmed by ownership before use.</p><a href="../app.html">Review the early check-in workflow <i className="fa-solid fa-arrow-right" aria-hidden="true" /></a></div>
      </section>

      <section className="owner-owner-view" id="owner-view">
        <div className="owner-owner-image"><img src={frontDesk} alt="Front desk at the 3101 Sage property" loading="lazy" /><span>3101 Sage · on-site front desk</span></div>
        <div className="owner-owner-copy"><p className="owner-eyebrow owner-eyebrow-dark">The management view</p><h2>Operational clarity you can walk through.</h2><p>RoomSync brings room status, reservations, guest requests, early check-in entries, cash folios, and shift handoffs into one responsive workspace.</p><ul><li><i className="fa-solid fa-check" />Bilingual front desk and housekeeping views</li><li><i className="fa-solid fa-check" />Timestamped room turns and inspection checks</li><li><i className="fa-solid fa-check" />A demo inventory clearly marked until the owner's room list is loaded</li></ul><div className="owner-owner-actions"><a className="owner-button owner-button-dark" href="../app.html">Open operations dashboard <i className="fa-solid fa-arrow-up-right-from-square" /></a><a className="owner-text-link" href="../stay/">Preview guest page <i className="fa-solid fa-arrow-right" /></a></div></div>
      </section>

      <section className="owner-arrival-band" style={{ '--owner-arrival': `url(${frontDesk})` }}>
        <div><p className="owner-eyebrow">For a guest, the handoff feels simple.</p><h2>Clear directions.<br /><em>A smoother welcome.</em></h2><p>The companion guest page makes the booking handoff, property photos, and arrival information easy to find on a phone.</p><a className="owner-button owner-button-light" href="../stay/">Explore the guest page <i className="fa-solid fa-arrow-right" /></a></div>
        <img className="owner-arrival-detail" src={suite} alt="Gated entrance on Sage Road" loading="lazy" />
      </section>

      <footer className="owner-footer"><a className="owner-logo" href="#top"><span className="owner-logo-mark"><img src={OYO_LOGO} alt="OYO" /></span><span><b>RoomSync Pro</b><small>3101 SAGE · OPERATIONS</small></span></a><p>Operational clarity for 3101 Sage Road.</p><div><a href="../stay/">Guest page</a><a href={OYO_LISTING_URL} target="_blank" rel="noreferrer">OYO property</a><a href={`tel:${PROPERTY.deskPhone.replace(/[^\d+]/g, '')}`}>Front desk</a></div></footer>
    </main>
  );
}
