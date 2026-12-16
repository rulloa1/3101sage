import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { MobileNavButton } from '../components/MobileNavButton';
import { MoveGuestModal } from '../components/MoveGuestModal';
import { useProperty } from '../context/PropertyContext';
import {
  calcFolio,
  getBuildingForSuite,
  getBuildingLabel,
} from '../lib/folioMath';
import type { BuildingId, MapFacilityId, Suite, SuiteStatus } from '../types';

// three.js loads only when someone switches the map to 3D
const PropertyMap3D = lazy(() => import('../components/PropertyMap3D'));

type MapFilter = 'all' | 'garage' | 'sage';
type MapMode = 'photo' | '3d';
const MAP_MODE_KEY = 'frontdesk.propertyMap.mode';
type AerialAngle = 'campus' | 'courtyard';
type VisualStatus = 'occupied' | 'clean' | 'dirty' | 'ooo';

interface StatusStyle {
  key: VisualStatus;
  label: string;
  shortLabel: string;
  swatchClass: string;
  cellClass: string;
  badgeTextClass: string;
}

const STATUS_STYLES: Record<VisualStatus, StatusStyle> = {
  occupied: {
    key: 'occupied',
    label: 'Occupied',
    shortLabel: 'Occupied',
    swatchClass: 'bg-blue-600',
    cellClass:
      'bg-blue-600 text-white border-blue-700/70 hover:bg-blue-700',
    badgeTextClass: 'text-blue-700 dark:text-blue-300',
  },
  clean: {
    key: 'clean',
    label: 'Vacant Clean',
    shortLabel: 'Clean',
    swatchClass: 'bg-emerald-600',
    cellClass:
      'bg-emerald-600 text-white border-emerald-700/70 hover:bg-emerald-700',
    badgeTextClass: 'text-emerald-700 dark:text-emerald-300',
  },
  dirty: {
    key: 'dirty',
    label: 'Vacant Dirty',
    shortLabel: 'Dirty',
    swatchClass: 'bg-orange-500',
    cellClass:
      'bg-orange-500 text-white border-orange-600/70 hover:bg-orange-600',
    badgeTextClass: 'text-orange-700 dark:text-orange-300',
  },
  ooo: {
    key: 'ooo',
    label: 'Out of Order',
    shortLabel: 'OOO',
    swatchClass: 'bg-slate-500',
    cellClass:
      'bg-slate-500 text-white border-slate-600/70 hover:bg-slate-600',
    badgeTextClass: 'text-slate-600 dark:text-slate-300',
  },
};

function toVisualStatus(status: SuiteStatus): VisualStatus {
  if (status === 'occupied') return 'occupied';
  if (status === 'clean') return 'clean';
  if (status === 'maint') return 'ooo';
  return 'dirty'; // 'dirty' and 'cleaning'
}

interface StatusCounts {
  total: number;
  occupied: number;
  clean: number;
  dirty: number;
  ooo: number;
  occPct: number;
}

function summarizeSuites(list: Suite[]): StatusCounts {
  let occupied = 0;
  let clean = 0;
  let dirty = 0;
  let ooo = 0;
  for (const s of list) {
    const v = toVisualStatus(s.status);
    if (v === 'occupied') occupied += 1;
    else if (v === 'clean') clean += 1;
    else if (v === 'dirty') dirty += 1;
    else ooo += 1;
  }
  const total = list.length;
  const occPct = total > 0 ? Math.round((occupied / total) * 100) : 0;
  return { total, occupied, clean, dirty, ooo, occPct };
}

interface PolygonOverlay {
  id: BuildingId;
  name: string;
  subtitle: string;
  points: string;
  labelX: number;
  labelY: number;
}

const AERIAL_VIEWS: Record<
  AerialAngle,
  {
    src: string;
    label: string;
    alt: string;
    width: number;
    height: number;
    polygons: PolygonOverlay[];
  }
> = {
  campus: {
    src: '/assets/aistudio/Screenshot_2026-12-06_124553_e9be29fd.png',
    label: 'Campus Aerial',
    alt: 'Aerial view of 3101 Sage Rd showing North Building and South Wing (32 Sage Rd rooms) and Garage & Up (OYO #90631)',
    width: 1181,
    height: 576,
    polygons: [
      {
        id: 'north',
        name: 'North Building',
        subtitle: 'Sage Rd · Suites 17–32',
        points: '6,125 362,4 584,4 548,84 102,232 6,204',
        labelX: 295,
        labelY: 96,
      },
      {
        id: 'south',
        name: 'South Wing',
        subtitle: 'Sage Rd · Suites 1–16',
        points: '124,316 686,112 868,196 868,298 294,504 124,382',
        labelX: 486,
        labelY: 286,
      },
      {
        id: 'garage',
        name: 'Garage & Up · OYO',
        subtitle: 'OYO #90631 Rooms',
        points: '576,34 714,4 1176,4 1176,178 1054,158 872,286 868,196 686,112 576,68',
        labelX: 882,
        labelY: 108,
      },
    ],
  },
  courtyard: {
    src: '/assets/aistudio/Screenshot_2026-12-06_123952_674ddf51.png',
    label: 'Courtyard & Pool',
    alt: 'Courtyard aerial view of 3101 Sage Rd showing North Building, South Wing, and Garage & Up (OYO #90631)',
    width: 1711,
    height: 507,
    polygons: [
      {
        id: 'north',
        name: 'North Building',
        subtitle: 'Sage Rd · Suites 17–32',
        points: '320,14 1512,102 1620,312 1172,292 1166,362 212,268 178,166',
        labelX: 890,
        labelY: 156,
      },
      {
        id: 'south',
        name: 'South Wing',
        subtitle: 'Sage Rd · Suites 1–16',
        points: '124,428 730,502 68,502',
        labelX: 332,
        labelY: 472,
      },
      {
        id: 'garage',
        name: 'Garage & Up · OYO',
        subtitle: 'OYO #90631 Rooms',
        points: '1182,300 1586,348 1678,502 1188,502',
        labelX: 1410,
        labelY: 416,
      },
    ],
  },
};

