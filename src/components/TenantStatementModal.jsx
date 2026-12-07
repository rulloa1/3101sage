import React, { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { StaffGuestPortal } from './GuestPortal';
import { money, statementUrl } from '../services/folioService';

function dollars(value) {
    return money(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text);
    }
    return new Promise((resolve, reject) => {
        try {
            const area = document.createElement('textarea');
            area.value = text;
            area.setAttribute('readonly', '');
            area.style.position = 'fixed';
            area.style.top = '-1000px';
            document.body.appendChild(area);
            area.select();
            const ok = document.execCommand('copy');
            document.body.removeChild(area);
            ok ? resolve() : reject(new Error('copy failed'));
        } catch (error) {
            reject(error);
        }
    });
}

export default function TenantStatementModal({ isOpen, statement, portalStatement, room, onClose, showToast }) {
    const [copied, setCopied] = useState(false);

    const url = useMemo(() => (statement ? statementUrl(statement) : ''), [statement]);

    // A QR keeps the desk from spelling out a long link to a guest. The payload
    // is the statement itself, so nothing has to be fetched to render it.
    const qrMarkup = useMemo(() => {
        if (!url) return '';
        try {
            const qr = qrcode(0, 'M');
            qr.addData(url);
            qr.make();
            return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: 'Guest balance statement' });
        } catch (error) {
            return '';
        }
    }, [url]);

    if (!isOpen || !statement) return null;

    const balance = statement.balance;
    const settled = balance <= 0;

    const handleCopy = () => {
        copyText(url)
            .then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2200);
            })
            .catch(() => {
                if (showToast) showToast('Copy blocked — select the link to copy it', 'fa-triangle-exclamation text-rose-400');
            });
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tenant-statement-title"
            className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-shell-950/85 p-4 backdrop-blur-sm"
            onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
        >
            <div className="animate-scaleIn max-h-[92vh] w-full max-w-md space-y-4 overflow-y-auto rounded-xl border border-fg/[0.08] bg-shell-850 p-6 shadow-rail">
                <div className="flex items-start justify-between gap-3 border-b border-fg/[0.07] pb-3">
                    <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border border-fg/[0.08] bg-fg/[0.06] text-lg text-brand-300">
                            <i className="fa-solid fa-qrcode" aria-hidden="true"></i>
                        </div>
                        <div>
                            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-fg-subtle">
                                Suite {statement.room} · guest statement
                            </p>
                            <h3 id="tenant-statement-title" className="mt-1 font-display text-[21px] leading-none text-fg">
                                Scan to show the balance
                            </h3>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close guest statement"
                        className="flex h-8 w-8 flex-shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-muted transition hover:bg-fg/[0.07] hover:text-fg"
                    >
                        <i className="fa-solid fa-xmark"></i>
                    </button>
                </div>

                <div className="flex items-center justify-between rounded-md border border-fg/[0.08] bg-fg/[0.03] px-3 py-2">
                    <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-fg-subtle">Amount due</p>
                        <p className={`font-display text-[24px] leading-none tabular-nums ${settled ? 'text-emerald-200' : 'text-fg'}`}>
                            ${dollars(Math.abs(balance))}
                        </p>
                    </div>
                    <div className="text-right">
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-fg-subtle">Guest</p>
                        <p className="max-w-[150px] truncate text-[12px] font-semibold text-fg-2">
                            {statement.guest || 'Not named'}
                        </p>
                        <p className="text-[10.5px] text-fg-subtle">{room ? room.type : statement.type}</p>
                    </div>
                </div>

                <div className="flex flex-col items-center gap-2 rounded-lg border border-fg/[0.08] bg-fg/[0.03] p-4">
                    {qrMarkup ? (
                        <div
                            className="w-[200px] rounded-md bg-white p-2 [&_svg]:block [&_svg]:h-auto [&_svg]:w-full"
                            // The QR is generated locally from the statement link.
                            dangerouslySetInnerHTML={{ __html: qrMarkup }}
                            aria-label="QR code for the guest balance page"
                        />
                    ) : (
                        <p className="py-8 text-[11px] font-semibold text-rose-200">Could not draw the QR code.</p>
                    )}
                    <p className="text-center text-[10.5px] leading-relaxed text-fg-muted">
                        The guest scans this with their phone camera. The page shows only this suite: charges, payments and what is left.
                    </p>
                </div>

                <StaffGuestPortal key={statement.room} statement={portalStatement} />

                <div className="space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-subtle">Or send the link</p>
                    <p
                        className="truncate rounded-md border border-fg/[0.08] bg-shell-900 px-2 py-2 font-mono text-[10px] text-fg-muted"
                        title={url}
                    >
                        {url}
                    </p>
                </div>

                <div className="flex flex-wrap justify-end gap-2 border-t border-fg/[0.07] pt-3">
                    <a
                        href={`sms:?&body=${encodeURIComponent(`Your balance for suite ${statement.room} at ${statement.address || '3101 Sage Rd'}: ${url}`)}`}
                        className="flex cursor-pointer items-center gap-1.5 rounded-md border border-fg/[0.12] bg-fg/[0.05] px-3 py-2 text-[11px] font-semibold text-fg-2 transition hover:bg-fg/[0.09]"
                    >
                        <i className="fa-solid fa-comment-sms text-[10px]" aria-hidden="true"></i>
                        Text it
                    </a>
                    <button
                        type="button"
                        onClick={handleCopy}
                        className="flex cursor-pointer items-center gap-1.5 rounded-md border border-fg/[0.12] bg-fg/[0.05] px-3 py-2 text-[11px] font-semibold text-fg-2 transition hover:bg-fg/[0.09]"
                    >
                        <i className={`fa-solid ${copied ? 'fa-check text-emerald-400' : 'fa-copy'}`} aria-hidden="true"></i>
                        {copied ? 'Copied' : 'Copy link'}
                    </button>
                    <a
                        href={url}
                        target={import.meta.env.VITE_DEMO ? undefined : '_blank'}
                        rel="noreferrer"
                        className="flex cursor-pointer items-center gap-1.5 rounded-md bg-brand-600 px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-brand-500"
                    >
                        <i className="fa-solid fa-arrow-up-right-from-square text-[10px]" aria-hidden="true"></i>
                        Preview
                    </a>
                </div>
            </div>
        </div>
    );
}

