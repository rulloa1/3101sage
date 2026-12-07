import React, { useCallback, useEffect, useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { issueSetupCode } from '../services/whatsappService';

// Shown on a device that already has the staff key. The QR opens the app on
// another device and signs it in with a one-time code that expires in 10
// minutes; the staff key itself is never in the QR or the link.
export function setupLink(code) {
    return `${window.location.origin}${window.location.pathname}#device-setup=${code}`;
}

export default function DeviceSetupModal({ isOpen, hasKey, currentLang, onClose, onNeedKey }) {
    const spanish = currentLang === 'es';
    const [state, setState] = useState({ code: '', expiresAt: 0, error: '', loading: false });
    const [now, setNow] = useState(Date.now());

    const fetchCode = useCallback(async () => {
        setState({ code: '', expiresAt: 0, error: '', loading: true });
        try {
            const { code, expiresAt } = await issueSetupCode();
            setState({ code, expiresAt, error: '', loading: false });
        } catch (e) {
            setState({
                code: '', expiresAt: 0, loading: false,
                error: e?.name === 'WhatsAppAuthError'
                    ? (spanish ? 'Este dispositivo necesita la clave del personal primero.' : 'This device needs the staff key first.')
                    : (spanish ? 'No se pudo crear el código. Revisa la conexión e inténtalo de nuevo.' : 'Could not make a code. Check the connection and try again.')
            });
        }
    }, [spanish]);

    useEffect(() => {
        if (isOpen && hasKey) fetchCode();
        if (!isOpen) setState({ code: '', expiresAt: 0, error: '', loading: false });
    }, [isOpen, hasKey, fetchCode]);

    useEffect(() => {
        if (!isOpen || !state.code) return undefined;
        const t = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(t);
    }, [isOpen, state.code]);

    useEffect(() => {
        if (!isOpen) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    const qrMarkup = useMemo(() => {
        if (!state.code) return '';
        try {
            const qr = qrcode(0, 'M');
            qr.addData(setupLink(state.code));
            qr.make();
            return qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true, alt: 'Device setup code' });
        } catch (e) {
            return '';
        }
    }, [state.code]);

    if (!isOpen) return null;

    const secondsLeft = Math.max(0, Math.round((state.expiresAt - now) / 1000));
    const expired = state.code && secondsLeft === 0;
    const clock = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;

    return (
        <div role="dialog" aria-modal="true" aria-labelledby="device-setup-title"
            className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-shell-950/85 p-4 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="animate-scaleIn w-full max-w-sm rounded-xl border border-fg/[0.08] bg-shell-850 p-6 text-center shadow-rail">
                <div className="flex items-start justify-between gap-3">
                    <h3 id="device-setup-title" className="font-display text-[20px] leading-tight text-fg">
                        {spanish ? 'Configurar otro dispositivo' : 'Set up another device'}
                    </h3>
                    <button type="button" onClick={onClose} aria-label={spanish ? 'Cerrar' : 'Close'}
                        className="flex h-10 w-10 flex-shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-muted hover:bg-fg/[0.07] hover:text-fg">
                        <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                    </button>
                </div>
                <p className="mt-1 text-left text-[12px] leading-relaxed text-fg-muted">
                    {spanish
                        ? 'Escanea con la cámara del otro dispositivo. Queda conectado sin escribir la clave. El código sirve una sola vez.'
                        : 'Scan with the other device’s camera. It signs in without typing the key. The code works once.'}
                </p>

                {!hasKey ? (
                    <div className="mt-4 space-y-3">
                        <p className="text-[12px] text-fg-3">{spanish ? 'Este dispositivo aún no tiene la clave del personal.' : 'This device doesn’t have the staff key yet.'}</p>
                        <button type="button" onClick={onNeedKey} className="min-h-10 cursor-pointer rounded-lg bg-brand-600 px-4 py-2 text-[12px] font-bold text-white hover:bg-brand-500">
                            {spanish ? 'Ingresar la clave' : 'Enter staff key'}
                        </button>
                    </div>
                ) : (
                    <div className="mt-4">
                        <div className="mx-auto flex aspect-square w-56 items-center justify-center rounded-lg bg-white p-2">
                            {state.loading && <i className="fa-solid fa-spinner fa-spin text-xl text-stone-500" aria-label={spanish ? 'Creando código' : 'Making code'}></i>}
                            {qrMarkup && !expired && (
                                <div className="w-full [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qrMarkup }} />
                            )}
                            {expired && <p className="px-4 text-[12px] font-semibold text-stone-700">{spanish ? 'Código vencido' : 'Code expired'}</p>}
                        </div>
                        <p role="status" className="mt-2 text-[11.5px] font-semibold tabular-nums text-fg-muted">
                            {state.code && !expired && (spanish ? `Vence en ${clock}` : `Expires in ${clock}`)}
                        </p>
                        {state.error && <p role="alert" className="mt-2 text-[12px] font-semibold text-rose-300">{state.error}</p>}
                        <button type="button" onClick={fetchCode} disabled={state.loading}
                            className="mt-3 min-h-10 cursor-pointer rounded-lg border border-fg/[0.12] bg-fg/[0.05] px-4 py-2 text-[12px] font-semibold text-fg-2 hover:bg-fg/[0.09] disabled:opacity-50">
                            {spanish ? 'Nuevo código' : 'New code'}
                        </button>
                        <p className="mt-3 text-left text-[11px] leading-relaxed text-fg-subtle">
                            {spanish
                                ? 'Muéstralo solo al personal. Quien lo escanee en los próximos 10 minutos queda conectado.'
                                : 'Show it to staff only: whoever scans it in the next 10 minutes is signed in.'}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
