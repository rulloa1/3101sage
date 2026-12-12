// DESK ASSISTANT
// The brain of the virtual front-desk assistant: it understands what the desk
// agent (or a guest at the counter) says, fills the registration step by step,
// answers the repeat questions, logs requests, and writes the paperwork (the
// registration card and the night audit).
//
// Everything here is plain logic with no network and no storage, so it works
// offline, costs nothing to run, and is covered by tests. The view decides what
// to do with each result; nothing is changed until a person taps to confirm.
//
// Privacy rules this file enforces:
// - A card number is never kept. Anything that looks like one (13-19 digits
//   that pass the Luhn check) is refused and dropped on the spot.
// - Only the last 4 characters of a photo ID are kept, as at the desk today.
// - No guest data is logged; the view keeps the draft in memory only.
//
// Property facts (check-out time, desk phone, address) are passed in by the
// view from constants/brand.js, so this file stays free of the app's images
// and runs under plain node for the tests.
import { HOT_TOTAL_RATE, PERMANENT_RESIDENT_NIGHTS } from './taxService.js';
import {
    ID_TYPES,
    PAYMENT_METHODS,
    SAGE_NIGHTLY_RATE,
    SAGE_STAY_PLANS,
    checkInChecklist,
    checkOutDate,
    idLastFour,
    isoDate,
    quoteStay
} from './checkInService.js';

// Same default as the check-in form (CheckInModal): garage rooms are $132 a
// night, Sage Rd suites $70, and the desk can change either.
export const OYO_NIGHTLY_RATE = 132;

const SAGE_MAX_SUITE = 32;

/** Sage Rd suites are numbered 1-32; the garage rooms are 101 and up. */
export function isSageSuite(room) {
    if (!room) return false;
    if (room.property) return room.property === 'sage';
    const id = Number(room.id);
    return Number.isFinite(id) && id >= 1 && id <= SAGE_MAX_SUITE;
}

export function defaultRateFor(room) {
    return isSageSuite(room) ? SAGE_NIGHTLY_RATE : OYO_NIGHTLY_RATE;
}

// ── Words and numbers ────────────────────────────────────────────────────
const NUMBER_WORDS = {
    zero: 0, oh: 0, one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
    ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, twenty: 20, thirty: 30,
    cero: 0, uno: 1, una: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
    diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30
};

const DIGIT_WORDS = {
    zero: '0', oh: '0', o: '0', one: '1', two: '2', to: '2', too: '2', three: '3', four: '4', for: '4', five: '5',
    six: '6', seven: '7', eight: '8', nine: '9',
    cero: '0', uno: '1', dos: '2', tres: '3', cuatro: '4', cinco: '5', seis: '6', siete: '7', ocho: '8', nueve: '9'
};

