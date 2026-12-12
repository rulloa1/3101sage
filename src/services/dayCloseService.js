// CLOSE THE DAY
// Big hotel systems run a night audit: a long report a trained auditor reads
// line by line. A small property needs the opposite: only the things that are
// wrong, each tied to a suite, so whoever is on the desk at night can fix them
// before handing over. This checks the board, the bookings, the folios, the
// cash drawer and the repair log against each other and returns just the
// exceptions, most urgent first.
//
// Pure function, nothing stored. Guest names are never put in the output, so
// the summary is safe to paste into a staff chat.

import { folioTotals, getFolio, money } from './folioService.js';
import { isOverdue } from './maintenanceService.js';

export const CHECKOUT_HOUR = 11; // 11 AM checkout, as on the keycard slip
export const ARRIVAL_CUTOFF_HOUR = 18; // after 6 PM an unarrived booking is worth a call
export const LONG_CLEAN_MINUTES = 90;

const OCCUPIED_STATES = ['occupied', 'dnd'];

function localISO(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const SEVERITY_RANK = { high: 0, medium: 1, low: 2 };

export function dayCloseExceptions({
    rooms = [],
    reservations = [],
    ledger = null,
    tickets = [],
    today = localISO(),
    now = Date.now()
} = {}) {
    const out = [];
    const hour = new Date(now).getHours();
    const roomById = new Map(rooms.map(r => [Number(r.id), r]));
    const active = reservations.filter(r => r && r.status !== 'cancelled');

    active.forEach((r) => {
        const roomId = r.roomId == null ? null : Number(r.roomId);
        if (r.status === 'upcoming') {
            if (r.checkIn < today) {
                out.push({ kind: 'no-show', severity: 'high', reservationId: r.id, roomId, date: r.checkIn });
            } else if (r.checkIn === today && hour >= ARRIVAL_CUTOFF_HOUR) {
                out.push({ kind: 'arrival-pending', severity: 'medium', reservationId: r.id, roomId });
            }
        }
        if (r.status === 'checked-in') {
            if (r.checkOut < today) {
                out.push({ kind: 'overstay', severity: 'high', reservationId: r.id, roomId, date: r.checkOut });
            } else if (r.checkOut === today && hour >= CHECKOUT_HOUR) {
                out.push({ kind: 'late-departure', severity: 'medium', reservationId: r.id, roomId });
            }
            const room = roomId == null ? null : roomById.get(roomId);
            if (room && !OCCUPIED_STATES.includes(room.status) && room.status !== 'maintenance') {
                out.push({ kind: 'board-shows-empty', severity: 'high', reservationId: r.id, roomId, status: room.status });
            }
        }
    });

    // Occupied on the board but no checked-in booking. Many stays come from OYO
    // and are never typed in here, so this is one grouped, low line, not a
    // flood of alarms.
    const housed = new Set(active.filter(r => r.status === 'checked-in' && r.roomId != null).map(r => Number(r.roomId)));
    const unbooked = rooms.filter(r => r.status === 'occupied' && !housed.has(Number(r.id))).map(r => Number(r.id));
    if (unbooked.length) {
        out.push({ kind: 'occupied-no-booking', severity: 'low', roomIds: unbooked, count: unbooked.length });
    }

    if (ledger) {
        rooms.forEach((room) => {
            if (OCCUPIED_STATES.includes(room.status)) return;
            const balance = folioTotals(getFolio(ledger, room.id)).balance;
            if (balance > 0) out.push({ kind: 'balance-on-empty-suite', severity: 'high', roomId: Number(room.id), amount: balance });
        });
        const undropped = (ledger.envelopes || [])
            .filter(e => !e.droppedAt)
            .reduce((sum, e) => sum + money(e.amount), 0);
        if (undropped > 0) out.push({ kind: 'cash-not-dropped', severity: 'medium', amount: money(undropped) });
    }

    rooms.forEach((room) => {
        if (room.status !== 'cleaning' || !room.cleaningStartedAt) return;
        const minutes = Math.round((now - Number(room.cleaningStartedAt)) / 60000);
        if (minutes >= LONG_CLEAN_MINUTES) out.push({ kind: 'long-clean', severity: 'medium', roomId: Number(room.id), minutes });
    });

    tickets.forEach((t) => {
        if (isOverdue(t, now)) {
            out.push({ kind: 'overdue-repair', severity: t.priority === 'urgent' ? 'high' : 'medium', roomId: t.roomId, ticketId: t.id, issue: t.issue });
        }
    });

    return out
        .map((item, i) => ({ ...item, i }))
        .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.i - b.i)
        .map(({ i, ...item }) => item);
}

