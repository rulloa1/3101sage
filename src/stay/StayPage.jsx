import React, { useMemo, useState } from 'react';
import { OYO_LISTING_URL, OYO_LOGO, PROPERTY } from '../constants/brand';
import exterior from '../assets/sage-entrance.jpg';
import suite from '../assets/sage-entrance-corner.jpg';
import pool from '../assets/front-desk-interior.jpg';
import garage from '../assets/garage-drive-in.jpg';

const COPY = {
  en: {
    eyebrow: 'HOUSTON · GALLERIA', headline: 'A little closer to everything.',
    intro: 'Make 3101 Sage your starting point for a Houston stay. Choose your dates here, then confirm current rates and availability with OYO.',
    checkIn: 'Check-in', checkOut: 'Check-out', guests: 'Guests', guest: 'guest', guestsPlural: 'guests',
    book: 'Check availability on OYO', secure: 'Rates and reservations are confirmed securely on OYO.',
    property: 'A Houston address with room to settle in.',
    propertyDesc: 'Find us at 3101 Sage Road, at the corner of Sage & Richmond near the Galleria. Browse the property, plan your dates, and review the latest stay details before you book.',
    gallery: 'A first look', galleryDesc: 'Property photos. Confirm current amenities and policies on OYO before booking.',
    location: 'In the heart of Houston’s Galleria area', locationDesc: '3101 Sage Road at Sage & Richmond · Houston, Texas 77056',
    arrival: 'A clearer arrival starts before the drive.', arrivalDesc: 'Your reservation and current property details live on OYO. Keep your confirmation handy, and contact the front desk if you need help finding the entrance.',
    directions: 'Open directions', call: 'Call the front desk',
    details: 'Stay details', checkinTime: 'Check-in from 3:00 PM', checkoutTime: 'Check-out by 11:00 AM',
    selectDates: 'Select dates to see your trip summary.', night: 'night', nights: 'nights',
    bookingNote: 'Your selections stay on this device while you review them. OYO will ask you to confirm your trip details during booking.',
    navProperty: 'The property', navPhotos: 'Photos', navFind: 'Find us', bookStay: 'Book a stay', explore: 'Explore the property',
    plan: 'Plan your stay', datesHeadline: 'Your dates, your pace.', galleryEyebrow: 'A first look',
    photoExterior: 'The property on Sage Road', photoSuite: 'Gated entrance on Sage Road', photoPool: 'Front desk', photoGarage: 'Garage entrance',
    footer: 'OYO Hotel & Apartments Houston Galleria · 3101 Sage Road at Sage & Richmond · Houston, Texas', managed: 'Rates, availability, and reservations are managed by OYO.',
    language: 'Español'
  },
  es: {
    eyebrow: 'HOUSTON · GALLERIA', headline: 'Más cerca de todo.',
    intro: 'Haz de 3101 Sage tu punto de partida en Houston. Elige tus fechas aquí y confirma las tarifas y disponibilidad actuales con OYO.',
    checkIn: 'Entrada', checkOut: 'Salida', guests: 'Huéspedes', guest: 'huésped', guestsPlural: 'huéspedes',
    book: 'Consultar disponibilidad en OYO', secure: 'Las tarifas y reservaciones se confirman de forma segura en OYO.',
    property: 'Una dirección en Houston para instalarte.',
    propertyDesc: 'Estamos en 3101 Sage Road, en la esquina de Sage y Richmond, cerca de Galleria. Conoce la propiedad, planea tus fechas y revisa los detalles antes de reservar.',
    gallery: 'Un primer vistazo', galleryDesc: 'Fotos de la propiedad. Confirma los servicios y políticas actuales en OYO antes de reservar.',
    location: 'En el corazón de la zona Galleria de Houston', locationDesc: '3101 Sage Road, esquina Sage y Richmond · Houston, Texas 77056',
    arrival: 'Una llegada clara comienza antes del camino.', arrivalDesc: 'Tu reservación y los detalles actuales de la propiedad están en OYO. Ten tu confirmación a mano y llama a recepción si necesitas ayuda para encontrar la entrada.',
    directions: 'Abrir indicaciones', call: 'Llamar a recepción',
    details: 'Detalles de la estadía', checkinTime: 'Entrada desde las 3:00 p. m.', checkoutTime: 'Salida antes de las 11:00 a. m.',
    selectDates: 'Elige fechas para ver el resumen de tu viaje.', night: 'noche', nights: 'noches',
    bookingNote: 'Tus selecciones permanecen en este dispositivo mientras las revisas. OYO te pedirá confirmar los detalles durante la reservación.',
    navProperty: 'La propiedad', navPhotos: 'Fotos', navFind: 'Cómo llegar', bookStay: 'Reservar', explore: 'Explorar la propiedad',
    plan: 'Planea tu estadía', datesHeadline: 'Tus fechas, a tu ritmo.', galleryEyebrow: 'Un primer vistazo',
    photoExterior: 'La propiedad en Sage Road', photoSuite: 'Entrada con reja en Sage Road', photoPool: 'Recepción', photoGarage: 'Entrada del estacionamiento',
    footer: 'OYO Hotel & Apartments Houston Galleria · 3101 Sage Road, esquina Sage y Richmond · Houston, Texas', managed: 'OYO administra las tarifas, disponibilidad y reservaciones.',
    language: 'English'
  }
};

