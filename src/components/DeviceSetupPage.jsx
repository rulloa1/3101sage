import React, { useState } from 'react';
import { redeemSetupCode } from '../services/whatsappService';
import { setStaffKey, getStaffKey } from '../services/staffKey';
import { readInventory, toRoomCsv } from '../constants/inventory';
import { BRAND } from '../constants/brand';

// Opened from a device-setup QR (#device-setup=<code>). Rendered on its own,
// before the dashboard and its sync socket start, so a device that already
// holds a room list can save a copy before it joins the shared list.
function downloadCsv(name, content) {
    try {
        const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return true;
    } catch (e) {
        return false;
    }
}

function openDashboard() {
    window.location.replace(`${window.location.pathname}${window.location.search}`);
}

export default function DeviceSetupPage({ code }) {
    const inventory = readInventory();
    const localRooms = inventory.source === 'imported' ? inventory.rooms : [];
    const [saved, setSaved] = useState(false);
    const [state, setState] = useState({ busy: false, error: '' });
    const alreadySignedIn = Boolean(getStaffKey());

    const signIn = async () => {
        setState({ busy: true, error: '' });
        try {
            const key = await redeemSetupCode(code);
            setStaffKey(key);
            openDashboard();
        } catch (e) {
            setState({ busy: false, error: e?.message || 'Could not sign in. Ask for a new code.' });
        }
    };

    const saveCopy = () => {
        const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
        if (downloadCsv(`room-list-backup-${stamp}.csv`, toRoomCsv(localRooms))) setSaved(true);
    };

    return (
        <main className="flex min-h-screen items-center justify-center bg-shell-950 p-4 text-fg">
            <section aria-labelledby="setup-title" className="w-full max-w-md space-y-4 rounded-xl border border-fg/[0.08] bg-shell-850 p-6 shadow-rail">
                <div className="flex items-center gap-3">
                    {BRAND.logo && <img src={BRAND.logo} alt={BRAND.name} className="h-9 w-auto rounded" />}
                    <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-subtle">RoomSync Pro</p>
                        <h1 id="setup-title" className="font-display text-[22px] leading-tight">Sign in this device</h1>
                    </div>
                </div>

                <p className="text-[13px] leading-relaxed text-fg-3">
                    This connects the device to live sync, messages and Desk Copilot, the same as entering the staff key.
                </p>

                {alreadySignedIn && (
                    <p className="rounded-md border border-fg/[0.1] bg-fg/[0.04] p-3 text-[12px] text-fg-3">
                        This device already has a staff key. Signing in replaces it with the current one.
                    </p>
                )}

                {localRooms.length > 0 && (
                    <div className="space-y-2 rounded-md border border-amber-400/40 bg-amber-500/[0.08] p-3.5">
                        <p className="text-[12.5px] font-bold text-amber-200">This device has its own room list ({localRooms.length} rooms)</p>
                        <p className="text-[12px] leading-relaxed text-fg-3">
                            Once signed in, it switches to the shared list from the other devices, which can replace what is here.
                            Save a copy first so nothing is lost.
                        </p>
                        <button type="button" onClick={saveCopy}
                            className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-amber-400/50 bg-amber-400/10 px-3 py-2 text-[12px] font-bold text-amber-100 hover:bg-amber-400/20">
                            <i className={`fa-solid ${saved ? 'fa-check' : 'fa-download'}`} aria-hidden="true"></i>
                            {saved ? 'Copy saved to Downloads' : 'Save a copy of this room list'}
                        </button>
                    </div>
                )}

                {state.error && <p role="alert" className="text-[12.5px] font-semibold text-rose-300">{state.error}</p>}

                <div className="flex flex-wrap justify-end gap-2 border-t border-fg/[0.07] pt-3">
                    <button type="button" onClick={openDashboard}
                        className="min-h-10 cursor-pointer rounded-md px-3.5 py-2 text-[12px] font-semibold text-fg-muted hover:bg-fg/[0.06] hover:text-fg">
                        Not now
                    </button>
                    <button type="button" onClick={signIn} disabled={state.busy || (localRooms.length > 0 && !saved)}
                        className="min-h-10 cursor-pointer rounded-md bg-brand-600 px-4 py-2 text-[12px] font-bold text-white hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-50">
                        {state.busy ? 'Signing in…' : 'Sign in this device'}
                    </button>
                </div>
                {localRooms.length > 0 && !saved && (
                    <p className="text-right text-[11px] text-fg-subtle">Save a copy of the room list to continue.</p>
                )}
            </section>
        </main>
    );
}
