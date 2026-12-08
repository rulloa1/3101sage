import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import logo from '../../assets/oyo-logo-transparent.png';

const sample = [
  ['Name on booking', 'Alex Morgan'],
  ['Confirmation number', 'DEMO-3101'],
  ['Mobile number', '(202) 555-0142'],
  ['Guests staying', '2 adults'],
];

function IntakePreview() {
  const [step, setStep] = useState(0);
  const [hasId, setHasId] = useState(false);
  const heading = useRef(null);
  const steps = ['Your details', 'Photo ID', 'Review'];

  useEffect(() => {
    if (step > 0) heading.current?.focus();
  }, [step]);

  return (
    <>
      <header className="intake-header">
        <img className="brand-logo" src={logo} alt="OYO" width="175" height="90" />
        <span className="intake-preview-label">Preview · sample data</span>
      </header>
      <div className="intake-plate">
        <strong>3101</strong>
        <span>Sage Rd<br /><small>Houston Galleria</small></span>
      </div>
      <div className="intake-content">
        {step < 3 && (
          <ol className="intake-progress" aria-label="Registration progress">
            {steps.map((label, index) => (
              <li key={label} aria-current={index === step ? 'step' : undefined} data-complete={index < step}>
                <span aria-hidden="true">{index + 1}</span>{label}
              </li>
            ))}
          </ol>
        )}
        {step === 0 && (
          <section aria-labelledby="intake-heading">
            <h1 id="intake-heading" ref={heading} tabIndex="-1">Guest registration</h1>
            <p className="intake-lede">Try registration with a sample booking and photo ID. If you’re here to check in, use the arrival options below to reach the front desk.</p>
            <Details />
            <button className="intake-primary" onClick={() => setStep(1)}>Continue to photo ID</button>
          </section>
        )}
        {step === 1 && (
          <section aria-labelledby="intake-heading">
            <h1 id="intake-heading" ref={heading} tabIndex="-1">Add a photo ID</h1>
            <p className="intake-lede">Use a driver’s license or another government-issued photo ID. Make sure the whole front is visible.</p>
            <div className="intake-document">
              <strong>{hasId ? 'Sample ID ready' : 'Front of photo ID'}</strong>
              <p>{hasId ? 'sample-driver-license.jpg' : 'Use the sample to preview this step.'}</p>
              <button className="intake-secondary" onClick={() => setHasId(!hasId)}>
                {hasId ? 'Remove sample ID' : 'Use sample ID'}
              </button>
            </div>
            <p className="intake-note">Authorized hotel staff review the image. The hotel retains it for up to one year after checkout.</p>
            <button className="intake-primary" disabled={!hasId} onClick={() => setStep(2)}>Review registration</button>
            <button className="intake-back" onClick={() => setStep(0)}>Back to your details</button>
          </section>
        )}
        {step === 2 && (
          <section aria-labelledby="intake-heading">
            <h1 id="intake-heading" ref={heading} tabIndex="-1">Review your registration</h1>
            <Details />
            <p className="intake-note">Photo ID · sample-driver-license.jpg</p>
            <button className="intake-primary" onClick={() => setStep(3)}>Complete sample registration</button>
            <button className="intake-back" onClick={() => setStep(1)}>Back to photo ID</button>
          </section>
        )}
        {step === 3 && (
          <section aria-labelledby="intake-heading">
            <h1 id="intake-heading" ref={heading} tabIndex="-1">Registration preview complete</h1>
            <p className="intake-lede">Live arrivals would wait by the office door while the front desk reviews their details and management prepares a key.</p>
            <button className="intake-secondary" onClick={() => { setHasId(false); setStep(0); }}>Start over</button>
          </section>
        )}
      </div>
      <footer className="intake-footer">
        <span>Need help at the door?</span>
        <a href="./">View arrival options</a>
      </footer>
    </>
  );
}

function Details() {
  return (
    <dl className="intake-details">
      {sample.map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  );
}

createRoot(document.getElementById('intake-root')).render(<IntakePreview />);
