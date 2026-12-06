/**
 * Bodenbelag-Kostenrechner: grobe Schätzung pro Raum (Material, Arbeit, Nebenkosten).
 * Richtwerte für Deutschland 2026, netto. Alle Preise sind im Rechner änderbar.
 */

export const MATERIALS = ['tiles', 'laminate', 'parquet', 'vinyl'] as const;
export type Material = (typeof MATERIALS)[number];

export const QUALITIES = ['basic', 'mid', 'premium'] as const;
export type Quality = (typeof QUALITIES)[number];

export interface MaterialPrices {
  /** Belag €/m² je Qualität. */
  price: Record<Quality, number>;
  /** Verlegung €/m². */
  labor: number;
  /** Verschnitt in Prozent. */
  waste: number;
  /** Zubehör €/m² (Kleber, Fugenmasse, Trittschalldämmung …). */
  supplies: number;
  /** Sockelleiste inkl. Montage €/m. */
  skirting: number;
}

export interface Rates {
  materials: Record<Material, MaterialPrices>;
  /** Alten Belag entfernen €/m². */
  removal: number;
  /** Untergrund ausgleichen/spachteln €/m². */
  leveling: number;
  /** Übergangsprofil je Tür €. */
  transition: number;
  /** Tür kürzen je Tür €. */
  doorTrim: number;
  /** Zuschlag für kleine Räume (< 6 m²) in Prozent auf die Verlegung. */
  smallRoomSurcharge: number;
  /** Anfahrt und Baustelleneinrichtung pauschal €. */
  setup: number;
  /** Entsorgung pauschal € (nur wenn Altbelag entfernt wird). */
  disposal: number;
  /** Puffer für Unvorhergesehenes in Prozent. */
  contingency: number;
  /** Mehrwertsteuer in Prozent. */
  vat: number;
}

export const DEFAULT_RATES: Rates = {
  materials: {
    tiles: { price: { basic: 20, mid: 40, premium: 70 }, labor: 50, waste: 10, supplies: 8, skirting: 18 },
    laminate: { price: { basic: 12, mid: 22, premium: 35 }, labor: 20, waste: 8, supplies: 4, skirting: 12 },
    parquet: { price: { basic: 35, mid: 60, premium: 95 }, labor: 35, waste: 8, supplies: 6, skirting: 14 },
    vinyl: { price: { basic: 20, mid: 35, premium: 55 }, labor: 22, waste: 8, supplies: 4, skirting: 12 },
  },
  removal: 12,
  leveling: 15,
  transition: 35,
  doorTrim: 45,
  smallRoomSurcharge: 25,
  setup: 150,
  disposal: 250,
  contingency: 10,
  vat: 19,
};

export interface Room {
  id: string;
  name: string;
  area: number;
  material: Material;
  quality: Quality;
  /** Eigener Belagspreis €/m² (überschreibt die Qualitätsstufe). */
  customPrice: number | null;
  removeOld: boolean;
  leveling: boolean;
  skirting: boolean;
  doors: number;
  trimDoors: boolean;
}

export interface EstimateInput {
  rooms: Room[];
  rates: Rates;
  includeVat: boolean;
}

export interface RoomCost {
  id: string;
  material: number;
  labor: number;
  extras: number;
  total: number;
  /** Zu kaufende Menge inkl. Verschnitt (m²). */
  buyArea: number;
  /** Geschätzte Sockelleistenlänge (m). */
  skirtingLength: number;
}

export interface Estimate {
  rooms: RoomCost[];
  area: number;
  material: number;
  labor: number;
  extras: number;
  setup: number;
  disposal: number;
  net: number;
  contingency: number;
  vat: number;
  total: number;
  perSqm: number;
  low: number;
  high: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Umfang eines etwa quadratischen Raums abzüglich einer Türöffnung pro Tür. */
export function skirtingLength(area: number, doors: number): number {
  if (area <= 0) return 0;
  return Math.max(0, round2(4 * Math.sqrt(area) - 0.9 * doors));
}

export function roomCost(room: Room, rates: Rates): RoomCost {
  const m = rates.materials[room.material];
  const area = Math.max(0, room.area);
  const buyArea = round2(area * (1 + m.waste / 100));
  const unit = room.customPrice ?? m.price[room.quality];
  const material = buyArea * unit + area * m.supplies;

  const surcharge = area > 0 && area < 6 ? 1 + rates.smallRoomSurcharge / 100 : 1;
  let labor = area * m.labor * surcharge;
  if (room.removeOld) labor += area * rates.removal;
  if (room.leveling) labor += area * rates.leveling;

  const skirt = room.skirting ? skirtingLength(area, room.doors) : 0;
  let extras = skirt * m.skirting + room.doors * rates.transition;
  if (room.trimDoors) extras += room.doors * rates.doorTrim;

  return {
    id: room.id,
    material: round2(material),
    labor: round2(labor),
    extras: round2(extras),
    total: round2(material + labor + extras),
    buyArea,
    skirtingLength: skirt,
  };
}

export function estimate({ rooms, rates, includeVat }: EstimateInput): Estimate {
  const costs = rooms.map((r) => roomCost(r, rates));
  const sum = (k: 'material' | 'labor' | 'extras') => round2(costs.reduce((s, c) => s + c[k], 0));
  const area = round2(rooms.reduce((s, r) => s + Math.max(0, r.area), 0));
  const material = sum('material');
  const labor = sum('labor');
  const extras = sum('extras');
  const hasRooms = area > 0;
  const setup = hasRooms ? rates.setup : 0;
  const disposal = rooms.some((r) => r.removeOld && r.area > 0) ? rates.disposal : 0;
  const net = round2(material + labor + extras + setup + disposal);
  const contingency = round2((net * rates.contingency) / 100);
  const vat = includeVat ? round2(((net + contingency) * rates.vat) / 100) : 0;
  const total = round2(net + contingency + vat);
  return {
    rooms: costs,
    area,
    material,
    labor,
    extras,
    setup,
    disposal,
    net,
    contingency,
    vat,
    total,
    perSqm: area > 0 ? round2(total / area) : 0,
    // Angebote streuen erfahrungsgemäß stark: ±20 % als grobe Spanne
    low: round2(total * 0.8),
    high: round2(total * 1.2),
  };
}

let seq = 0;
export const roomId = () => `r${Date.now().toString(36)}${(seq++).toString(36)}`;

export function newRoom(partial: Partial<Room> = {}): Room {
  return {
    id: roomId(),
    name: '',
    area: 10,
    material: 'laminate',
    quality: 'mid',
    customPrice: null,
    removeOld: true,
    leveling: false,
    skirting: true,
    doors: 1,
    trimDoors: false,
    ...partial,
  };
}

/** Das aktuelle Projekt: ca. 60 m² Küche, Flur, Wohnzimmer, Gäste-WC. */
export function defaultRooms(): Room[] {
  return [
    newRoom({ name: 'Küche', area: 12, material: 'tiles', doors: 1 }),
    newRoom({ name: 'Flur', area: 10, material: 'tiles', doors: 3 }),
    newRoom({ name: 'Wohnzimmer', area: 34, material: 'laminate', doors: 1, trimDoors: true }),
    newRoom({ name: 'Gäste-WC', area: 4, material: 'tiles', doors: 1 }),
  ];
}