const LINE = {
    'no-show': e => `Suite ${e.roomId ?? '(none)'}: booking for ${e.date} never arrived. Mark it no-show or cancel.`,
    'arrival-pending': e => `Suite ${e.roomId ?? '(none)'}: today's arrival has not checked in. Call the guest.`,
    overstay: e => `Suite ${e.roomId ?? '?'}: stay ended ${e.date} but the guest is still checked in. Extend or check out.`,
    'late-departure': e => `Suite ${e.roomId ?? '?'}: due out today and not checked out.`,
    'board-shows-empty': e => `Suite ${e.roomId}: guest is checked in but the board says ${e.status}. Fix the board.`,
    'occupied-no-booking': e => `${e.count} suite${e.count === 1 ? '' : 's'} show occupied with no booking on file (${e.roomIds.slice(0, 8).join(', ')}${e.count > 8 ? '…' : ''}).`,
    'balance-on-empty-suite': e => `Suite ${e.roomId}: empty but its folio still shows $${e.amount.toFixed(2)} owed.`,
    'cash-not-dropped': e => `$${e.amount.toFixed(2)} cash in open envelopes. Drop it before handover.`,
    'long-clean': e => `Suite ${e.roomId}: cleaning for ${e.minutes} min. Check on it or reset the status.`,
    'overdue-repair': e => `${e.roomId == null ? 'Common area' : `Suite ${e.roomId}`}: repair overdue (${e.issue || 'repair'}).`
};

const STATUS_ES = { clean: 'limpia', dirty: 'sucia', cleaning: 'en limpieza' };

const LINE_ES = {
    'no-show': e => `Suite ${e.roomId ?? '(sin asignar)'}: la reserva del ${e.date} nunca llegó. Márquela como no-show o cancélela.`,
    'arrival-pending': e => `Suite ${e.roomId ?? '(sin asignar)'}: la llegada de hoy no ha hecho check-in. Llame al huésped.`,
    overstay: e => `Suite ${e.roomId ?? '?'}: la estadía terminó el ${e.date} y el huésped sigue registrado. Extienda o haga check-out.`,
    'late-departure': e => `Suite ${e.roomId ?? '?'}: salida hoy y sin check-out.`,
    'board-shows-empty': e => `Suite ${e.roomId}: huésped registrado pero el tablero dice ${STATUS_ES[e.status] || e.status}. Corrija el tablero.`,
    'occupied-no-booking': e => `${e.count} suite${e.count === 1 ? '' : 's'} ocupada${e.count === 1 ? '' : 's'} sin reserva registrada (${e.roomIds.slice(0, 8).join(', ')}${e.count > 8 ? '…' : ''}).`,
    'balance-on-empty-suite': e => `Suite ${e.roomId}: vacía pero su folio aún debe $${e.amount.toFixed(2)}.`,
    'cash-not-dropped': e => `$${e.amount.toFixed(2)} en efectivo en sobres abiertos. Deposítelo antes del cambio de turno.`,
    'long-clean': e => `Suite ${e.roomId}: ${e.minutes} min limpiando. Revise o restablezca el estado.`,
    'overdue-repair': e => `${e.roomId == null ? 'Área común' : `Suite ${e.roomId}`}: reparación atrasada (${e.issue || 'reparación'}).`
};

export function describeException(e, lang = 'en') {
    const lines = lang === 'es' ? LINE_ES : LINE;
    return (lines[e.kind] || (() => e.kind))(e);
}

export function dayCloseSummary(exceptions, { today = localISO() } = {}) {
    if (!exceptions.length) return `RoomSync Pro — day close ${today}\nAll clear. Nothing to fix before handover.`;
    const high = exceptions.filter(e => e.severity === 'high').length;
    const head = `RoomSync Pro — day close ${today}\n${exceptions.length} to check${high ? `, ${high} urgent` : ''}:`;
    return [head, ...exceptions.map(e => `${e.severity === 'high' ? '!' : '-'} ${describeException(e)}`)].join('\n');
}
