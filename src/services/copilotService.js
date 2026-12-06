// Desk Copilot client. Builds a privacy-safe snapshot of the property for the
// AI (suite numbers, statuses, counts and policies; never guest names, phone
// numbers, ID details or the Wi-Fi password) and sends the staff question to
// the Worker's /copilot route with the staff key.
import { WORKER_BASE, isWorkerConfigured } from '../constants/integrations';
import { PROPERTY } from '../constants/brand';
import { HOT_TOTAL_RATE, PERMANENT_RESIDENT_NIGHTS } from './taxService';
import { getStaffKey } from './staffKey';
import { isoDate } from './checkInService';

export const COPILOT_ROLES = [
    { id: 'desk', icon: 'fa-solid fa-bell-concierge', en: 'Front desk', es: 'Recepción' },
    { id: 'housekeeping', icon: 'fa-solid fa-broom', en: 'Housekeeping', es: 'Limpieza' },
    { id: 'revenue', icon: 'fa-solid fa-chart-line', en: 'Rates & revenue', es: 'Tarifas' },
    { id: 'maintenance', icon: 'fa-solid fa-screwdriver-wrench', en: 'Maintenance', es: 'Mantenimiento' }
];

export const SUGGESTED_PROMPTS = {
    desk: {
        en: ['A walk-in wants 2 queens tonight. Which ready suite?', 'How do I handle a guest who says the room is not clean?', 'Draft a polite late check-out reply.'],
        es: ['Un walk-in quiere 2 queen esta noche. ¿Qué suite lista?', '¿Cómo atiendo a un huésped que dice que la habitación no está limpia?', 'Redacta una respuesta amable para salida tarde.']
    },
    housekeeping: {
        en: ['Which rooms should we clean first right now?', 'Split the dirty rooms between 2 cleaners.', 'What should the inspection cover before a room is marked ready?'],
        es: ['¿Qué habitaciones limpiamos primero ahora?', 'Divide las habitaciones sucias entre 2 camaristas.', '¿Qué revisar antes de marcar una habitación lista?']
    },
    revenue: {
        en: ['How full are we tonight?', 'What should a 30-night stay cost vs. nightly?', 'Explain the hotel tax on a 3-night stay at $132.'],
        es: ['¿Qué tan llenos estamos esta noche?', '¿Cuánto cobrar 30 noches vs. por noche?', 'Explica el impuesto en 3 noches a $132.']
    },
    maintenance: {
        en: ['Which out-of-order rooms should we fix first?', 'AC is not cooling in a suite. What do I check first?', 'When should I call a vendor instead of fixing it in-house?'],
        es: ['¿Qué habitaciones fuera de servicio arreglamos primero?', 'El A/C no enfría. ¿Qué reviso primero?', '¿Cuándo llamar a un técnico externo?']
    }
};

const ids = (list) => list.map(room => room.id);

/** Everything the AI may know about the property right now. No guest PII. */
export function buildOpsSnapshot(rooms = [], reservations = [], today = new Date()) {
    const day = isoDate(today);
    const by = (status) => rooms.filter(room => room.status === status);
    const now = today.getTime();
    const ready = by('clean');
    const typesReady = {};
    ready.forEach(room => { typesReady[room.type] = (typesReady[room.type] || 0) + 1; });
    const arrivals = reservations.filter(r => r.status === 'upcoming' && r.checkIn === day);
    const departures = reservations.filter(r => r.status === 'checked-in' && r.checkOut === day);
    const inHouse = reservations.filter(r => r.status === 'checked-in');

    return {
        date: day,
        totalRooms: rooms.length,
        counts: {
            ready: ready.length,
            occupied: by('occupied').length,
            dirty: by('dirty').length,
            cleaning: by('cleaning').length,
            outOfOrder: by('maintenance').length
        },
        occupancyPct: rooms.length ? Math.round((by('occupied').length / rooms.length) * 100) : 0,
        readySuites: ready.slice(0, 40).map(room => ({ id: room.id, type: room.type, floor: room.floor })),
        readyByType: typesReady,
        dirtySuites: ids(by('dirty')).slice(0, 60),
        cleaningSuites: by('cleaning').slice(0, 30).map(room => ({
            id: room.id,
            minutes: room.cleaningStartedAt ? Math.max(0, Math.round((now - room.cleaningStartedAt) / 60000)) : null
        })),
        outOfOrderSuites: by('maintenance').slice(0, 30).map(room => ({ id: room.id, note: String(room.notes || '').slice(0, 80) })),
        arrivalsToday: { count: arrivals.length, unassigned: arrivals.filter(r => !r.roomId).length, suites: arrivals.map(r => r.roomId).filter(Boolean) },
        departuresToday: { count: departures.length, suites: departures.map(r => r.roomId).filter(Boolean) },
        inHouseReservations: inHouse.length,
        policies: {
            checkIn: PROPERTY.checkIn,
            checkOut: PROPERTY.checkOut,
            hotelTax: `${Math.round(HOT_TOTAL_RATE * 100)}% Houston hotel occupancy tax; stays of ${PERMANENT_RESIDENT_NIGHTS}+ nights are exempt`,
            address: `${PROPERTY.address}, ${PROPERTY.city}`
        }
    };
}

export class CopilotError extends Error {
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}

export async function askCopilot({ role, question, history = [], context }) {
    if (!isWorkerConfigured()) throw new CopilotError('not_configured', 'The property Worker is not set up on this site.');
    const key = getStaffKey();
    if (!key) throw new CopilotError('needs_key', 'Enter the staff key to use Desk Copilot.');
    let res;
    try {
        res = await fetch(`${WORKER_BASE}/copilot`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
            body: JSON.stringify({ role, question, history: history.slice(-8), context })
        });
    } catch (e) {
        throw new CopilotError('offline', 'Could not reach the property Worker. Check the internet connection.');
    }
    if (res.status === 401) throw new CopilotError('needs_key', 'The staff key was not accepted.');
    if (res.status === 404) throw new CopilotError('not_deployed', 'Desk Copilot is not switched on yet: the Worker needs to be redeployed.');
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new CopilotError('failed', data.error || `Copilot request failed (${res.status}).`);
    return String(data.answer || '');
}
