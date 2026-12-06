import { describe, expect, it } from 'vitest';
import { DEFAULT_RATES, defaultRooms, estimate, newRoom, roomCost, skirtingLength } from './calc';

describe('skirtingLength', () => {
  it('quadratischer Raum minus Türöffnungen', () => {
    expect(skirtingLength(16, 0)).toBe(16);
    expect(skirtingLength(16, 2)).toBe(14.2);
    expect(skirtingLength(0, 1)).toBe(0);
  });
});

describe('roomCost', () => {
  it('Laminat 10 m², ohne Extras', () => {
    const r = newRoom({ area: 10, material: 'laminate', quality: 'mid', removeOld: false, skirting: false, doors: 0 });
    const c = roomCost(r, DEFAULT_RATES);
    // 10,8 m² × 22 € + 10 × 4 € Zubehör
    expect(c.buyArea).toBe(10.8);
    expect(c.material).toBe(277.6);
    expect(c.labor).toBe(200);
    expect(c.extras).toBe(0);
    expect(c.total).toBe(477.6);
  });

  it('eigener Preis überschreibt Qualitätsstufe', () => {
    const r = newRoom({ area: 10, material: 'laminate', customPrice: 10, removeOld: false, skirting: false, doors: 0 });
    expect(roomCost(r, DEFAULT_RATES).material).toBe(10.8 * 10 + 40);
  });

  it('kleiner Raum bekommt Zuschlag auf die Verlegung', () => {
    const r = newRoom({ area: 4, material: 'tiles', removeOld: false, skirting: false, doors: 0 });
    expect(roomCost(r, DEFAULT_RATES).labor).toBe(4 * 50 * 1.25);
  });

  it('Altbelag, Spachteln, Sockel, Türen', () => {
    const r = newRoom({ area: 16, material: 'laminate', removeOld: true, leveling: true, skirting: true, doors: 1, trimDoors: true });
    const c = roomCost(r, DEFAULT_RATES);
    expect(c.labor).toBe(16 * (20 + 12 + 15));
    expect(c.skirtingLength).toBe(15.1);
    expect(c.extras).toBe(15.1 * 12 + 35 + 45);
  });
});

describe('estimate', () => {
  it('leer ergibt 0', () => {
    const e = estimate({ rooms: [], rates: DEFAULT_RATES, includeVat: true });
    expect(e.total).toBe(0);
    expect(e.perSqm).toBe(0);
  });

  it('Pauschalen, Puffer und MwSt', () => {
    const rooms = [newRoom({ area: 10, material: 'laminate', removeOld: true, skirting: false, doors: 0 })];
    const e = estimate({ rooms, rates: DEFAULT_RATES, includeVat: true });
    expect(e.setup).toBe(150);
    expect(e.disposal).toBe(250);
    expect(e.net).toBe(e.material + e.labor + e.extras + 400);
    expect(e.contingency).toBeCloseTo(e.net * 0.1, 2);
    expect(e.vat).toBeCloseTo((e.net + e.contingency) * 0.19, 2);
    expect(e.total).toBeCloseTo(e.net + e.contingency + e.vat, 2);
    expect(e.low).toBeLessThan(e.total);
    expect(e.high).toBeGreaterThan(e.total);
  });

  it('ohne MwSt', () => {
    const e = estimate({ rooms: defaultRooms(), rates: DEFAULT_RATES, includeVat: false });
    expect(e.vat).toBe(0);
    expect(e.area).toBe(60);
  });
});
