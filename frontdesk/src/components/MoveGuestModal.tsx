import React, { useEffect, useMemo, useState } from 'react';
import { AppIcon } from './AppIcon';
import { Modal } from './Modal';
import { useProperty } from '../context/PropertyContext';
import { calcFolio, getSuiteSide } from '../lib/folioMath';

interface MoveGuestModalProps {
  open: boolean;
  onClose: () => void;
  initialFromSuiteId?: number;
  onMoved?: (summary: string, toSuiteId: number) => void;
  onOpenRoomList?: () => void;
}

export const MoveGuestModal: React.FC<MoveGuestModalProps> = ({
  open,
  onClose,
  initialFromSuiteId,
  onMoved,
  onOpenRoomList,
}) => {
  const { suites, folios, moveGuest } = useProperty();

  const occupiedSuites = useMemo(
    () => suites.filter(s => s.status === 'occupied'),
    [suites]
  );
  const cleanSuites = useMemo(
    () => suites.filter(s => s.status === 'clean'),
    [suites]
  );

  const occupiedOyo = useMemo(
    () => occupiedSuites.filter(s => getSuiteSide(s) === 'oyo'),
    [occupiedSuites]
  );
  const occupiedGarage = useMemo(
    () => occupiedSuites.filter(s => getSuiteSide(s) === 'garage'),
    [occupiedSuites]
  );
  const cleanOyo = useMemo(
    () => cleanSuites.filter(s => getSuiteSide(s) === 'oyo'),
    [cleanSuites]
  );
  const cleanGarage = useMemo(
    () => cleanSuites.filter(s => getSuiteSide(s) === 'garage'),
    [cleanSuites]
  );
  const hasGarageInventory = useMemo(
    () => suites.some(s => getSuiteSide(s) === 'garage'),
    [suites]
  );

  const [fromSuiteId, setFromSuiteId] = useState<number | ''>('');
  const [toSuiteId, setToSuiteId] = useState<number | ''>('');
  const [reason, setReason] = useState('');
  const [internalOnly, setInternalOnly] = useState(false);
  const [userToggledPrivacy, setUserToggledPrivacy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const defaultFrom =
      (initialFromSuiteId && occupiedSuites.some(s => s.id === initialFromSuiteId)
        ? initialFromSuiteId
        : occupiedSuites[0]?.id) ?? '';
    const defaultTo = cleanSuites.find(s => s.id !== defaultFrom)?.id ?? '';

    setFromSuiteId(defaultFrom);
    setToSuiteId(defaultTo);
    setReason('');
    setError('');
    setUserToggledPrivacy(false);

    const fromSuite = suites.find(s => s.id === defaultFrom);
    const toSuite = suites.find(s => s.id === defaultTo);
    const crossSide =
      Boolean(fromSuite && toSuite) && getSuiteSide(fromSuite) !== getSuiteSide(toSuite);
    setInternalOnly(crossSide);
  }, [open, initialFromSuiteId, occupiedSuites, cleanSuites, suites]);

  const selectedFrom = suites.find(s => s.id === fromSuiteId);
  const selectedTo = suites.find(s => s.id === toSuiteId);
  const fromSide = selectedFrom ? getSuiteSide(selectedFrom) : 'oyo';
  const toSide = selectedTo ? getSuiteSide(selectedTo) : 'oyo';
  const isCrossSide = Boolean(selectedFrom && selectedTo && fromSide !== toSide);

  useEffect(() => {
    if (!open || userToggledPrivacy) return;
    setInternalOnly(isCrossSide);
  }, [open, isCrossSide, userToggledPrivacy]);

  const sourceFolio = selectedFrom ? folios.find(f => f.id === selectedFrom.id) : undefined;
  const sourceCalc = sourceFolio ? calcFolio(sourceFolio) : null;
  const guestLabel =
    sourceFolio?.guest ||
    selectedFrom?.guestName ||
    selectedFrom?.note.replace(/^Guest:\s*/i, '').trim() ||
    'In-House Guest';
  const balanceToMove = sourceCalc ? sourceCalc.balance : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const fromId = Number(fromSuiteId);
    const toId = Number(toSuiteId);
    if (!fromId || !toId) {
      setError('Select both a current occupied suite and a clean destination suite.');
      return;
    }

    const res = moveGuest({
      fromSuiteId: fromId,
      toSuiteId: toId,
      reason: reason.trim(),
      internalOnly,
    });

    if (!res.ok) {
      setError(res.error || 'Could not complete guest transfer.');
      return;
    }

    const privacySuffix = internalOnly
      ? ' · Hidden from OYO side (logged in internal data)'
      : '';
    onMoved?.(
      `Moved ${guestLabel} from Suite ${fromId} → Suite ${toId} ($${balanceToMove.toFixed(
        2
      )} matched on both folios${privacySuffix}).`,
      toId
    );
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy="move-guest-modal-title"
      maxWidthClass="max-w-lg"
    >
      <header className="flex items-start justify-between gap-4 mb-5">
        <div>
          <h2
            id="move-guest-modal-title"
            className="font-headline text-headline-md text-light-on-surface"
          >
            Move / Transfer Guest
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
            Transfer between OYO Sage Rd and Garage sides with matching folio balance lines.
          </p>
        </div>
        <button
          type="button"
          aria-label="Close dialog"
          onClick={onClose}
          className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low cursor-pointer shrink-0"
        >
          <AppIcon name="close" size={17} />
        </button>
      </header>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* From Suite */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="move-from-suite"
              className="font-label text-label-lg text-light-on-surface"
            >
              From occupied suite
            </label>
            <select
              id="move-from-suite"
              value={fromSuiteId}
              onChange={e => {
                setError('');
                setFromSuiteId(Number(e.target.value));
              }}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              {occupiedSuites.length === 0 ? (
                <option value="">No occupied suites</option>
              ) : (
                <>
                  {occupiedOyo.length > 0 && (
                    <optgroup label="OYO Side · Sage Rd (1–32)">
                      {occupiedOyo.map(s => {
                        const f = folios.find(item => item.id === s.id);
                        const labelGuest = f?.guest || s.guestName || 'Guest';
                        return (
                          <option key={s.id} value={s.id}>
                            Suite {s.id} · {labelGuest}
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                  {occupiedGarage.length > 0 && (
                    <optgroup label="Garage Side (101–150)">
                      {occupiedGarage.map(s => {
                        const f = folios.find(item => item.id === s.id);
                        const labelGuest = f?.guest || s.guestName || 'Guest';
                        return (
                          <option key={s.id} value={s.id}>
                            Suite {s.id} (Garage) · {labelGuest}
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                </>
              )}
            </select>
          </div>

          {/* To Suite */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="move-to-suite"
              className="font-label text-label-lg text-light-on-surface"
            >
              To clean suite
            </label>
            <select
              id="move-to-suite"
              value={toSuiteId}
              onChange={e => {
                setError('');
                setToSuiteId(Number(e.target.value));
              }}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              {cleanSuites.length === 0 ? (
                <option value="">No clean suites ready</option>
              ) : (
                <>
                  {cleanOyo.length > 0 && (
                    <optgroup label="OYO Side · Sage Rd (1–32)">
                      {cleanOyo.map(s => (
                        <option key={s.id} value={s.id}>
                          Suite {s.id} · {s.type}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {cleanGarage.length > 0 && (
                    <optgroup label="Garage Side (101–150)">
                      {cleanGarage.map(s => (
                        <option key={s.id} value={s.id}>
                          Suite {s.id} (Garage) · {s.type}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </>
              )}
            </select>
          </div>
        </div>

        {!hasGarageInventory && onOpenRoomList && (
          <div className="rounded border border-dashed border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 flex items-center justify-between gap-3">
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Garage rooms (101–150) aren&apos;t loaded yet.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenRoomList();
              }}
              className="font-label text-label-sm text-light-primary hover:underline whitespace-nowrap cursor-pointer"
            >
              Load room list →
            </button>
          </div>
        )}

        {/* Double-Entry Folio Transfer Preview */}
        {selectedFrom && selectedTo && (
          <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Matched Folio Transfer Preview
              </span>
              <span className="font-mono text-[11px] text-light-on-surface-variant">
                {fromSide.toUpperCase()} → {toSide.toUpperCase()}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface">
              <strong>{guestLabel}</strong> · Suite {selectedFrom.id} → Suite {selectedTo.id}
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1 text-body-sm">
              <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-2.5 py-2">
                <p className="font-label text-label-sm text-light-outline">
                  Suite {selectedFrom.id} Bill
                </p>
                <p className="font-mono text-mono-sm text-light-secondary tabular-nums mt-0.5">
                  -${balanceToMove.toFixed(2)} credit
                </p>
                <p className="font-body text-[11px] text-light-on-surface-variant mt-0.5">
                  Balance → $0.00 · Marked dirty
                </p>
              </div>
              <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-2.5 py-2">
                <p className="font-label text-label-sm text-light-outline">
                  Suite {selectedTo.id} Bill
                </p>
                <p className="font-mono text-mono-sm text-light-primary tabular-nums mt-0.5">
                  +${balanceToMove.toFixed(2)} debit
                </p>
                <p className="font-body text-[11px] text-light-on-surface-variant mt-0.5">
                  {sourceFolio?.hold ? '$50 hold carried over' : 'No active hold'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Reason / Note */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="move-reason"
            className="font-label text-label-lg text-light-on-surface"
          >
            Reason / internal note <span className="text-light-outline font-normal">(optional)</span>
          </label>
          <input
            id="move-reason"
            type="text"
            maxLength={240}
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="e.g. AC issue, guest requested quieter wing, overflow move"
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          />
        </div>

        {/* Private / Hidden from OYO Option */}
        <label className="flex items-start gap-2.5 p-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest cursor-pointer">
          <input
            type="checkbox"
            checked={internalOnly}
            onChange={e => {
              setUserToggledPrivacy(true);
              setInternalOnly(e.target.checked);
            }}
            className="mt-0.5 rounded border-light-outline text-light-primary focus:ring-light-primary"
          />
          <span className="flex flex-col gap-0.5">
            <span className="font-label text-label-lg text-light-on-surface flex items-center gap-1.5">
              <AppIcon name="visibility_off" size={15} className="text-light-primary" />
              Hide transfer from OYO side (keep noted in internal data)
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              OYO view &amp; OYO audit exports show only a neutral desk adjustment with no destination
              or Garage reference; full move details stay saved in your Internal Transfer Log.
            </span>
          </span>
        </label>

        {error && (
          <p role="alert" className="font-body text-body-sm text-light-error">
            {error}
          </p>
        )}

        <footer className="flex items-center justify-end gap-2 pt-3 border-t border-light-outline-variant">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={occupiedSuites.length === 0 || cleanSuites.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 font-label text-label-lg cursor-pointer"
          >
            <AppIcon name="swap_horiz" size={17} />
            Confirm Transfer
          </button>
        </footer>
      </form>
    </Modal>
  );
};