const STORAGE_KEY = 'roomsync_stay_search_v1';

function localDate(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function initialTrip() {
  const fallback = { checkIn: localDate(1), checkOut: localDate(2), guests: 1 };
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved || saved.checkIn < localDate(0) || saved.checkOut <= saved.checkIn) return fallback;
    return {
      checkIn: saved.checkIn,
      checkOut: saved.checkOut,
      guests: Math.min(8, Math.max(1, Number(saved.guests) || 1))
    };
  } catch {
    return fallback;
  }
}

function addDays(value, count) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day + count);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function StayPage() {
  const [lang, setLang] = useState(() => (navigator.language || 'en').toLowerCase().startsWith('es') ? 'es' : 'en');
  const [trip, setTrip] = useState(initialTrip);
  const copy = COPY[lang];
  const nights = useMemo(() => {
    const [y1, m1, d1] = trip.checkIn.split('-').map(Number);
    const [y2, m2, d2] = trip.checkOut.split('-').map(Number);
    const count = Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
    return Number.isFinite(count) ? Math.max(1, count) : 1;
  }, [trip.checkIn, trip.checkOut]);

  const updateTrip = (field, value) => {
    setTrip(previous => {
      const next = { ...previous, [field]: value };
      if (field === 'checkIn' && value && next.checkOut <= value) next.checkOut = addDays(value, 1);
      return next;
    });
  };

  const rememberTrip = () => {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(trip)); } catch { /* Keep the current page usable when storage is blocked. */ }
  };

  return (
    <main className="stay-site" lang={lang}>
      <header className="stay-nav">
        <a className="stay-brand" href="#top" aria-label="OYO Hotel & Apartments Houston Galleria home">
          <span className="stay-brand-mark"><img src={OYO_LOGO} alt="OYO" /></span>
          <span><strong>OYO Houston Galleria</strong><small>Sage &amp; Richmond · Houston</small></span>
        </a>
        <nav className="stay-nav-links" aria-label="Main navigation">
          <a href="#property">{copy.navProperty}</a><a href="#photos">{copy.navPhotos}</a><a href="#arrival">{copy.navFind}</a>
        </nav>
        <div className="stay-nav-actions">
          <button type="button" className="stay-language" onClick={() => setLang(lang === 'en' ? 'es' : 'en')} aria-label={`Switch language to ${copy.language}`}>
            <i className="fa-solid fa-language" aria-hidden="true" /> {copy.language}
          </button>
          <a className="stay-nav-book" href="#book">{copy.bookStay} <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" /></a>
        </div>
      </header>

      <section className="stay-hero" id="top" style={{ '--stay-hero': `url(${exterior})` }}>
        <div className="stay-hero-shade" />
        <div className="stay-hero-copy">
          <p className="stay-kicker"><span /> {copy.eyebrow}</p>
          <h1>{copy.headline}</h1>
          <p>{copy.intro}</p>
          <a className="stay-outline-link" href="#property">{copy.explore} <i className="fa-solid fa-arrow-down" aria-hidden="true" /></a>
        </div>
        <div className="stay-hero-caption"><span>01 / 04</span><span>{copy.photoExterior}</span></div>
      </section>

      <section className="stay-book-wrap" id="book" aria-labelledby="stay-book-title">
        <div className="stay-book-intro">
          <p className="stay-kicker stay-kicker-dark">{copy.plan}</p>
          <h2 id="stay-book-title">{copy.datesHeadline}</h2>
        </div>
        <form className="stay-book-form" onSubmit={event => { event.preventDefault(); rememberTrip(); }}>
          <label><span>{copy.checkIn}</span><input type="date" min={localDate(0)} value={trip.checkIn} onChange={event => updateTrip('checkIn', event.target.value)} required /></label>
          <label><span>{copy.checkOut}</span><input type="date" min={addDays(trip.checkIn, 1)} value={trip.checkOut} onChange={event => updateTrip('checkOut', event.target.value)} required /></label>
          <label className="stay-guests"><span>{copy.guests}</span><select value={trip.guests} onChange={event => updateTrip('guests', Number(event.target.value))}>{Array.from({ length: 8 }, (_, index) => index + 1).map(count => <option key={count} value={count}>{count} {count === 1 ? copy.guest : copy.guestsPlural}</option>)}</select></label>
          <a className="stay-book-button" href={OYO_LISTING_URL} target="_blank" rel="noreferrer" onClick={rememberTrip}>
            {copy.book}<i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
          </a>
        </form>
        <div className="stay-book-note"><i className="fa-solid fa-shield-halved" aria-hidden="true" /><span>{copy.secure} {copy.bookingNote}</span></div>
        <div className="stay-trip-summary" aria-live="polite">
          <span><i className="fa-regular fa-calendar" aria-hidden="true" /> {trip.checkIn} — {trip.checkOut}</span>
          <span>{nights} {nights === 1 ? copy.night : copy.nights}</span>
          <span>{trip.guests} {trip.guests === 1 ? copy.guest : copy.guestsPlural}</span>
        </div>
      </section>

      <section className="stay-property stay-section" id="property">
        <div className="stay-property-copy">
          <p className="stay-kicker stay-kicker-dark">{copy.eyebrow}</p>
          <h2>{copy.property}</h2>
          <p>{copy.propertyDesc}</p>
          <div className="stay-details">
            <span><i className="fa-regular fa-clock" aria-hidden="true" /> {copy.checkinTime}</span>
            <span><i className="fa-solid fa-arrow-right-from-bracket" aria-hidden="true" /> {copy.checkoutTime}</span>
          </div>
          <a className="stay-text-link" href={OYO_LISTING_URL} target="_blank" rel="noreferrer">View current property details on OYO <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" /></a>
        </div>
        <figure className="stay-property-image"><img src={suite} alt={copy.photoSuite} loading="lazy" /><figcaption>{copy.photoSuite}</figcaption></figure>
      </section>

      <section className="stay-gallery stay-section" id="photos">
        <div className="stay-section-heading"><div><p className="stay-kicker stay-kicker-dark">{copy.galleryEyebrow}</p><h2>{copy.gallery}</h2></div><p>{copy.galleryDesc}</p></div>
        <div className="stay-gallery-grid">
          <figure className="stay-gallery-large"><img src={pool} alt={copy.photoPool} loading="lazy" /><figcaption><span>01</span>{copy.photoPool}</figcaption></figure>
          <figure><img src={garage} alt={copy.photoGarage} loading="lazy" /><figcaption><span>02</span>{copy.photoGarage}</figcaption></figure>
        </div>
      </section>

      <section className="stay-arrival" id="arrival">
        <div className="stay-arrival-photo" style={{ '--stay-arrival': `url(${garage})` }} />
        <div className="stay-arrival-copy">
          <p className="stay-kicker">3101 SAGE ROAD</p>
          <h2>{copy.arrival}</h2>
          <p>{copy.arrivalDesc}</p>
          <address>{copy.location}<span>{copy.locationDesc}</span></address>
          <div className="stay-arrival-actions">
            <a className="stay-light-button" href="https://maps.google.com/?q=3101+Sage+Road+Houston+TX+77056" target="_blank" rel="noreferrer">{copy.directions}<i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" /></a>
            <a className="stay-phone-link" href={`tel:${PROPERTY.deskPhone.replace(/[^\d+]/g, '')}`}>{copy.call}</a>
          </div>
        </div>
      </section>

      <footer className="stay-footer">
        <a className="stay-brand stay-brand-footer" href="#top"><span className="stay-brand-mark"><img src={OYO_LOGO} alt="OYO" /></span><span><strong>OYO Houston Galleria</strong><small>Sage &amp; Richmond · Houston</small></span></a>
        <span>{copy.footer}</span><span>{copy.managed}</span><a href={OYO_LISTING_URL} target="_blank" rel="noreferrer">OYO property <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" /></a>
      </footer>
    </main>
  );
}
