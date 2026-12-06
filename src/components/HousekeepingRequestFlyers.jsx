import React, { useMemo } from 'react';
import BrandMark from './BrandMark';
import qrcode from 'qrcode-generator';
import { OYO_LOGO, PROPERTY, LOCATION_LINE, BRAND } from '../constants/brand';

function flyerUrl(roomId) {
    return `${window.location.origin}${window.location.pathname}#guest-room=${roomId}`;
}

function FlyerCard({ room }) {
    const url = flyerUrl(room.id);
    const qrMarkup = useMemo(() => {
        try {
            const qr = qrcode(0, 'M');
            qr.addData(url);
            qr.make();
            return qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true, alt: `Suite ${room.id} guest dashboard` });
        } catch (e) {
            return '';
        }
    }, [url, room.id]);

    return (
        <div className="flyer-card overflow-hidden rounded-xl border border-ink-900/15 bg-bone-50 text-center text-ink-900">
            <div className="h-1.5 bg-brand-600" aria-hidden="true"></div>
            <div className="space-y-2.5 p-5">
                <BrandMark className="mx-auto h-6 w-auto" />
                <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-brass-700">
                    {BRAND.name} &middot; 3101 Sage Road
                </p>
                <h3 className="font-display text-[26px] leading-none text-ink-900">Your stay at {BRAND.name}</h3>
                <p className="text-sm text-brass-700">Suite {room.id}</p>
                <div
                    className="mx-auto w-[150px] [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: qrMarkup }}
                />
                <p className="text-[10.5px] leading-snug text-stone-600">
                    Scan to open your guest dashboard.
                    <br />
                    Ask the front desk for your access code.
                </p>
                <p className="text-[10.5px] text-stone-600">Balance &amp; payments · Towels · Do Not Disturb</p>
                <p className="text-[10.5px] font-semibold">Front desk (832) 834-0203</p>
                <a href={url} target="_blank" rel="noopener noreferrer" className="text-[10.5px] font-semibold text-brass-700 underline">
                    Open page
                </a>
                <p className="border-t border-stone-200 pt-2 text-[9.5px] leading-snug text-stone-500">
                    {PROPERTY.name}
                    <br />
                    {LOCATION_LINE}
                </p>
            </div>
        </div>
    );
}

export default function HousekeepingRequestFlyers({ isOpen, onClose, rooms, dict }) {
    if (!isOpen) return null;

    const handlePrint = () => window.print();

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="flyers-modal-title"
            className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-shell-950/85 p-4 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
            <div className="animate-scaleIn flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-fg/[0.08] bg-shell-850 shadow-rail">
                <div className="screen-only flex items-start justify-between gap-3 border-b border-fg/[0.07] px-6 pb-4 pt-5">
                    <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border border-fg/[0.08] bg-fg/[0.06] text-lg text-brand-300">
                            <i className="fa-solid fa-qrcode"></i>
                        </div>
                        <div>
                            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-fg-subtle">{dict.flyersTitle}</p>
                            <h3 id="flyers-modal-title" className="mt-1 font-display text-[21px] leading-none text-fg">{dict.flyersSubtitle}</h3>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close flyers"
                        className="flex h-8 w-8 flex-shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-muted transition hover:bg-fg/[0.07] hover:text-fg"
                    >
                        <i className="fa-solid fa-xmark"></i>
                    </button>
                </div>

                <div id="printableFlyersArea" className="flex-1 overflow-y-auto bg-shell-900 p-5">
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                        {rooms.map((room) => <FlyerCard key={room.id} room={room} />)}
                    </div>
                </div>

                <div className="screen-only flex items-center justify-between gap-3 border-t border-fg/[0.07] bg-shell-850 px-6 py-3.5">
                    <p className="text-[10.5px] text-fg-subtle">{rooms.length} suites &middot; {PROPERTY.shortName} &middot; {LOCATION_LINE}</p>
                    <div className="flex gap-2">
                        <button type="button" onClick={onClose} className="cursor-pointer rounded-md px-3.5 py-2 text-[11px] font-semibold text-fg-muted transition hover:bg-fg/[0.06] hover:text-fg">
                            Close
                        </button>
                        <button
                            type="button"
                            onClick={handlePrint}
                            className="flex cursor-pointer items-center gap-1.5 rounded-md bg-brand-600 px-4 py-2 text-[11px] font-semibold text-white shadow-sm transition hover:bg-brand-500 active:scale-[0.98]"
                        >
                            <i className="fa-solid fa-print"></i> <span>{dict.flyersPrint}</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
