import React, { useState } from 'react';
import { PROPERTY } from '../constants/brand';

const stages = [
    { title: 'Direct booking', description: 'Guests choose dates and party size, then review available suites and the total before confirming.', dependency: 'Connect live availability, rates, and a booking provider to enable direct confirmation.' },
    { title: 'Digital check-in', description: 'A reception QR code opens the guest check-in flow. Staff match the reservation before issuing a key.', dependency: 'Connect reservation lookup and the property’s approved check-in and key issuance process.' },
    { title: 'Stay add-ons', description: 'Guests can review available upgrades, see the total, and skip to check-in.', dependency: 'Load approved add-ons and prices before accepting payments.' },
    { title: 'Housekeeping turnover', description: 'Walk through the controls a housekeeper would use after receiving a turnover alert.' },
    { title: 'Departure and review', description: 'Preview the checkout message and the invitation guests would receive to share feedback.' },
    { title: 'Night audit', description: 'Review the day’s room revenue, payments, fees, and reconciled payouts.', dependency: 'Connect booking and processor settlement records before showing totals or payouts.' }
];

const checklist = ['Replace bed linen', 'Clean the bathroom and replace towels', 'Restock approved guest supplies'];
const button = 'rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';

function TurnoverPreview() {
    const [status, setStatus] = useState('Ready to start');
    const [done, setDone] = useState([]);
    const [photoCount, setPhotoCount] = useState(0);
    const cleaning = status === 'Cleaning in progress';

    return (
        <div className="space-y-4">
            <p role="status" className="font-semibold text-fg">{status}</p>
            {status === 'Ready to start' && <button type="button" className={button} onClick={() => setStatus('Cleaning in progress')}>Start cleaning</button>}
            {cleaning && <>
                <fieldset className="space-y-2">
                    <legend className="mb-2 font-semibold text-fg">Turnover checklist</legend>
                    {checklist.map(task => (
                        <label key={task} className="flex items-center gap-2">
                            <input type="checkbox" checked={done.includes(task)} onChange={event => {
                                setDone(event.target.checked ? [...done, task] : done.filter(item => item !== task));
                            }} />
                            {task}
                        </label>
                    ))}
                </fieldset>
                <label className="block">
                    Bed and bathroom photos
                    <input type="file" accept="image/*" multiple className="mt-1 block max-w-full text-sm"
                        onChange={event => setPhotoCount([...event.target.files].filter(file => file.type.startsWith('image/')).length)} />
                </label>
                <p className="text-sm text-fg-muted">{photoCount} selected. Photos stay on your device in this preview.</p>
                <button type="button" className={button} disabled={done.length !== checklist.length || photoCount < 2}
                    onClick={() => setStatus('Ready for front-desk inspection')}>Submit for inspection</button>
            </>}
        </div>
    );
}

function DeparturePreview() {
    const [open, setOpen] = useState(false);
    return (
        <div className="space-y-4">
            <div className="rounded-xl border border-fg/10 bg-shell-900 p-4">
                <p className="font-semibold text-fg">Thanks for staying at {PROPERTY.address}.</p>
                <p className="mt-2">We’d appreciate an honest review of your stay on Google.</p>
            </div>
            <button type="button" className={button} aria-expanded={open} onClick={() => setOpen(!open)}>
                {open ? 'Hide review destination' : 'Preview review button'}
            </button>
            {open && <p role="status" className="text-sm text-fg-muted">Add the property’s verified Google review link to enable this button for guests.</p>}
        </div>
    );
}

export default function OperationsPrototype() {
    const [step, setStep] = useState(0);
    const stage = stages[step];
    return (
        <main className="min-h-screen bg-shell-950 px-4 py-8 text-fg-2">
            <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-[220px_1fr]">
                <header className="md:col-span-2">
                    <a href="#" className="text-sm font-semibold text-brand-400">Back to dashboard</a>
                    <h1 className="mt-3 font-display text-3xl text-fg">3101 Sage operations prototype</h1>
                    <p className="mt-2 text-sm text-fg-muted">Preview the guest and staff workflows. Actions here stay in the preview.</p>
                </header>
                <nav aria-label="Operational stages" className="flex flex-wrap gap-2 self-start md:flex-col">
                    {stages.map((item, index) => <button key={item.title} type="button" aria-current={index === step ? 'step' : undefined}
                        onClick={() => setStep(index)}
                        className={`rounded-lg border border-fg/10 px-3 py-2 text-left text-sm font-semibold ${index === step ? 'bg-brand-600 text-white' : 'bg-shell-850 text-fg-2'}`}>
                        {item.title}
                    </button>)}
                </nav>
                <section aria-labelledby="stage-title" className="space-y-5 rounded-xl border border-fg/10 bg-shell-850 p-5 sm:p-7">
                    <h2 id="stage-title" className="font-display text-2xl text-fg">{stage.title}</h2>
                    <p>{stage.description}</p>
                    {stage.dependency && <p className="text-sm text-fg-muted">{stage.dependency}</p>}
                    {step === 3 && <TurnoverPreview />}
                    {step === 4 && <DeparturePreview />}
                </section>
            </div>
        </main>
    );
}