function normalise(text) {
    return String(text || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^\p{L}\p{N}#$.\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/** "three", "3", "tres" → 3. First number found, or null. */
export function firstNumber(text) {
    const clean = normalise(text);
    const digits = clean.match(/\d+/);
    if (digits) return Number(digits[0]);
    for (const word of clean.split(' ')) {
        if (Object.prototype.hasOwnProperty.call(NUMBER_WORDS, word) && !['a', 'an', 'un', 'una', 'uno', 'oh'].includes(word)) {
            return NUMBER_WORDS[word];
        }
    }
    if (/\b(a|an|one|un|una|uno)\b/.test(clean)) return 1;
    return null;
}

/** Spoken digits ("seven two one four") become "7214"; typed text is kept. */
export function spokenToCharacters(text) {
    return normalise(text)
        .split(' ')
        .map(word => (Object.prototype.hasOwnProperty.call(DIGIT_WORDS, word) ? DIGIT_WORDS[word] : word))
        .join(' ');
}

function isYes(text) {
    return /\b(yes|yeah|yep|correct|right|confirmed|done|checked|ok|okay|si|claro|correcto|listo|sure)\b/.test(normalise(text));
}

function isNo(text) {
    return /\b(no|nope|not|none|nothing|ninguno|ninguna|nada)\b/.test(normalise(text));
}

function isSkip(text) {
    return /\b(skip|later|pass|saltar|despues|omitir)\b/.test(normalise(text));
}

// ── Card numbers: never taken ────────────────────────────────────────────
function luhnOk(digits) {
    let sum = 0;
    let double = false;
    for (let i = digits.length - 1; i >= 0; i -= 1) {
        let d = Number(digits[i]);
        if (double) {
            d *= 2;
            if (d > 9) d -= 9;
        }
        sum += d;
        double = !double;
    }
    return sum % 10 === 0;
}

/** True when the text holds something that looks like a payment card number. */
export function containsCardNumber(text) {
    const runs = String(text || '').match(/(?:\d[ -]?){13,19}/g) || [];
    return runs.some(run => {
        const digits = run.replace(/\D/g, '');
        return digits.length >= 13 && digits.length <= 19 && luhnOk(digits);
    });
}

// ── Registration ─────────────────────────────────────────────────────────
// The order the assistant asks in. Each step can be answered by voice or by
// typing, and every field stays editable on the card afterwards.
export const REGISTRATION_STEPS = ['guestName', 'phone', 'stay', 'idType', 'idLast4', 'idCheck', 'vehicle', 'payment', 'suite', 'rules'];

export function emptyRegistration() {
    return {
        guestName: '',
        phone: '',
        phoneSkipped: false,
        nights: null,
        plan: null,
        idType: '',
        idLast4: '',
        idMatches: false,
        ageConfirmed: false,
        vehiclePlate: '',
        vehicleDesc: '',
        noVehicle: false,
        payment: '',
        roomId: null,
        rate: null,
        rulesAcknowledged: false,
        depositHeld: false,
        deposit: 0
    };
}

const PROMPTS = {
    guestName: {
        en: "What is the guest's full name?",
        es: '¿Cuál es el nombre completo del huésped?'
    },
    phone: {
        en: 'What phone number can we reach them on? Say "skip" if they would rather not.',
        es: '¿A qué teléfono los contactamos? Diga "saltar" si prefieren no darlo.'
    },
    stay: {
        en: 'How many nights? You can also say weekly, two weeks or monthly.',
        es: '¿Cuántas noches? También puede decir semanal, quincenal o mensual.'
    },
    idType: {
        en: "Which photo ID: Texas driver's license, state ID, or passport?",
        es: '¿Qué identificación: licencia de Texas, ID estatal o pasaporte?'
    },
    idLast4: {
        en: 'Read me only the last 4 characters of the ID. Never the full number.',
        es: 'Dígame solo los últimos 4 caracteres del ID. Nunca el número completo.'
    },
    idCheck: {
        en: 'Does the photo match the guest, and are they 21 or older? Say yes when you have checked both.',
        es: '¿La foto coincide con el huésped y tiene 21 años o más? Diga sí cuando revise ambos.'
    },
    vehicle: {
        en: 'Is there a car to register? Say the plate and color, or "no car".',
        es: '¿Hay un carro que registrar? Diga la placa y el color, o "sin carro".'
    },
    payment: {
        en: 'How are they paying: card, cash, or prepaid on a booking site? Run cards on the terminal; I never take card numbers.',
        es: '¿Cómo paga: tarjeta, efectivo o prepagado en un sitio de reservas? Pase la tarjeta en la terminal; nunca tomo números de tarjeta.'
    },
    suite: {
        en: 'Which suite? Say "yes" to take the one I suggested, or say a suite number.',
        es: '¿Qué suite? Diga "sí" para la que sugerí, o diga un número de suite.'
    },
    rules: {
        en: (p) => `Tell the guest: check-out is ${p.checkOut || '11:00 AM'}, and go over the house rules. Say yes when done, or tap "Read rules to guest".`,
        es: (p) => `Dígale al huésped: la salida es a las ${p.checkOut || '11:00 AM'}, y repase las reglas de la casa. Diga sí al terminar, o toque "Leer reglas".`
    }
};

export function promptFor(step, lang = 'en', property = {}) {
    const prompt = PROMPTS[step];
    if (prompt && typeof prompt.en === 'function') return lang === 'es' ? prompt.es(property) : prompt.en(property);
    if (!prompt) return '';
    return lang === 'es' ? prompt.es : prompt.en;
}

/** What the assistant should ask next, or null when everything is filled. */
export function nextRegistrationStep(draft) {
    const d = draft || emptyRegistration();
    if (String(d.guestName).trim().length < 2) return 'guestName';
    if (!d.phone && !d.phoneSkipped) return 'phone';
    if (!d.nights && !d.plan) return 'stay';
    if (!d.idType) return 'idType';
    if (String(d.idLast4).length !== 4) return 'idLast4';
    if (!d.idMatches || !d.ageConfirmed) return 'idCheck';
    if (!d.vehiclePlate && !d.noVehicle) return 'vehicle';
    if (!d.payment) return 'payment';
    if (d.roomId == null) return 'suite';
    if (!d.rulesAcknowledged) return 'rules';
    return null;
}

function titleCase(text) {
    return String(text || '')
        .trim()
        .split(/\s+/)
        .map(word => (word ? word[0].toUpperCase() + word.slice(1).toLowerCase() : ''))
        .join(' ');
}

function parseName(text) {
    const cleaned = String(text || '')
        .replace(/^(the\s+)?(guest'?s?\s+)?(full\s+)?name\s+(is\s+)?/i, '')
        .replace(/^(it'?s|its|el nombre es|se llama|me llamo)\s+/i, '')
        .replace(/[^\p{L}\s'.-]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    return cleaned.length >= 2 ? titleCase(cleaned).slice(0, 80) : '';
}

function parsePhone(text) {
    const digits = spokenToCharacters(text).replace(/\D/g, '');
    if (digits.length === 11 && digits.startsWith('1')) return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
    if (digits.length === 10) return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    return '';
}

/** "3 nights", "a week", "two weeks", "monthly", "tres noches" → { nights, plan }. */
export function parseStay(text) {
    const clean = normalise(text);
    if (/\b(month|monthly|mensual|mes)\b/.test(clean)) return { plan: 'monthly', nights: 30 };
    if (/\b(two weeks|2 weeks|biweekly|bi weekly|quincenal|dos semanas)\b/.test(clean)) return { plan: 'biweekly', nights: 14 };
    if (/\b(week|weekly|semana|semanal)\b/.test(clean)) return { plan: 'weekly', nights: 7 };
    const n = firstNumber(clean);
    if (n && n >= 1 && n <= 365) return { plan: null, nights: n };
    if (/\b(tonight|one night|esta noche)\b/.test(clean)) return { plan: null, nights: 1 };
    return null;
}

export function parseIdType(text) {
    const clean = normalise(text);
    if (/\bpass(port)?\b|pasaporte/.test(clean)) return 'passport';
    if (/(texas|tx).*(driver|license|licencia|dl)|(driver|license|licencia|dl).*(texas|tx)/.test(clean)) return 'tx-dl';
    if (/\b(driver|license|licence|licencia|dl)\b/.test(clean)) return 'tx-dl';
    if (/\b(state|estatal|id card|identificacion|identification)\b/.test(clean)) return 'state-id';
    if (/\b(other|otro|otra|military|matricula)\b/.test(clean)) return 'other';
    return '';
}

export function parsePayment(text) {
    const clean = normalise(text);
    if (/\b(prepaid|prepagado|prepago|booking|expedia|airbnb|oyo app|already paid|ya pago)\b/.test(clean)) return 'prepaid';
    if (/\b(cash|efectivo)\b/.test(clean)) return 'cash';
    if (/\b(card|credit|debit|tarjeta|visa|mastercard|amex)\b/.test(clean)) return 'card';
    return '';
}

/**
 * Plate is the first run of short letter/digit groups that holds a digit
 * ("ABC 1234", "A B C 1 2 3 4", "KJT4821"), up to 8 characters; the rest
 * ("grey Honda") is the description.
 */
export function parseVehicle(text) {
    const clean = normalise(text);
    if (/\b(no car|no vehicle|none|walked|uber|bus|sin carro|sin auto|no tiene)\b/.test(clean) || /^no\b/.test(clean)) {
        return { noVehicle: true, plate: '', desc: '' };
    }
    const spoken = spokenToCharacters(clean)
        .toUpperCase()
        .replace(/\b(PLATE|PLACA|PLACAS|TAG|LICENSE|NUMBER|IS|ES|TEXAS|TX|LA|THE)\b/g, ' ');
    const tokens = spoken.split(/\s+/).filter(Boolean);
    const NOT_PLATE = new Set(['A', 'AN', 'MY', 'HIS', 'HER', 'RED', 'TAN', 'NEW', 'OLD', 'CAR', 'VAN', 'SUV', 'KIA', 'BMW', 'GMC', 'Y', 'UN', 'UNA', 'EL']);
    // A word like "a" or "y" counts when it is one of several letters spelled
    // out one by one ("A B C 1 2 3 4").
    const spelled = (idx) => tokens[idx].length === 1 && ((tokens[idx + 1] || '').length === 1 || (tokens[idx - 1] || '').length === 1);
    const qualifies = (idx) => {
        const token = tokens[idx];
        if (!/^[A-Z0-9]+$/.test(token)) return false;
        if (NOT_PLATE.has(token) && !spelled(idx)) return false;
        return /\d/.test(token) || token.length <= 3;
    };
    let best = null;
    for (let i = 0; i < tokens.length && !best; i += 1) {
        if (!qualifies(i)) continue;
        let j = i;
        let joined = '';
        while (j < tokens.length && qualifies(j) && (joined + tokens[j]).length <= 8) {
            joined += tokens[j];
            j += 1;
        }
        if ((joined.match(/\d/g) || []).length >= 2 && joined.length >= 4) best = { start: i, end: j, plate: joined };
    }
    if (!best) return null;
    const rest = tokens.filter((_, idx) => idx < best.start || idx >= best.end).join(' ');
    const desc = titleCase(rest.replace(/[^A-Z\s]/g, ' ').replace(/\s+/g, ' ')).slice(0, 40);
    return { noVehicle: false, plate: best.plate, desc };
}

/**
 * Best ready suite for a new guest: inspected and clean, with no open
 * reservation on it and no arrival booked into it today. Prefers the property
 * asked for, then the lowest number so the choice is predictable.
 */
export function pickReadySuite(rooms = [], reservations = [], { property = null, type = null, exclude = [] } = {}, today = new Date()) {
    const day = isoDate(today);
    const taken = new Set(
        reservations
            .filter(r => r.roomId != null && (r.status === 'checked-in' || (r.status === 'upcoming' && r.checkIn <= day && r.checkOut > day)))
            .map(r => Number(r.roomId))
    );
    const skip = new Set(exclude.map(Number));
    const ready = rooms
        .filter(room => room.status === 'clean' && !taken.has(Number(room.id)) && !skip.has(Number(room.id)))
        .filter(room => !property || (property === 'sage' ? isSageSuite(room) : !isSageSuite(room)))
        .filter(room => !type || String(room.type || '').toLowerCase().includes(String(type).toLowerCase()))
        .sort((a, b) => Number(a.id) - Number(b.id));
    return ready[0] || null;
}

/**
 * Takes the desk agent's spoken or typed answer for one step and returns the
 * updated draft with what the assistant should say back. A refused answer
 * leaves the draft as it was.
 */
export function fillRegistrationStep(draft, step, answer, { rooms = [], reservations = [], lang = 'en', suggestedRoomId = null } = {}) {
    const es = lang === 'es';
    const d = { ...(draft || emptyRegistration()) };
    const say = (en, esText) => (es ? esText : en);

    if (containsCardNumber(answer)) {
        return {
            draft: draft || emptyRegistration(),
            ok: false,
            refused: 'card',
            reply: say(
                'That looked like a card number, so I dropped it and kept nothing. Run cards on the card terminal.',
                'Eso parecía un número de tarjeta, lo borré y no guardé nada. Pase las tarjetas en la terminal.'
            )
        };
    }

    switch (step) {
        case 'guestName': {
            const name = parseName(answer);
            if (!name) return { draft: d, ok: false, reply: say("I didn't catch the name. Say it again?", 'No entendí el nombre. ¿Lo repite?') };
            d.guestName = name;
            return { draft: d, ok: true, reply: say(`Got it, ${name}.`, `Listo, ${name}.`) };
        }
        case 'phone': {
            if (isSkip(answer) || isNo(answer)) {
                d.phoneSkipped = true;
                return { draft: d, ok: true, reply: say('No phone, that is fine.', 'Sin teléfono, está bien.') };
            }
            const phone = parsePhone(answer);
            if (!phone) return { draft: d, ok: false, reply: say('I need a 10-digit number, or say skip.', 'Necesito un número de 10 dígitos, o diga saltar.') };
            d.phone = phone;
            return { draft: d, ok: true, reply: say(`Phone ${phone}.`, `Teléfono ${phone}.`) };
        }
        case 'stay': {
            const stay = parseStay(answer);
            if (!stay) return { draft: d, ok: false, reply: say('How many nights?', '¿Cuántas noches?') };
            d.nights = stay.nights;
            d.plan = stay.plan;
            const plan = SAGE_STAY_PLANS.find(p => p.id === stay.plan);
            const label = plan ? (es ? plan.es : plan.label) : `${stay.nights} ${stay.nights === 1 ? say('night', 'noche') : say('nights', 'noches')}`;
            const exempt = stay.nights >= PERMANENT_RESIDENT_NIGHTS ? say(' No hotel tax at 30+ nights.', ' Sin impuesto hotelero con 30+ noches.') : '';
            return { draft: d, ok: true, reply: `${label}.${exempt}` };
        }
        case 'idType': {
            const idType = parseIdType(answer);
            if (!idType) return { draft: d, ok: false, reply: say("Texas driver's license, state ID, passport, or other?", '¿Licencia de Texas, ID estatal, pasaporte u otra?') };
            d.idType = idType;
            const label = (ID_TYPES.find(t => t.id === idType) || {}).label;
            return { draft: d, ok: true, reply: `${label}.` };
        }
        case 'idLast4': {
            const stripped = normalise(answer)
                .replace(/\b(the )?last (4|four)\b|\b(los )?ultimos (4|cuatro)\b/g, ' ')
                .replace(/\b(ends?|ending|in|with|are|is|it|its|termina|terminan|en|con|son|es)\b/g, ' ');
            const chars = spokenToCharacters(stripped).replace(/[^A-Za-z0-9]/g, '');
            if (chars.length < 4) return { draft: d, ok: false, reply: say('I need 4 characters, the last 4 on the ID.', 'Necesito 4 caracteres, los últimos 4 del ID.') };
            d.idLast4 = idLastFour(chars);
            const trimmed = chars.length > 4
                ? say(' That was more than 4, so I kept only the last 4.', ' Eran más de 4, así que guardé solo los últimos 4.')
                : '';
            return { draft: d, ok: true, reply: say(`ID ending ${d.idLast4}.`, `ID que termina en ${d.idLast4}.`) + trimmed };
        }
        case 'idCheck': {
            if (isNo(answer)) {
                return {
                    draft: d,
                    ok: false,
                    reply: say(
                        'Then I cannot check them in. The guest must be 21+ and match the ID. Ask the manager if unsure.',
                        'Entonces no puedo registrarlo. Debe tener 21+ y coincidir con el ID. Consulte al gerente si duda.'
                    )
                };
            }
            if (!isYes(answer)) return { draft: d, ok: false, reply: say('Say yes once the photo matches and they are 21 or older.', 'Diga sí cuando la foto coincida y tenga 21 o más.') };
            d.idMatches = true;
            d.ageConfirmed = true;
            return { draft: d, ok: true, reply: say('ID checked.', 'ID revisado.') };
        }
        case 'vehicle': {
            const vehicle = parseVehicle(answer);
            if (!vehicle) return { draft: d, ok: false, reply: say('Say the plate, like "ABC 1234 grey Honda", or "no car".', 'Diga la placa, como "ABC 1234 Honda gris", o "sin carro".') };
            d.noVehicle = vehicle.noVehicle;
            d.vehiclePlate = vehicle.plate;
            d.vehicleDesc = vehicle.desc;
            if (vehicle.noVehicle) return { draft: d, ok: true, reply: say('No car.', 'Sin carro.') };
            return { draft: d, ok: true, reply: say(`Plate ${vehicle.plate}${vehicle.desc ? `, ${vehicle.desc}` : ''}.`, `Placa ${vehicle.plate}${vehicle.desc ? `, ${vehicle.desc}` : ''}.`) };
        }
        case 'payment': {
            const payment = parsePayment(answer);
            if (!payment) return { draft: d, ok: false, reply: say('Card, cash, or prepaid?', '¿Tarjeta, efectivo o prepagado?') };
            d.payment = payment;
            const label = (PAYMENT_METHODS.find(p => p.id === payment) || {}).label;
            return { draft: d, ok: true, reply: `${label}.` };
        }
        case 'suite': {
            const asked = firstNumber(answer);
            let room = null;
            if (asked != null && !isYes(answer)) room = rooms.find(r => Number(r.id) === asked) || null;
            else if (isYes(answer) && suggestedRoomId != null) room = rooms.find(r => Number(r.id) === Number(suggestedRoomId)) || null;
            if (!room) return { draft: d, ok: false, reply: say('Which suite number?', '¿Qué número de suite?') };
            const busy = reservations.some(r => Number(r.roomId) === Number(room.id) && r.status === 'checked-in');
            if (room.status !== 'clean' || busy) {
                return { draft: d, ok: false, reply: say(`Suite ${room.id} is not inspected and ready. Pick another.`, `La suite ${room.id} no está lista. Elija otra.`) };
            }
            d.roomId = room.id;
            if (d.rate == null) d.rate = defaultRateFor(room);
            return { draft: d, ok: true, reply: say(`Suite ${room.id}.`, `Suite ${room.id}.`) };
        }
        case 'rules': {
            if (!isYes(answer)) return { draft: d, ok: false, reply: say('Say yes after the guest has heard the rules.', 'Diga sí cuando el huésped escuche las reglas.') };
            d.rulesAcknowledged = true;
            return { draft: d, ok: true, reply: say('Rules explained.', 'Reglas explicadas.') };
        }
        default:
            return { draft: d, ok: false, reply: '' };
    }
}

/** Quote, checklist and the details check-in needs, from the draft. */
export function registrationSummary(draft, rooms = []) {
    const d = draft || emptyRegistration();
    const room = rooms.find(r => Number(r.id) === Number(d.roomId)) || null;
    const rate = d.rate != null ? Number(d.rate) : defaultRateFor(room);
    const payment = d.payment || 'card';
    const quote = quoteStay({ nights: d.nights || 1, rate, payment, plan: d.plan, deposit: d.deposit });
    const checklist = checkInChecklist({
        room,
        guestName: d.guestName,
        full: true,
        idType: d.idType,
        idLast4: d.idLast4,
        idMatches: d.idMatches,
        ageConfirmed: d.ageConfirmed,
        // The hold is taken on the card terminal or in cash, not here; the
        // assistant does not block on it, the desk ticks it on the card.
        depositHeld: d.depositHeld || !(d.deposit > 0),
        rulesAcknowledged: d.rulesAcknowledged
    });
    const vehicleNote = d.vehiclePlate ? `Car: ${d.vehiclePlate}${d.vehicleDesc ? ` ${d.vehicleDesc}` : ''}` : '';
    const details = room ? {
        room,
        guestName: d.guestName,
        phone: d.phone,
        nights: quote.nights,
        rate,
        plan: d.plan,
        payment,
        full: true,
        idType: d.idType,
        idLast4: d.idLast4,
        ageConfirmed: d.ageConfirmed,
        deposit: d.deposit,
        source: payment === 'prepaid' ? 'booking' : 'walk-in',
        vehicleNote
    } : null;
    return { room, rate, quote, checklist, details, vehicleNote };
}

// ── What the desk agent says ─────────────────────────────────────────────
const STATUS_WORDS = [
    { status: 'clean', re: /\b(clean|ready|inspected|limpia|limpio|lista|listo)\b/ },
    { status: 'dirty', re: /\b(dirty|needs cleaning|sucia|sucio)\b/ },
    { status: 'cleaning', re: /\b(cleaning|being cleaned|limpiando)\b/ },
    { status: 'maintenance', re: /\b(out of order|out of service|broken room|fuera de servicio)\b/ },
    { status: 'occupied', re: /\b(occupied|ocupada|ocupado)\b/ }
];

const REPAIR_WORDS = /\b(broken|broke|leak|leaking|not working|doesn'?t work|won'?t|ac|a\/c|air|heat|heater|toilet|clog|clogged|lock|door|light|outlet|tv|water heater|no funciona|roto|rota|fuga|aire|calentador|bano tapado)\b/;

function roomNumberIn(clean) {
    const m = clean.match(/\b(?:suite|room|rm|habitacion|cuarto|#)\s*#?\s*(\d{1,3})\b/) || clean.match(/^#?(\d{1,3})\b/);
    return m ? Number(m[1]) : null;
}

/**
 * Turns what the desk agent said into one intent the view can act on:
 * register, status, request, repair, audit, arrivals, departures, ready,
 * faq, help, or unknown (handed to the AI if it is switched on).
 */
export function parseDeskCommand(text) {
    const raw = String(text || '').trim();
    const clean = normalise(raw);
    if (!clean) return { type: 'empty' };
    if (containsCardNumber(raw)) return { type: 'refused', reason: 'card' };

    if (/\b(help|what can you do|ayuda|que puedes hacer)\b/.test(clean)) return { type: 'help' };

    const asking = /\b(time|when|what|hora|cuando)\b/.test(clean);
    const register = !asking && clean.match(/^(?:check[\s-]?in|register|registrar|walk[\s-]?in|new guest|nuevo huesped|registro)\b(.*)$/);
    if (register) {
        const rest = register[1].replace(/^\s*(a|the|guest|huesped|walk[\s-]?in)\b/g, '').trim();
        const stayMatch = rest.match(/\b(for\s+|por\s+)?((?:\d+|[a-z]+)\s+(?:nights?|noches?|weeks?|semanas?)|a week|weekly|monthly|a month|un mes|una semana)\b/);
        const stay = stayMatch ? parseStay(stayMatch[2]) : null;
        const namePart = (stayMatch ? rest.slice(0, stayMatch.index) : rest).replace(/\b(for|por|named|llamado)\b/g, ' ').trim();
        const guestName = parseName(namePart);
        return { type: 'register', guestName: guestName || '', stay };
    }

    if (/\b(night audit|audit|handover|hand over|end of (my )?shift|close (out|the day)|shift report|auditoria|cierre|entrega de turno|fin de turno)\b/.test(clean)) {
        return { type: 'audit' };
    }

    if (/\b(who|whos|quien|quienes)\b.*\b(check(ing|s)? ?out|leaving|departures?|sale|salen|salida)\b|\bdepartures\b|\bsalidas\b/.test(clean)) return { type: 'departures' };
    if (/\b(who|whos|quien|quienes)\b.*\b(arriv|coming|check(ing|s)? ?in|llega|llegan)\b|\barrivals\b|\bllegadas\b/.test(clean)) return { type: 'arrivals' };
    if (/\b(what|which|how many|cuantas|cuales|que)\b.*\b(ready|clean|available|open|listas|disponibles|libres)\b|\bready (suites|rooms)\b/.test(clean)) {
        const queen = /\b(2|two|dos) queens?\b|double/.test(clean) ? 'queen' : null;
        const king = /\bking\b/.test(clean) ? 'king' : null;
        return { type: 'ready', bedType: queen || king };
    }

    const roomId = roomNumberIn(clean);
    if (roomId != null) {
        const wants = clean.match(/\b(?:needs?|wants?|asked for|asks for|asking for|requests?|necesita|necesitan|quiere|pide)\s+(.+)$/);
        if (wants || REPAIR_WORDS.test(clean)) {
            const what = (wants ? wants[1] : clean.replace(/\b(?:suite|room|rm|habitacion|cuarto)\s*#?\s*\d{1,3}\b/, '')).trim();
            const label = what.replace(/^(some|more|a|an|new|mas|unas?|unos?)\s+/g, '').slice(0, 80);
            if (REPAIR_WORDS.test(clean)) return { type: 'repair', roomId, issue: label || 'Repair needed' };
            return { type: 'request', roomId, label: label || 'Guest request' };
        }
        const status = STATUS_WORDS.find(entry => entry.re.test(clean));
        if (status) return { type: 'status', roomId, status: status.status };
    }

    const faq = matchFaq(clean);
    if (faq) return { type: 'faq', topic: faq };

    return { type: 'unknown', text: raw.slice(0, 600) };
}

// ── The questions guests ask the desk all day ────────────────────────────
// Only facts that live in this app. The Wi-Fi password is printed on the
// keycard slip, so the assistant points there instead of reading it out.
const FAQ = [
    { topic: 'checkout', re: /\b(check ?out|checkout|salida|leave by|hora de salida)\b/ },
    { topic: 'checkin', re: /\b(check ?in time|checkin time|when can (i|we) check in|hora de entrada|early check ?in)\b/ },
    { topic: 'wifi', re: /\b(wi ?fi|wifi|internet|password|contrasena)\b/ },
    { topic: 'address', re: /\b(address|where are we|direccion|ubicacion|location)\b/ },
    { topic: 'phone', re: /\b(phone|number|call the desk|telefono|numero)\b/ },
    { topic: 'tax', re: /\b(tax|taxes|impuesto|impuestos)\b/ },
    { topic: 'rates', re: /\b(rate|rates|price|prices|how much|weekly|monthly|cuanto|precio|tarifa)\b/ }
];

export function matchFaq(text) {
    const clean = normalise(text);
    const hit = FAQ.find(entry => entry.re.test(clean));
    return hit ? hit.topic : null;
}

export function answerFaq(topic, lang = 'en', PROPERTY = {}) {
    const es = lang === 'es';
    const pct = Math.round(HOT_TOTAL_RATE * 100);
    const weekly = SAGE_STAY_PLANS.find(p => p.id === 'weekly');
    const biweekly = SAGE_STAY_PLANS.find(p => p.id === 'biweekly');
    const monthly = SAGE_STAY_PLANS.find(p => p.id === 'monthly');
    switch (topic) {
        case 'checkout':
            return es ? `La salida es a las ${PROPERTY.checkOut}.` : `Check-out is at ${PROPERTY.checkOut}.`;
        case 'checkin':
            return es
                ? `La entrada es desde las ${PROPERTY.checkIn}. Antes de esa hora es entrada temprana, con cargo, si hay una suite lista.`
                : `Check-in is from ${PROPERTY.checkIn}. Earlier than that is an early check-in, for a fee, if a suite is ready.`;
        case 'wifi':
            return es
                ? `La red es ${PROPERTY.wifi}. La contraseña está impresa en la tarjeta de la llave.`
                : `The network is ${PROPERTY.wifi}. The password is printed on the keycard slip.`;
        case 'address':
            return `${PROPERTY.address}, ${PROPERTY.city}.`;
        case 'phone':
            return es ? `La recepción es el ${PROPERTY.deskPhone}.` : `The front desk is ${PROPERTY.deskPhone}.`;
        case 'tax':
            return es
                ? `El impuesto hotelero de Houston es ${pct}%. Las estadías de ${PERMANENT_RESIDENT_NIGHTS} noches o más no lo pagan.`
                : `Houston hotel tax is ${pct}%. Stays of ${PERMANENT_RESIDENT_NIGHTS} nights or more don't pay it.`;
        case 'rates':
            return es
                ? `Suites de Sage Rd: $${SAGE_NIGHTLY_RATE} por noche, semanal $${weekly.total}, quincenal $${biweekly.total}, mensual $${monthly.total}.`
                : `Sage Rd suites: $${SAGE_NIGHTLY_RATE} a night, weekly $${weekly.total}, two weeks $${biweekly.total}, monthly $${monthly.total}.`;
        default:
            return '';
    }
}

export function houseRulesScript(lang = 'en', PROPERTY = {}) {
    return lang === 'es'
        ? `Bienvenido. La salida es a las ${PROPERTY.checkOut}. La red Wi-Fi es ${PROPERTY.wifi}, y la contraseña está en su tarjeta. Para cualquier cosa, llame a recepción al ${PROPERTY.deskPhone}. Gracias por quedarse con nosotros.`
        : `Welcome. Check-out is at ${PROPERTY.checkOut}. The Wi-Fi network is ${PROPERTY.wifi}, and the password is on your keycard slip. For anything at all, call the front desk at ${PROPERTY.deskPhone}. Thank you for staying with us.`;
}

// ── Lists the desk asks for ──────────────────────────────────────────────
export function arrivalsToday(reservations = [], today = new Date()) {
    const day = isoDate(today);
    return reservations.filter(r => r.status === 'upcoming' && r.checkIn === day);
}

export function departuresToday(reservations = [], rooms = [], today = new Date()) {
    const day = isoDate(today);
    const fromReservations = reservations.filter(r => r.status === 'checked-in' && r.checkOut <= day);
    return fromReservations.map(r => ({ roomId: r.roomId, guestName: r.guestName, late: r.checkOut < day }));
}

// ── Night audit ──────────────────────────────────────────────────────────
/**
 * The end-of-day paperwork, built from what the app already knows. Each line
 * is something for the next shift or the manager to act on; the counts give
 * the record. Pure: pass `now` to test.
 */
export function buildNightAudit({ rooms = [], reservations = [], guestRequests = [], tickets = [], ledgerTotalsSummary = null, folioBalances = [] } = {}, now = new Date()) {
    const day = isoDate(now);
    const at = now.getTime();
    const count = (status) => rooms.filter(r => r.status === status).length;
    const counts = {
        total: rooms.length,
        occupied: count('occupied'),
        ready: count('clean'),
        dirty: count('dirty'),
        cleaning: count('cleaning'),
        outOfOrder: count('maintenance') + count('dnd')
    };
    counts.occupancyPct = counts.total ? Math.round((counts.occupied / counts.total) * 100) : 0;

    const items = [];
    const noShows = reservations.filter(r => r.status === 'upcoming' && r.checkIn === day);
    noShows.forEach(r => items.push({
        kind: 'arrival',
        severity: 'high',
        text: `${r.guestName || 'Guest'} was due today${r.roomId ? ` (suite ${r.roomId})` : ''} and is not checked in. Mark no-show or keep the room?`
    }));
    reservations.filter(r => r.status === 'checked-in' && r.checkOut < day).forEach(r => items.push({
        kind: 'overstay',
        severity: 'high',
        text: `Suite ${r.roomId}: ${r.guestName || 'guest'} was due out ${r.checkOut} and is still checked in.`
    }));
    reservations.filter(r => r.status === 'checked-in' && r.checkOut === day).forEach(r => items.push({
        kind: 'departure',
        severity: 'medium',
        text: `Suite ${r.roomId}: ${r.guestName || 'guest'} is due out today and not checked out yet.`
    }));
    guestRequests.filter(r => !r.resolvedAt).forEach(r => {
        const mins = Math.max(0, Math.round((at - Number(r.requestTimestamp || at)) / 60000));
        items.push({
            kind: 'request',
            severity: mins >= 60 ? 'high' : 'medium',
            text: `Suite ${r.roomId}: ${r.label || 'request'} open ${mins >= 60 ? `${Math.round(mins / 60)} h` : `${mins} min`}.`
        });
    });
    tickets.filter(t => !t.resolvedAt).forEach(t => items.push({
        kind: 'repair',
        severity: t.priority === 'urgent' ? 'high' : 'medium',
        text: `${t.roomId ? `Suite ${t.roomId}: ` : ''}${t.issue || 'repair'} (${t.dispatchedAt ? 'handyman sent' : 'not sent yet'}).`
    }));
    folioBalances.filter(b => b.balance > 0).forEach(b => items.push({
        kind: 'balance',
        severity: 'medium',
        text: `Suite ${b.roomId} owes $${Number(b.balance).toFixed(2)}.`
    }));
    if (ledgerTotalsSummary && ledgerTotalsSummary.cashInDrawer > 0) {
        items.push({
            kind: 'cash',
            severity: 'high',
            text: `$${ledgerTotalsSummary.cashInDrawer.toFixed(2)} cash in the drawer in ${ledgerTotalsSummary.openEnvelopes} envelope${ledgerTotalsSummary.openEnvelopes === 1 ? '' : 's'} not dropped yet.`
        });
    }
    if (counts.dirty > 0) items.push({ kind: 'rooms', severity: 'low', text: `${counts.dirty} suite${counts.dirty === 1 ? '' : 's'} still dirty for the morning crew.` });

    const order = { high: 0, medium: 1, low: 2 };
    items.sort((a, b) => order[a.severity] - order[b.severity]);
    return { date: day, generatedAt: at, counts, items };
}

/** Plain text for the handover note (copy, print or read aloud). */
export function nightAuditText(audit, PROPERTY = {}) {
    const c = audit.counts;
    const lines = [
        `Night audit · ${PROPERTY.shortName || PROPERTY.name || 'Front desk'} · ${audit.date}`,
        `Occupied ${c.occupied}/${c.total} (${c.occupancyPct}%) · Ready ${c.ready} · Dirty ${c.dirty} · Cleaning ${c.cleaning} · Out of order ${c.outOfOrder}`,
        ''
    ];
    if (audit.items.length === 0) lines.push('Nothing open. Clean handover.');
    else {
        lines.push('To act on:');
        audit.items.forEach(item => lines.push(`- ${item.text}`));
    }
    return lines.join('\n');
}

// ── Printable paperwork ──────────────────────────────────────────────────
export function escapeHtml(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

const PRINT_STYLE = `
  body { font-family: Helvetica, Arial, sans-serif; color: #111; margin: 32px; }
  h1 { font-size: 20px; margin: 0 0 2px; }
  .sub { color: #555; font-size: 12px; margin-bottom: 18px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  td { padding: 6px 4px; border-bottom: 1px solid #ddd; vertical-align: top; }
  td.k { color: #555; width: 38%; }
  .total td { font-weight: bold; border-top: 2px solid #111; }
  .sign { margin-top: 36px; display: flex; gap: 32px; font-size: 12px; }
  .sign div { flex: 1; border-top: 1px solid #111; padding-top: 4px; }
  .fine { font-size: 11px; color: #444; margin-top: 16px; line-height: 1.5; }
  ul { padding-left: 18px; font-size: 13px; line-height: 1.6; }
`;

/**
 * The guest registration card the desk used to fill by hand. It shows the ID
 * type and last 4 only, and no card number ever reaches it. The guest signs
 * the printed copy.
 */
export function registrationCardHtml(draft, summary, PROPERTY = {}, now = new Date()) {
    const d = draft || emptyRegistration();
    const { quote, room } = summary;
    const idLabel = (ID_TYPES.find(t => t.id === d.idType) || {}).label || 'Photo ID';
    const pay = (PAYMENT_METHODS.find(p => p.id === d.payment) || {}).label || '';
    const rows = [
        ['Guest', d.guestName],
        ['Phone', d.phone || '—'],
        ['Suite', room ? `${room.id}${room.type ? ` · ${room.type}` : ''}` : '—'],
        ['Arrive', isoDate(now)],
        ['Depart', checkOutDate(quote.nights, now)],
        ['Stay', quote.planLabel ? `${quote.planLabel} (${quote.nights} nights)` : `${quote.nights} night${quote.nights === 1 ? '' : 's'} × $${quote.rate.toFixed(2)}`],
        ['Vehicle', d.noVehicle ? 'None' : [d.vehiclePlate, d.vehicleDesc].filter(Boolean).join(' · ') || '—'],
        ['ID', d.idType ? `${idLabel} ending ${d.idLast4}` : '—'],
        ['Payment', pay || '—'],
        ['Room', `$${quote.roomTotal.toFixed(2)}`],
        [quote.taxExempt ? 'Hotel tax (30+ nights, exempt)' : `Hotel tax ${Math.round(HOT_TOTAL_RATE * 100)}%`, `$${quote.tax.toFixed(2)}`]
    ];
    const body = rows.map(([k, v]) => `<tr><td class="k">${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`).join('');
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Registration card</title><style>${PRINT_STYLE}</style></head><body>
<h1>Guest registration card</h1>
<div class="sub">${escapeHtml(PROPERTY.name)} · ${escapeHtml(PROPERTY.address)}, ${escapeHtml(PROPERTY.city)} · ${escapeHtml(PROPERTY.deskPhone)}</div>
<table>${body}<tr class="total"><td class="k">Total</td><td>$${quote.total.toFixed(2)}${quote.dueAtDesk === 0 ? ' (prepaid)' : ''}</td></tr></table>
<p class="fine">Check-in ${escapeHtml(PROPERTY.checkIn)} · Check-out ${escapeHtml(PROPERTY.checkOut)}. I agree to the house rules and to pay all charges for my stay.</p>
<div class="sign"><div>Guest signature</div><div>Date</div><div>Desk initials</div></div>
</body></html>`;
}

export function nightAuditHtml(audit, PROPERTY = {}) {
    const c = audit.counts;
    const items = audit.items.length
        ? `<ul>${audit.items.map(item => `<li>${escapeHtml(item.text)}</li>`).join('')}</ul>`
        : '<p>Nothing open. Clean handover.</p>';
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Night audit</title><style>${PRINT_STYLE}</style></head><body>
<h1>Night audit</h1>
<div class="sub">${escapeHtml(PROPERTY.name)} · ${escapeHtml(audit.date)}</div>
<table>
<tr><td class="k">Occupied</td><td>${c.occupied} of ${c.total} (${c.occupancyPct}%)</td></tr>
<tr><td class="k">Ready</td><td>${c.ready}</td></tr>
<tr><td class="k">Dirty</td><td>${c.dirty}</td></tr>
<tr><td class="k">Cleaning</td><td>${c.cleaning}</td></tr>
<tr><td class="k">Out of order</td><td>${c.outOfOrder}</td></tr>
</table>
<h1 style="margin-top:22px;font-size:16px">To act on</h1>
${items}
<div class="sign"><div>Night auditor</div><div>Morning desk</div></div>
</body></html>`;
}
