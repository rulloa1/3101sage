import type { BuildingId, Folio, PropertySide, Suite } from '../types';

export interface FolioCalculation {
  room: number;
  tax: number;
  adjustmentsTotal: number;
  total: number;
  balance: number;
}

export function calcFolio(f: Folio): FolioCalculation {
  const room = Number((f.nights * f.rate).toFixed(2));
  const tax = Number((room * 0.17).toFixed(2));
  const adjustmentsTotal = Number(
    (f.adjustments ?? []).reduce((sum, item) => sum + item.amount, 0).toFixed(2)
  );
  const total = Number((room + tax + adjustmentsTotal).toFixed(2));
  const balance = Math.max(0, Number((total - f.paid).toFixed(2)));
  return { room, tax, adjustmentsTotal, total, balance };
}

export function getSuiteSide(suite?: Pick<Suite, 'wing' | 'side' | 'building'> | null): PropertySide {
  if (!suite) return 'oyo';
  if (suite.side) return suite.side;
  if (suite.building === 'garage') return 'garage';
  return suite.wing === 'garage' ? 'garage' : 'oyo';
}

export function getWingForRoomId(id: number, side?: PropertySide): Suite['wing'] {
  if (side === 'garage' || id >= 100) return 'garage';
  if (id <= 8) return '1-8';
  if (id <= 16) return '9-16';
  return '17-32';
}

export function getBuildingForSuite(
  suite?: Pick<Suite, 'id' | 'wing' | 'side' | 'building'> | null
): BuildingId {
  if (!suite) return 'south';
  if (
    suite.side === 'garage' ||
    suite.wing === 'garage' ||
    suite.building === 'garage' ||
    suite.id >= 100
  ) {
    return 'garage';
  }
  if (suite.building === 'north' || suite.building === 'south') {
    return suite.building;
  }
  if (suite.wing === '1-8' || suite.wing === '9-16' || suite.id <= 16) return 'south';
  return 'north';
}

export function getBuildingForWing(wing: Suite['wing']): BuildingId {
  if (wing === 'garage') return 'garage';
  if (wing === '1-8' || wing === '9-16') return 'south';
  return 'north';
}

export function getBuildingLabel(building: BuildingId): string {
  switch (building) {
    case 'north':
      return 'North Building';
    case 'south':
      return 'South Wing';
    case 'garage':
      return 'Garage & Up · OYO #90631';
  }
}
