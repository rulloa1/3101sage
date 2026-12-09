import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import logo from '../../assets/oyo-logo-transparent.png';

const sample = [
  ['Name on booking', 'Alex Morgan'],
  ['Confirmation number', 'DEMO-3101'],
  ['Mobile number', '(202) 555-0142'],
  ['Guests staying', '2 adults'],
];

function IntakePreview() {
  const [hasId, setHasId] = useState(false);
  const [complete, setComplete] = useState(false);

  function reset() {
    setHasId(false);
    setComplete(false);
  }

  return (
    <>
      <header className="intake-header">
        <img className="brand-logo" src={logo} alt="OYO" width="175" height="90" />
        <span className="intake-preview-label">Preview · sample data</span>
      </header>

      <div className="intake-plate">
        <h1>Guest registration</h1>
        <span>3101 Sage Rd <small>· Houston Galleria</small></span>
      </div>

      <div className="intake-content">
        <ol className="intake-steps" aria-label="Guest registration steps" role="list">
          <li className="intake-step">
            <h2><span aria-hidden="true">1</span> Booking details</h2>
            <dl className="intake-details">
              {sample.map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
              ))}
            </dl>
          </li>

          <li className="intake-step">
            <h2><span aria-hidden="true">2</span> Photo ID</h2>
            <p>Show the whole front of a government-issued photo ID.</p>
            <div className="intake-document">
              <p role="status">{hasId ? 'Sample ID ready · sample-driver-license.jpg' : 'Front of photo ID'}</p>
              <button className="intake-secondary" disabled={complete} onClick={() => setHasId(!hasId)}>
                {hasId ? 'Remove sample ID' : 'Use sample ID'}
              </button>
            </div>
            <p className="intake-note">Authorized hotel staff review the image. The hotel retains it for up to one year after checkout.</p>
          </li>

          <li className="intake-step">
            <h2><span aria-hidden="true">3</span> Review and complete</h2>
            <p>Confirm the booking details and photo ID before completing registration.</p>
            <ul className="intake-review">
              <li>Booking · Alex Morgan, DEMO-3101</li>
              <li role="status">Photo ID · {hasId ? 'Sample ID ready' : 'Waiting for sample ID'}</li>
            </ul>
            {complete ? (
              <button className="intake-secondary" onClick={reset}>Start over</button>
            ) : (
              <button className="intake-primary" disabled={!hasId} onClick={() => setComplete(true)}>
                Complete sample registration
              </button>
            )}
          </li>
        </ol>

        <section className="intake-handoff" aria-labelledby="handoff-heading">
          <h2 id="handoff-heading">Front desk handoff</h2>
          <p role="status">
            {complete ? 'Sample registration complete. ' : ''}
            For live arrivals, the guest waits by the office door while the front desk reviews their details and management prepares a key.
          </p>
        </section>
      </div>

      <footer className="intake-footer">
        <span>Need help at the door?</span>
        <a href="./">View arrival options</a>
      </footer>
    </>
  );
}

createRoot(document.getElementById('intake-root')).render(<IntakePreview />);