const GARAGE_PHOTO_SRC = '/assets/aistudio/Screenshot_2026-12-06_124535_32d78d00.png';

interface FloorGroup {
  floor: number;
  label: string;
  rooms: Suite[];
}

function groupGarageByFloors(garageSuites: Suite[]): FloorGroup[] {
  if (garageSuites.length === 0) return [];
  const sorted = [...garageSuites].sort((a, b) => a.id - b.id);
  const buckets = new Map<number, Suite[]>();

  for (const room of sorted) {
    let floorNum = 1;
    if (room.id >= 101 && room.id <= 150) {
      floorNum = Math.floor((room.id - 101) / 10) + 1;
    } else if (room.id >= 200) {
      floorNum = Math.min(8, Math.max(1, Math.floor(room.id / 100)));
    } else {
      floorNum = Math.floor((room.id - sorted[0].id) / 10) + 1;
    }
    const existing = buckets.get(floorNum) ?? [];
    existing.push(room);
    buckets.set(floorNum, existing);
  }

  return Array.from(buckets.entries())
    .sort((a, b) => b[0] - a[0]) // Top floor first
    .map(([floor, rooms]) => ({
      floor,
      label: `F${floor}`,
      rooms,
    }));
}

export const PropertyMapView: React.FC<{ onOpenMobileNav: () => void }> = ({
  onOpenMobileNav,
}) => {
  const {
    oyoViewOnly,
    suites,
    folios,
    reservations,
    updateSuiteStatus,
    addGarageRooms50,
    openCheckInWithPrefill,
  } = useProperty();

  const [filter, setFilter] = useState<MapFilter>('all');
  const [mapMode, setMapMode] = useState<MapMode>(() => {
    try {
      return localStorage.getItem(MAP_MODE_KEY) === '3d' ? '3d' : 'photo';
    } catch {
      return 'photo';
    }
  });
  const chooseMapMode = (mode: MapMode) => {
    setMapMode(mode);
    try {
      localStorage.setItem(MAP_MODE_KEY, mode);
    } catch {
      /* view preference only */
    }
  };
  const [aerialAngle, setAerialAngle] = useState<AerialAngle>('campus');
  const [selectedFacility, setSelectedFacility] = useState<MapFacilityId | null>('south');
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [hoveredFacility, setHoveredFacility] = useState<MapFacilityId | null>(null);
  const [aerialImgError, setAerialImgError] = useState(false);
  const [garageImgError, setGarageImgError] = useState(false);
  const [moveModalOpen, setMoveModalOpen] = useState(false);
  const [actionBanner, setActionBanner] = useState('');

  useEffect(() => {
    setAerialImgError(false);
  }, [aerialAngle]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !moveModalOpen) {
        setSelectedFacility(null);
        setSelectedRoomId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moveModalOpen]);

  const suitesByBuilding = useMemo(() => {
    const groups: Record<BuildingId, Suite[]> = {
      north: [],
      south: [],
      garage: [],
    };
    for (const s of suites) {
      const b = getBuildingForSuite(s);
      groups[b].push(s);
    }
    return groups;
  }, [suites]);

  const sageSuites = useMemo(
    () => [...suitesByBuilding.south, ...suitesByBuilding.north],
    [suitesByBuilding]
  );
  const garageSuites = suitesByBuilding.garage;

  const garageCounts = useMemo(() => summarizeSuites(garageSuites), [garageSuites]);
  const sageCounts = useMemo(() => summarizeSuites(sageSuites), [sageSuites]);
  const wholeCounts = useMemo(() => summarizeSuites(suites), [suites]);

  const buildingCounts = useMemo(
    () => ({
      north: summarizeSuites(suitesByBuilding.north),
      south: summarizeSuites(suitesByBuilding.south),
      garage: garageCounts,
    }),
    [suitesByBuilding, garageCounts]
  );

  const garageFloors = useMemo(() => groupGarageByFloors(garageSuites), [garageSuites]);

  const activeAerial = AERIAL_VIEWS[aerialAngle];

  const selectedRoom = useMemo(
    () => (selectedRoomId !== null ? suites.find(s => s.id === selectedRoomId) ?? null : null),
    [suites, selectedRoomId]
  );

  const getRoomStayDetails = (room: Suite) => {
    const folio = folios.find(f => f.id === room.id);
    const reservation = reservations.find(
      r => r.suiteId === room.id && (r.group === 'inhouse' || r.group === 'arrivals')
    );
    const visual = toVisualStatus(room.status);
    const isOccupied = visual === 'occupied';
    const guest = isOccupied
      ? folio?.guest ||
        room.guestName ||
        reservation?.guest ||
        room.note.replace(/^Guest:\s*/i, '').trim() ||
        'In-House Guest'
      : reservation?.group === 'arrivals'
      ? `Arrival: ${reservation.guest}`
      : null;
    const nights = isOccupied
      ? folio?.nights ?? reservation?.nights ?? 1
      : reservation?.nights ?? null;
    const balance = folio ? calcFolio(folio).balance : null;
    return { folio, reservation, guest, nights, balance, visual };
  };

  const handleSelectFacility = (id: MapFacilityId) => {
    setSelectedFacility(id);
    const list = suitesByBuilding[id];
    if (selectedRoomId !== null && !list.some(r => r.id === selectedRoomId)) {
      setSelectedRoomId(list[0]?.id ?? null);
    } else if (selectedRoomId === null) {
      const firstOccupied = list.find(r => r.status === 'occupied') ?? list[0];
      setSelectedRoomId(firstOccupied?.id ?? null);
    }
  };

  const handleSelectRoom = (room: Suite) => {
    const b = getBuildingForSuite(room);
    setSelectedFacility(b);
    setSelectedRoomId(room.id);
  };

  const handleLoad50Garage = () => {
    const { addedCount } = addGarageRooms50();
    if (addedCount > 0) {
      setActionBanner(
        `Added ${addedCount} Garage & Up · OYO #90631 rooms (101–150) across 5 floors.`
      );
      setSelectedFacility('garage');
      setSelectedRoomId(101);
    }
  };

  const showSagePanel = filter === 'all' || filter === 'sage';
  const showGaragePanel = filter === 'all' || filter === 'garage';

  const getPolygonColors = (poly: PolygonOverlay) => {
    const isSelected = selectedFacility === poly.id;
    const isHovered = hoveredFacility === poly.id;
    const stats = buildingCounts[poly.id];
    if (poly.id === 'garage') {
      const baseRgb = stats.total === 0 ? '217, 45, 32' : stats.occPct >= 50 ? '37, 99, 235' : '217, 45, 32';
      return {
        fill: isSelected
          ? `rgba(${baseRgb}, 0.48)`
          : isHovered
          ? `rgba(${baseRgb}, 0.36)`
          : `rgba(${baseRgb}, 0.22)`,
        stroke: isSelected ? '#FFFFFF' : `rgba(${baseRgb}, 0.95)`,
        strokeWidth: isSelected ? 4 : 2.5,
      };
    }
    const baseRgb =
      stats.occPct >= 50
        ? '37, 99, 235' // Occupied-heavy blue
        : stats.clean >= stats.dirty
        ? '22, 163, 74' // Ready-heavy green
        : '234, 88, 12'; // Turnover-heavy orange
    return {
      fill: isSelected
        ? `rgba(${baseRgb}, 0.50)`
        : isHovered
        ? `rgba(${baseRgb}, 0.38)`
        : `rgba(${baseRgb}, 0.24)`,
      stroke: isSelected ? '#FFFFFF' : `rgba(${baseRgb}, 0.95)`,
      strokeWidth: isSelected ? 4 : 2.5,
    };
  };

  const activeBuildingRooms: Suite[] = selectedFacility
    ? suitesByBuilding[selectedFacility]
    : [];
  const activeBuildingCounts = selectedFacility ? buildingCounts[selectedFacility] : null;

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-20 bg-light-surface/92 backdrop-blur-sm border-b border-light-outline-variant px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <MobileNavButton onClick={onOpenMobileNav} />
          <div className="min-w-0">
            <h1 className="font-headline text-headline-lg text-light-on-surface truncate">
              Property Map
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant truncate">
              3101 Sage Rd campus aerial &amp; Garage · OYO #90631 floor stack
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
        {/* Map mode: aerial photo or 3D model */}
        <div
          role="group"
          aria-label="Map view"
          className="inline-flex items-center p-1 rounded-md bg-light-surface-container border border-light-outline-variant gap-1"
        >
          {(
            [
              { key: 'photo', label: 'Photo' },
              { key: '3d', label: '3D' },
            ] as const
          ).map(mode => {
            const active = mapMode === mode.key;
            return (
              <button
                key={mode.key}
                type="button"
                aria-pressed={active}
                onClick={() => chooseMapMode(mode.key)}
                className={`px-3.5 py-1.5 rounded font-label text-label-lg transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-light-primary text-light-on-primary shadow-xs'
                    : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-lowest/70'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {/* Filter Chips: All / Garage·OYO / Sage */}
        <div
          role="group"
          aria-label="Filter property map by side"
          className="inline-flex items-center p-1 rounded-md bg-light-surface-container border border-light-outline-variant gap-1"
        >
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'garage', label: 'Garage·OYO' },
              { key: 'sage', label: 'Sage' },
            ] as const
          ).map(chip => {
            const active = filter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(chip.key)}
                className={`px-3.5 py-1.5 rounded font-label text-label-lg transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-light-primary text-light-on-primary shadow-xs'
                    : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-lowest/70'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="p-6 flex flex-col gap-5 focus:outline-none">
        {actionBanner && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-md border border-light-secondary/35 bg-light-secondary-container/70 text-light-on-secondary-container px-4 py-2.5 flex items-center justify-between gap-3"
          >
            <p className="font-body text-body-sm">{actionBanner}</p>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setActionBanner('')}
              className="inline-flex items-center justify-center w-7 h-7 rounded hover:bg-black/5 cursor-pointer shrink-0"
            >
              <AppIcon name="close" size={15} />
            </button>
          </div>
        )}

        {/* Top 3 Occupancy KPI Cards: Garage·OYO, Sage side, Whole Property */}
        <section
          aria-label="Property occupancy summary"
          className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch"
        >
          {/* Card 1: Garage·OYO */}
          <button
            type="button"
            onClick={() => {
              setFilter(prev => (prev === 'sage' ? 'all' : prev));
              handleSelectFacility('garage');
            }}
            className={`text-left bg-light-surface-container-lowest border rounded-md p-5 transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
              selectedFacility === 'garage'
                ? 'border-light-primary'
                : 'border-light-outline-variant hover:border-light-outline'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-label text-label-md text-light-on-surface-variant">
                  Garage · OYO #90631
                </p>
                <div className="flex items-baseline gap-2.5 mt-1">
                  <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
                    {garageCounts.total > 0 ? `${garageCounts.occPct}%` : '—'}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {garageCounts.occupied} / {garageCounts.total || 50} occupied
                  </span>
                </div>
              </div>
              <span className="font-mono text-mono-sm text-light-outline tabular-nums whitespace-nowrap">
                {garageCounts.total > 0 ? `${garageFloors.length} floors` : 'Not loaded'}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <div className="h-2 w-full rounded-full bg-light-surface-container-high overflow-hidden flex">
                {garageCounts.total > 0 && (
                  <>
                    <div
                      className="bg-blue-600 h-full"
                      style={{ width: `${(garageCounts.occupied / garageCounts.total) * 100}%` }}
                    />
                    <div
                      className="bg-emerald-600 h-full"
                      style={{ width: `${(garageCounts.clean / garageCounts.total) * 100}%` }}
                    />
                    <div
                      className="bg-orange-500 h-full"
                      style={{ width: `${(garageCounts.dirty / garageCounts.total) * 100}%` }}
                    />
                    <div
                      className="bg-slate-500 h-full"
                      style={{ width: `${(garageCounts.ooo / garageCounts.total) * 100}%` }}
                    />
                  </>
                )}
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                {garageCounts.total > 0 ? (
                  <>
                    {garageCounts.clean} clean · {garageCounts.dirty} dirty · {garageCounts.ooo} OOO
                  </>
                ) : (
                  'Load the 50 Garage rooms below to track occupancy'
                )}
              </p>
            </div>
          </button>

          {/* Card 2: Sage Side */}
          <button
            type="button"
            onClick={() => {
              setFilter(prev => (prev === 'garage' ? 'all' : prev));
              handleSelectFacility('north');
            }}
            className={`text-left bg-light-surface-container-lowest border rounded-md p-5 transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
              selectedFacility === 'north' || selectedFacility === 'south'
                ? 'border-light-primary'
                : 'border-light-outline-variant hover:border-light-outline'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-label text-label-md text-light-on-surface-variant">
                  Sage Side · 3101 Sage Rd
                </p>
                <div className="flex items-baseline gap-2.5 mt-1">
                  <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
                    {sageCounts.occPct}%
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {sageCounts.occupied} / {sageCounts.total} occupied
                  </span>
                </div>
              </div>
              <span className="font-mono text-mono-sm text-light-outline whitespace-nowrap">
                North &amp; South
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <div className="h-2 w-full rounded-full bg-light-surface-container-high overflow-hidden flex">
                {sageCounts.total > 0 && (
                  <>
                    <div
                      className="bg-blue-600 h-full"
                      style={{ width: `${(sageCounts.occupied / sageCounts.total) * 100}%` }}
                    />
                    <div
                      className="bg-emerald-600 h-full"
                      style={{ width: `${(sageCounts.clean / sageCounts.total) * 100}%` }}
                    />
                    <div
                      className="bg-orange-500 h-full"
                      style={{ width: `${(sageCounts.dirty / sageCounts.total) * 100}%` }}
                    />
                    <div
                      className="bg-slate-500 h-full"
                      style={{ width: `${(sageCounts.ooo / sageCounts.total) * 100}%` }}
                    />
                  </>
                )}
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                {sageCounts.clean} clean · {sageCounts.dirty} dirty · {sageCounts.ooo} OOO
              </p>
            </div>
          </button>

          {/* Card 3: Whole Property */}
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="text-left bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-outline rounded-md p-5 transition-colors cursor-pointer flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-label text-label-md text-light-on-surface-variant">
                  Whole Property Occupancy
                </p>
                <div className="flex items-baseline gap-2.5 mt-1">
                  <span className="font-headline text-display-lg text-light-primary tabular-nums">
                    {wholeCounts.occPct}%
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {wholeCounts.occupied} / {wholeCounts.total} occupied
                  </span>
                </div>
              </div>
              <span className="font-mono text-mono-sm text-light-outline tabular-nums whitespace-nowrap">
                {wholeCounts.total} rooms
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <div className="h-2 w-full rounded-full bg-light-surface-container-high overflow-hidden flex">
                {wholeCounts.total > 0 && (
                  <>
                    <div
                      className="bg-blue-600 h-full"
                      style={{ width: `${(wholeCounts.occupied / wholeCounts.total) * 100}%` }}
                    />
                    <div
                      className="bg-emerald-600 h-full"
                      style={{ width: `${(wholeCounts.clean / wholeCounts.total) * 100}%` }}
                    />
                    <div
                      className="bg-orange-500 h-full"
                      style={{ width: `${(wholeCounts.dirty / wholeCounts.total) * 100}%` }}
                    />
                    <div
                      className="bg-slate-500 h-full"
                      style={{ width: `${(wholeCounts.ooo / wholeCounts.total) * 100}%` }}
                    />
                  </>
                )}
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                {wholeCounts.clean} clean · {wholeCounts.dirty} dirty · {wholeCounts.ooo} OOO
              </p>
            </div>
          </button>
        </section>

        {/* Legend & Quick Building Jump Bar */}
        <section
          aria-label="Room status legend and building selector"
          className="flex flex-wrap items-center justify-between gap-3 px-1"
        >
          <div className="flex flex-wrap items-center gap-4 text-body-sm text-light-on-surface-variant">
            {(['occupied', 'clean', 'dirty', 'ooo'] as const).map(k => (
              <span key={k} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className={`w-3 h-3 rounded-xs ${STATUS_STYLES[k].swatchClass}`} />
                <span className="font-body text-body-sm">{STATUS_STYLES[k].label}</span>
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'north', label: 'North Building' },
                { id: 'south', label: 'South Wing' },
                { id: 'garage', label: 'Garage & Up · OYO' },
              ] as Array<{ id: MapFacilityId; label: string }>
            ).map(item => {
              const isSelected = selectedFacility === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectFacility(item.id)}
                  className={`px-2.5 py-1 rounded text-label-sm font-label border transition-colors cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Main Interactive Map Workspace + Side Inspector */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left + Center: Aerial Map & Garage Building Side-by-Side */}
          <div
            className={`${
              selectedFacility ? 'xl:col-span-8' : 'xl:col-span-12'
            } grid grid-cols-1 ${
              mapMode === 'photo' && showSagePanel && showGaragePanel ? 'lg:grid-cols-12' : ''
            } gap-5 items-stretch`}
          >
            {/* 3D model of the campus (replaces the photo panels) */}
            {mapMode === '3d' && (
              <article className="col-span-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
                <header className="px-4 py-3 border-b border-light-outline-variant">
                  <h2 className="font-headline text-title-sm text-light-on-surface">
                    3D Campus · 3101 Sage Rd
                  </h2>
                  <p className="font-body text-[12px] text-light-on-surface-variant">
                    Live room status · click a room to inspect it and change its status
                  </p>
                </header>
                <Suspense
                  fallback={
                    <div className="h-[62vh] min-h-[360px] bg-[#15171C] flex items-center justify-center font-body text-body-sm text-white/60">
                      Loading 3D map…
                    </div>
                  }
                >
                  <PropertyMap3D
                    suites={suites}
                    filter={filter}
                    selectedRoomId={selectedRoomId}
                    onSelectRoom={handleSelectRoom}
                    onUnavailable={() => {
                      chooseMapMode('photo');
                      setActionBanner("3D isn't available in this browser, so the photo map is shown instead.");
                    }}
                  />
                </Suspense>
              </article>
            )}

            {/* Sage-Side Aerial Image with Clickable SVG Polygon Overlays */}
            {mapMode === 'photo' && showSagePanel && (
              <article
                className={`${
                  showGaragePanel ? 'lg:col-span-7' : 'col-span-full'
                } bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col`}
              >
                <header className="px-4 py-3 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-headline text-title-sm text-light-on-surface">
                      Sage Side Aerial · 3101 Sage Rd
                    </h2>
                    <p className="font-body text-[12px] text-light-on-surface-variant">
                      Click any building polygon to inspect counts and rooms
                    </p>
                  </div>

                  <div
                    role="group"
                    aria-label="Aerial camera angle"
                    className="inline-flex items-center p-0.5 rounded bg-light-surface-container border border-light-outline-variant"
                  >
                    {(['campus', 'courtyard'] as const).map(angle => (
                      <button
                        key={angle}
                        type="button"
                        aria-pressed={aerialAngle === angle}
                        onClick={() => setAerialAngle(angle)}
                        className={`px-2.5 py-1 rounded-xs font-label text-label-sm transition-colors cursor-pointer whitespace-nowrap ${
                          aerialAngle === angle
                            ? 'bg-light-surface-container-lowest text-light-primary shadow-xs'
                            : 'text-light-on-surface-variant hover:text-light-on-surface'
                        }`}
                      >
                        {AERIAL_VIEWS[angle].label}
                      </button>
                    ))}
                  </div>
                </header>

                {/* Aerial Image + SVG Overlay Container */}
                <div className="relative bg-[#15171C] flex-1 flex items-center justify-center min-h-[280px]">
                  {!aerialImgError ? (
                    <div className="relative w-full">
                      <img
                        src={activeAerial.src}
                        alt={activeAerial.alt}
                        referrerPolicy="no-referrer"
                        onError={() => setAerialImgError(true)}
                        className="w-full h-auto block select-none"
                      />
                      <svg
                        viewBox={`0 0 ${activeAerial.width} ${activeAerial.height}`}
                        className="absolute inset-0 w-full h-full"
                        role="group"
                        aria-label="Interactive Sage-side building overlays"
                      >
                        {activeAerial.polygons.map(poly => {
                          const colors = getPolygonColors(poly);
                          const isSelected = selectedFacility === poly.id;
                          const stats = buildingCounts[poly.id];
                          const subtext =
                            poly.id === 'garage' && stats.total === 0
                              ? 'OYO #90631 · 50 cap'
                              : `${stats.occupied}/${stats.total} occ`;
                          const pillWidth = poly.id === 'garage' ? 186 : 168;
                          const pillHeight = 46;

                          return (
                            <g
                              key={poly.id}
                              role="button"
                              tabIndex={0}
                              aria-label={`${poly.name} — ${subtext}`}
                              aria-pressed={isSelected}
                              onClick={() => handleSelectFacility(poly.id)}
                              onMouseEnter={() => setHoveredFacility(poly.id)}
                              onMouseLeave={() => setHoveredFacility(null)}
                              onKeyDown={e => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  handleSelectFacility(poly.id);
                                }
                              }}
                              className="cursor-pointer focus:outline-none"
                            >
                              <polygon
                                points={poly.points}
                                fill={colors.fill}
                                stroke={colors.stroke}
                                strokeWidth={colors.strokeWidth}
                                strokeLinejoin="round"
                                style={{ transition: 'fill 160ms ease, stroke-width 160ms ease' }}
                              />
                              <g
                                transform={`translate(${poly.labelX - pillWidth / 2}, ${
                                  poly.labelY - pillHeight / 2
                                })`}
                                style={{ pointerEvents: 'none' }}
                              >
                                <rect
                                  width={pillWidth}
                                  height={pillHeight}
                                  rx={6}
                                  fill={isSelected ? '#111827' : 'rgba(15, 23, 42, 0.86)'}
                                  stroke={isSelected ? '#FFFFFF' : 'rgba(255,255,255,0.35)'}
                                  strokeWidth={isSelected ? 2 : 1}
                                />
                                <text
                                  x={pillWidth / 2}
                                  y={19}
                                  textAnchor="middle"
                                  fill="#FFFFFF"
                                  fontSize={14}
                                  fontWeight={700}
                                  fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
                                >
                                  {poly.name}
                                </text>
                                <text
                                  x={pillWidth / 2}
                                  y={36}
                                  textAnchor="middle"
                                  fill={poly.id === 'garage' ? '#FCA5A5' : '#93C5FD'}
                                  fontSize={12}
                                  fontWeight={600}
                                  fontFamily="JetBrains Mono, ui-monospace, monospace"
                                >
                                  {subtext}
                                </text>
                              </g>
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  ) : (
                    <div className="p-8 text-center text-white/80 flex flex-col items-center gap-2">
                      <AppIcon name="map" size={28} />
                      <p className="font-headline text-title-sm">3101 Sage Rd Aerial Map</p>
                      <p className="font-body text-body-sm text-white/65">
                        Use the building buttons above to inspect North Building, South Wing, or
                        Garage &amp; Up · OYO.
                      </p>
                    </div>
                  )}
                </div>

                {/* Buildings Compact Summary Strip */}
                <footer className="px-4 py-3 border-t border-light-outline-variant bg-light-surface-container-low grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'north', name: 'North Building', sideNote: 'Suites 17–32' },
                      { id: 'south', name: 'South Wing', sideNote: 'Suites 1–16' },
                      { id: 'garage', name: 'Garage & Up · OYO', sideNote: 'OYO #90631' },
                    ] as const
                  ).map(b => {
                    const isSel = selectedFacility === b.id;
                    const stats = buildingCounts[b.id];
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => handleSelectFacility(b.id)}
                        className={`px-2.5 py-1.5 rounded border text-left transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-light-surface-container-lowest border-light-primary text-light-on-surface'
                            : 'bg-light-surface-container-lowest/70 border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-lowest'
                        }`}
                      >
                        <p className="font-label text-label-sm text-light-on-surface truncate">
                          {b.name}
                        </p>
                        <p className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                          {stats.total > 0 ? `${stats.occupied}/${stats.total} occ` : b.sideNote}
                        </p>
                      </button>
                    );
                  })}
                </footer>
              </article>
            )}

            {/* Garage Building Panel (OYO #90631 · Stack of Floors) */}
            {mapMode === 'photo' && showGaragePanel && (
              <article
                className={`${
                  showSagePanel ? 'lg:col-span-5' : 'col-span-full'
                } bg-light-surface-container-lowest border ${
                  selectedFacility === 'garage'
                    ? 'border-light-primary'
                    : 'border-light-outline-variant'
                } rounded-md overflow-hidden flex flex-col justify-between`}
              >
                <div>
                  <header className="px-4 py-3 border-b border-light-outline-variant flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectFacility('garage')}
                      className="text-left cursor-pointer group min-w-0"
                    >
                      <h2 className="font-headline text-title-sm text-light-on-surface group-hover:text-light-primary transition-colors truncate">
                        Garage Building · OYO #90631
                      </h2>
                      <p className="font-body text-[12px] text-light-on-surface-variant tabular-nums">
                        {garageCounts.total > 0
                          ? `${garageCounts.total} rooms · ${garageCounts.occupied} occupied · ${garageCounts.clean} clean`
                          : '5-story stack (~50 rooms · 101–150)'}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectFacility('garage')}
                      className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-primary hover:text-light-primary font-label text-label-sm cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Inspect
                    </button>
                  </header>

                  {/* Garage Aerial Photo Reference Strip */}
                  <div className="relative h-24 bg-[#18181B] border-b border-light-outline-variant overflow-hidden">
                    {!garageImgError ? (
                      <img
                        src={GARAGE_PHOTO_SRC}
                        alt="Aerial photo of the Garage building (OYO #90631)"
                        referrerPolicy="no-referrer"
                        onError={() => setGarageImgError(true)}
                        className="w-full h-full object-cover object-center"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#111318]/85 via-[#111318]/35 to-transparent" />
                    <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between gap-2 text-white">
                      <span className="font-label text-label-sm">
                        OYO #90631 Garage Structure
                      </span>
                      <span className="font-mono text-[11px] text-white/85 tabular-nums">
                        {garageCounts.total > 0 ? `${garageCounts.occPct}% occ` : '50-room capacity'}
                      </span>
                    </div>
                  </div>

                  {/* Stack of Floors */}
                  <div className="p-4">
                    {garageFloors.length === 0 ? (
                      <div className="flex flex-col gap-3">
                        {/* Empty 5-floor architectural wireframe preview */}
                        <div className="flex flex-col gap-1.5 opacity-60" aria-hidden="true">
                          {[5, 4, 3, 2, 1].map(fl => (
                            <div key={fl} className="flex items-center gap-2">
                              <span className="w-7 font-mono text-[11px] text-light-outline text-right">
                                F{fl}
                              </span>
                              <div className="flex-1 grid grid-cols-10 gap-1">
                                {Array.from({ length: 10 }, (_, idx) => (
                                  <div
                                    key={idx}
                                    className="h-6 rounded-xs border border-dashed border-light-outline-variant bg-light-surface-container-low"
                                  />
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="pt-2 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            Garage rooms 101–150 aren&apos;t loaded yet.
                          </p>
                          <button
                            type="button"
                            onClick={handleLoad50Garage}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md cursor-pointer whitespace-nowrap"
                          >
                            <AppIcon name="add" size={16} />
                            Add 50 rooms
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {garageFloors.map(fl => (
                          <div key={fl.floor} className="flex items-center gap-2">
                            <span className="w-7 shrink-0 font-mono text-[11px] font-semibold text-light-on-surface-variant text-right tabular-nums">
                              {fl.label}
                            </span>
                            <div className="flex-1 grid grid-cols-5 sm:grid-cols-10 gap-1">
                              {fl.rooms.map(room => {
                                const vis = toVisualStatus(room.status);
                                const style = STATUS_STYLES[vis];
                                const isSel = selectedRoomId === room.id;
                                return (
                                  <button
                                    key={room.id}
                                    type="button"
                                    title={`Room ${room.id} · ${style.label}`}
                                    aria-label={`Room ${room.id}, Floor ${fl.floor}, ${style.label}`}
                                    aria-pressed={isSel}
                                    onClick={() => handleSelectRoom(room)}
                                    className={`h-7 rounded-xs border font-mono text-[11px] font-semibold tabular-nums transition-transform cursor-pointer flex items-center justify-center ${
                                      style.cellClass
                                    } ${
                                      isSel
                                        ? 'ring-2 ring-offset-1 ring-light-on-surface scale-105 z-10'
                                        : ''
                                    }`}
                                  >
                                    {room.id}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                        {/* Architectural Ground Base */}
                        <div className="flex items-center gap-2 pt-1">
                          <span className="w-7 shrink-0 font-mono text-[10px] text-light-outline text-right">
                            G
                          </span>
                          <div className="flex-1 h-6 rounded-xs bg-light-surface-container border border-light-outline-variant flex items-center justify-center">
                            <span className="font-mono text-[10px] text-light-on-surface-variant">
                              Ground Level · Parking &amp; Access
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Garage Footer Counts */}
                <footer className="px-4 py-2.5 border-t border-light-outline-variant bg-light-surface-container-low flex flex-wrap items-center justify-between gap-2 text-[12px] font-mono tabular-nums text-light-on-surface-variant">
                  <span>{garageCounts.occupied} occ</span>
                  <span>{garageCounts.clean} clean</span>
                  <span>{garageCounts.dirty} dirty</span>
                  <span>{garageCounts.ooo} OOO</span>
                </footer>
              </article>
            )}
          </div>

          {/* Right Side Panel: Selected Building Counts, Room Grid & Room Detail */}
          {selectedFacility && (
            <aside
              aria-label="Selected building and room inspector"
              className="xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col"
            >
              {/* Panel Header */}
              <header className="px-4 py-3.5 border-b border-light-outline-variant flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] text-light-on-surface-variant">
                    {selectedFacility === 'garage'
                      ? 'Garage & Upper Floors · OYO #90631'
                      : 'Sage Side · 3101 Sage Rd'}
                  </p>
                  <h2 className="font-headline text-headline-md text-light-on-surface mt-0.5 truncate">
                    {getBuildingLabel(selectedFacility)}
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close side panel"
                  onClick={() => {
                    setSelectedFacility(null);
                    setSelectedRoomId(null);
                  }}
                  className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer shrink-0"
                >
                  <AppIcon name="close" size={16} />
                </button>
              </header>

              <div className="p-4 flex flex-col gap-4">
                  {/* Building Status Counts Grid */}
                  {activeBuildingCounts && (
                    <div className="grid grid-cols-4 gap-2">
                      {(
                        [
                          { key: 'occupied', val: activeBuildingCounts.occupied },
                          { key: 'clean', val: activeBuildingCounts.clean },
                          { key: 'dirty', val: activeBuildingCounts.dirty },
                          { key: 'ooo', val: activeBuildingCounts.ooo },
                        ] as const
                      ).map(item => (
                        <div
                          key={item.key}
                          className="rounded border border-light-outline-variant bg-light-surface-container-low px-2.5 py-2 text-center"
                        >
                          <div className="flex items-center justify-center gap-1">
                            <span
                              className={`w-2 h-2 rounded-xs ${STATUS_STYLES[item.key].swatchClass}`}
                            />
                            <span className="font-label text-[11px] text-light-on-surface-variant">
                              {STATUS_STYLES[item.key].shortLabel}
                            </span>
                          </div>
                          <p className="font-headline text-title-md text-light-on-surface tabular-nums mt-0.5">
                            {item.val}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Building Room Grid */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-label text-label-md text-light-on-surface">
                        Room Grid ({activeBuildingRooms.length})
                      </h3>
                      <span className="font-body text-[12px] text-light-on-surface-variant">
                        Click a room for guest &amp; nights
                      </span>
                    </div>

                    {activeBuildingRooms.length === 0 ? (
                      <div className="rounded border border-dashed border-light-outline-variant p-4 text-center flex flex-col items-center gap-2.5">
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          No rooms loaded in this building yet.
                        </p>
                        {selectedFacility === 'garage' && (
                          <button
                            type="button"
                            onClick={handleLoad50Garage}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md cursor-pointer"
                          >
                            <AppIcon name="add" size={15} />
                            Add 50 rooms
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-5 sm:grid-cols-6 xl:grid-cols-5 gap-1.5 max-h-60 overflow-y-auto pr-0.5">
                        {activeBuildingRooms.map(room => {
                          const vis = toVisualStatus(room.status);
                          const style = STATUS_STYLES[vis];
                          const isSel = selectedRoomId === room.id;
                          return (
                            <button
                              key={room.id}
                              type="button"
                              aria-pressed={isSel}
                              onClick={() => setSelectedRoomId(room.id)}
                              className={`h-9 rounded border font-mono text-mono-sm font-semibold tabular-nums transition-transform cursor-pointer flex items-center justify-center ${
                                style.cellClass
                              } ${
                                isSel
                                  ? 'ring-2 ring-offset-1 ring-light-on-surface scale-[1.04]'
                                  : ''
                              }`}
                            >
                              {room.id}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Selected Room Guest & Nights Detail Card */}
                  {selectedRoom &&
                    (() => {
                      const stay = getRoomStayDetails(selectedRoom);
                      const statusMeta = STATUS_STYLES[stay.visual];
                      return (
                        <div className="pt-4 border-t border-light-outline-variant flex flex-col gap-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-headline text-title-md text-light-on-surface tabular-nums">
                                Room {selectedRoom.id}
                              </h3>
                              <p className="font-body text-body-sm text-light-on-surface-variant">
                                {selectedRoom.type} · ${selectedRoom.rate}/night
                              </p>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1.5 font-label text-label-sm ${statusMeta.badgeTextClass}`}
                            >
                              <span className={`w-2.5 h-2.5 rounded-xs ${statusMeta.swatchClass}`} />
                              {selectedRoom.status === 'cleaning'
                                ? 'Vacant Dirty (Cleaning)'
                                : statusMeta.label}
                            </span>
                          </div>

                          {/* Guest & Nights Block */}
                          <div className="grid grid-cols-2 gap-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant p-3">
                            <div>
                              <p className="font-body text-[11px] text-light-on-surface-variant">
                                Guest
                              </p>
                              <p className="font-label text-label-lg text-light-on-surface mt-0.5 truncate">
                                {stay.guest ?? 'Vacant'}
                              </p>
                            </div>
                            <div>
                              <p className="font-body text-[11px] text-light-on-surface-variant">
                                Nights
                              </p>
                              <p className="font-mono text-mono-md text-light-on-surface tabular-nums mt-0.5">
                                {stay.nights !== null
                                  ? `${stay.nights} night${stay.nights === 1 ? '' : 's'}`
                                  : '—'}
                              </p>
                            </div>
                          </div>

                          {/* Optional Folio Balance & Notes */}
                          {(stay.balance !== null || selectedRoom.note) && (
                            <div className="flex flex-col gap-1 text-body-sm text-light-on-surface-variant">
                              {stay.balance !== null && (
                                <div className="flex items-center justify-between">
                                  <span>Folio balance</span>
                                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                                    ${stay.balance.toFixed(2)}
                                  </span>
                                </div>
                              )}
                              {selectedRoom.note && (
                                <p className="text-[12px] text-light-primary">
                                  Note: {selectedRoom.note}
                                </p>
                              )}
                              {!oyoViewOnly && selectedRoom.internalNote && (
                                <p className="text-[11px] text-light-tertiary flex items-start gap-1">
                                  <AppIcon
                                    name="visibility_off"
                                    size={12}
                                    className="shrink-0 mt-0.5"
                                  />
                                  <span>{selectedRoom.internalNote}</span>
                                </p>
                              )}
                            </div>
                          )}

                          {/* Live Room Status Controls (Synced with Front Desk & Housekeeping) */}
                          <div className="flex flex-col gap-2 pt-1">
                            <p className="font-label text-[11px] text-light-outline">
                              Update status (syncs with Front Desk &amp; Housekeeping)
                            </p>
                            <div className="grid grid-cols-3 gap-1.5">
                              <button
                                type="button"
                                onClick={() => updateSuiteStatus(selectedRoom.id, 'clean')}
                                disabled={selectedRoom.status === 'clean'}
                                className="px-2 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-emerald-700 dark:text-emerald-300 hover:bg-light-surface-container-low disabled:opacity-45 font-label text-[12px] cursor-pointer"
                              >
                                Clean
                              </button>
                              <button
                                type="button"
                                onClick={() => updateSuiteStatus(selectedRoom.id, 'dirty')}
                                disabled={selectedRoom.status === 'dirty'}
                                className="px-2 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-orange-700 dark:text-orange-300 hover:bg-light-surface-container-low disabled:opacity-45 font-label text-[12px] cursor-pointer"
                              >
                                Dirty
                              </button>
                              <button
                                type="button"
                                onClick={() => updateSuiteStatus(selectedRoom.id, 'maint')}
                                disabled={selectedRoom.status === 'maint'}
                                className="px-2 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-slate-600 dark:text-slate-300 hover:bg-light-surface-container-low disabled:opacity-45 font-label text-[12px] cursor-pointer"
                              >
                                Out of Order
                              </button>
                            </div>

                            {selectedRoom.status === 'clean' && (
                              <button
                                type="button"
                                onClick={() =>
                                  openCheckInWithPrefill({ suiteId: selectedRoom.id })
                                }
                                className="w-full py-2 px-3 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md cursor-pointer flex items-center justify-center gap-1.5"
                              >
                                <AppIcon name="key" size={15} />
                                Check In to Room {selectedRoom.id}
                              </button>
                            )}

                            {selectedRoom.status === 'occupied' && (
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => setMoveModalOpen(true)}
                                  className="py-2 px-3 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-light-primary hover:text-light-primary font-label text-label-sm cursor-pointer flex items-center justify-center gap-1"
                                >
                                  <AppIcon name="swap_horiz" size={15} />
                                  Move Guest
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateSuiteStatus(selectedRoom.id, 'dirty')}
                                  className="py-2 px-3 rounded bg-light-tertiary-container text-light-on-tertiary-container hover:opacity-90 font-label text-label-sm cursor-pointer"
                                >
                                  Check Out
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}
              </div>
            </aside>
          )}
        </section>
      </main>

      <MoveGuestModal
        open={moveModalOpen}
        onClose={() => setMoveModalOpen(false)}
        initialFromSuiteId={selectedRoom?.id}
        onMoved={(summary, toSuiteId) => {
          setActionBanner(summary);
          const movedRoom = suites.find(s => s.id === toSuiteId);
          setSelectedFacility(
            movedRoom ? getBuildingForSuite(movedRoom) : toSuiteId >= 100 ? 'garage' : 'south'
          );
          setSelectedRoomId(toSuiteId);
        }}
      />
    </div>
  );
};
