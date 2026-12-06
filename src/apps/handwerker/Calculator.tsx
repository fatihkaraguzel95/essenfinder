import { useId, useMemo } from 'react';
import { ClipboardCopy, Info, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { Lang } from '../../i18n';
import { MATERIALS, QUALITIES, estimate, newRoom, type Material, type MaterialPrices, type Quality, type Rates, type Room } from './calc';
import { formatMoney } from './Notes';
import type { EstimateData } from './useEstimate';

const TX = {
  de: {
    lead: 'Grobe Schätzung pro Raum. Richtwerte netto für 2026, alle Preise änderbar. Ersetzt kein Angebot.',
    total: 'Geschätzte Gesamtkosten',
    range: 'Realistische Spanne',
    perSqm: 'pro m²',
    rooms: 'Räume',
    addRoom: 'Raum hinzufügen',
    room: 'Raum',
    roomName: 'Bezeichnung',
    area: 'Fläche (m²)',
    material: 'Belag',
    quality: 'Qualität',
    ownPrice: 'Eigener Preis €/m²',
    ownPriceHint: 'leer = Richtwert',
    removeOld: 'Alten Belag entfernen',
    leveling: 'Untergrund spachteln',
    skirting: 'Sockelleisten',
    doors: 'Türen',
    trimDoors: 'Türen kürzen',
    remove: 'Raum entfernen',
    buy: 'Kaufmenge {a} m² inkl. Verschnitt',
    skirt: '{m} m Sockelleiste',
    materialCost: 'Material',
    laborCost: 'Arbeit',
    extrasCost: 'Sockel, Profile, Türen',
    setup: 'Anfahrt & Baustelleneinrichtung',
    disposal: 'Entsorgung Altbelag',
    net: 'Zwischensumme netto',
    contingency: 'Puffer für Unvorhergesehenes ({p} %)',
    vat: 'MwSt. ({p} %)',
    includeVat: 'Inklusive MwSt. rechnen',
    breakdown: 'Aufstellung',
    rates: 'Preise anpassen',
    ratesLead: 'Richtwerte netto. Trage hier Preise aus Angeboten oder Shops ein.',
    colPrice: 'Belag €/m² (einfach / mittel / gehoben)',
    colLabor: 'Verlegung €/m²',
    colWaste: 'Verschnitt %',
    colSupplies: 'Zubehör €/m²',
    colSkirting: 'Sockel €/m',
    rRemoval: 'Altbelag entfernen €/m²',
    rLeveling: 'Spachteln €/m²',
    rTransition: 'Übergangsprofil je Tür €',
    rDoorTrim: 'Tür kürzen je Tür €',
    rSmall: 'Zuschlag kleiner Raum (< 6 m²) %',
    rSetup: 'Anfahrt pauschal €',
    rDisposal: 'Entsorgung pauschal €',
    rContingency: 'Puffer %',
    rVat: 'MwSt. %',
    reset: 'Alles zurücksetzen',
    copy: 'Aufstellung kopieren',
    hidden:
      'Bereits enthalten: Verschnitt, Kleber/Fugenmasse bzw. Trittschalldämmung, Sockelleisten, Übergangsprofile, Türen kürzen, Anfahrt, Entsorgung, Zuschlag für kleine Räume, Puffer. Nicht enthalten: Estrich-Neubau, Fußbodenheizung, Sanitärarbeiten im WC, Möbel ab- und aufbauen.',
    saveError: 'Konnte nicht im Konto gespeichert werden; lokal gesichert.',
    stored: 'Wird in deinem Konto gespeichert.',
    storedLocal: 'Wird in diesem Browser gespeichert. Anmelden, um es im Konto zu sichern.',
  },
  tr: {
    lead: 'Oda oda kaba tahmin. 2026 için net referans fiyatlar, hepsi değiştirilebilir. Teklifin yerini tutmaz.',
    total: 'Tahmini toplam maliyet',
    range: 'Gerçekçi aralık',
    perSqm: 'm² başına',
    rooms: 'Odalar',
    addRoom: 'Oda ekle',
    room: 'Oda',
    roomName: 'Oda adı',
    area: 'Alan (m²)',
    material: 'Kaplama',
    quality: 'Kalite',
    ownPrice: 'Kendi fiyatın €/m²',
    ownPriceHint: 'boş = referans',
    removeOld: 'Eski kaplamayı sök',
    leveling: 'Zemini tesviye et',
    skirting: 'Süpürgelik',
    doors: 'Kapı',
    trimDoors: 'Kapıları kısalt',
    remove: 'Odayı sil',
    buy: 'Alınacak miktar {a} m² (fire dahil)',
    skirt: '{m} m süpürgelik',
    materialCost: 'Malzeme',
    laborCost: 'İşçilik',
    extrasCost: 'Süpürgelik, profil, kapı',
    setup: 'Yol ve şantiye kurulumu',
    disposal: 'Eski kaplamanın atılması',
    net: 'Ara toplam (net)',
    contingency: 'Beklenmeyen giderler payı (%{p})',
    vat: 'KDV / MwSt. (%{p})',
    includeVat: 'KDV dahil hesapla',
    breakdown: 'Döküm',
    rates: 'Fiyatları düzenle',
    ratesLead: 'Net referans fiyatlar. Tekliflerden ya da mağazalardan gelen fiyatları buraya gir.',
    colPrice: 'Kaplama €/m² (ekonomik / orta / üst)',
    colLabor: 'Döşeme €/m²',
    colWaste: 'Fire %',
    colSupplies: 'Yardımcı malz. €/m²',
    colSkirting: 'Süpürgelik €/m',
    rRemoval: 'Eski kaplama sökümü €/m²',
    rLeveling: 'Tesviye €/m²',
    rTransition: 'Geçiş profili (kapı başına) €',
    rDoorTrim: 'Kapı kısaltma (kapı başına) €',
    rSmall: 'Küçük oda farkı (< 6 m²) %',
    rSetup: 'Yol ücreti (sabit) €',
    rDisposal: 'Atık bertarafı (sabit) €',
    rContingency: 'Pay %',
    rVat: 'KDV %',
    reset: 'Her şeyi sıfırla',
    copy: 'Dökümü kopyala',
    hidden:
      'Dahil olanlar: fire, yapıştırıcı/derz ya da ses yalıtımı, süpürgelik, geçiş profilleri, kapı kısaltma, yol ücreti, atık, küçük oda farkı, beklenmeyen gider payı. Dahil olmayanlar: yeni şap, yerden ısıtma, WC tesisat işleri, mobilya söküp takma.',
    saveError: 'Hesaba kaydedilemedi; tarayıcıda saklandı.',
    stored: 'Hesabına kaydediliyor.',
    storedLocal: 'Bu tarayıcıda saklanıyor. Hesaba kaydetmek için giriş yap.',
  },
};

export const MATERIAL_LABEL: Record<Lang, Record<Material, string>> = {
  de: { tiles: 'Fliesen (Feinsteinzeug)', laminate: 'Laminat', parquet: 'Parkett', vinyl: 'Vinyl / Designboden' },
  tr: { tiles: 'Fayans (kalebodur)', laminate: 'Laminat', parquet: 'Parke', vinyl: 'Vinil' },
};
const QUALITY_LABEL: Record<Lang, Record<Quality, string>> = {
  de: { basic: 'Einfach', mid: 'Mittel', premium: 'Gehoben' },
  tr: { basic: 'Ekonomik', mid: 'Orta', premium: 'Üst' },
};

const fill = (s: string, p: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in p ? String(p[k]) : m));
const num = (v: string) => {
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

interface Props {
  lang: Lang;
  data: EstimateData;
  update: (fn: (d: EstimateData) => EstimateData) => void;
  reset: () => void;
  signedIn: boolean;
  saveError: boolean;
  onCopy: (text: string) => void;
}

export default function Calculator({ lang, data, update, reset, signedIn, saveError, onCopy }: Props) {
  const tx = TX[lang];
  const money = (n: number) => formatMoney(n, lang);
  const result = useMemo(() => estimate(data), [data]);
  const fmtNum = (n: number) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'tr-TR', { maximumFractionDigits: 1 });

  const setRoom = (id: string, patch: Partial<Room>) =>
    update((d) => ({ ...d, rooms: d.rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  const setRate = <K extends keyof Rates>(k: K, v: Rates[K]) => update((d) => ({ ...d, rates: { ...d.rates, [k]: v } }));
  const setMat = (m: Material, patch: Partial<MaterialPrices>) =>
    update((d) => ({
      ...d,
      rates: { ...d.rates, materials: { ...d.rates.materials, [m]: { ...d.rates.materials[m], ...patch } } },
    }));

  const copySummary = () => {
    const lines = data.rooms.map((r, i) => {
      const c = result.rooms[i]!;
      return `${r.name || tx.room}: ${fmtNum(r.area)} m² ${MATERIAL_LABEL[lang][r.material]} – ${money(c.total)}`;
    });
    onCopy(
      [
        ...lines,
        `${tx.setup}: ${money(result.setup)}`,
        `${tx.disposal}: ${money(result.disposal)}`,
        `${fill(tx.contingency, { p: data.rates.contingency })}: ${money(result.contingency)}`,
        data.includeVat ? `${fill(tx.vat, { p: data.rates.vat })}: ${money(result.vat)}` : '',
        `${tx.total}: ${money(result.total)} (${money(result.low)} – ${money(result.high)})`,
      ]
        .filter(Boolean)
        .join('\n'),
    );
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-600">{tx.lead}</p>

      {/* Özet */}
      <section className="rounded-3xl bg-cobalt-700 p-5 text-white shadow-tile" aria-live="polite">
        <p className="text-sm font-semibold text-cobalt-100">{tx.total}</p>
        <p className="mt-1 text-4xl font-extrabold tabular-nums tracking-tight">{money(result.total)}</p>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-cobalt-100">
          <span>
            {tx.range}: <b className="tabular-nums text-white">{money(result.low)} – {money(result.high)}</b>
          </span>
          <span>
            <b className="tabular-nums text-white">{money(result.perSqm)}</b> {tx.perSqm} · {fmtNum(result.area)} m²
          </span>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            [tx.materialCost, result.material],
            [tx.laborCost, result.labor],
            [tx.extrasCost, result.extras],
          ].map(([label, v]) => (
            <div key={label as string} className="rounded-2xl bg-white/10 px-2 py-2.5">
              <p className="text-xs text-cobalt-100">{label}</p>
              <p className="font-bold tabular-nums">{money(v as number)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Odalar */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-slate-900">{tx.rooms}</h3>
          <button
            type="button"
            className="hw-btn-primary min-h-10"
            onClick={() => update((d) => ({ ...d, rooms: [...d.rooms, newRoom({ name: `${tx.room} ${d.rooms.length + 1}` })] }))}
          >
            <Plus className="h-4 w-4" aria-hidden />
            {tx.addRoom}
          </button>
        </div>
        <ul className="space-y-3">
          {data.rooms.map((r, i) => (
            <RoomRow
              key={r.id}
              room={r}
              cost={result.rooms[i]!}
              lang={lang}
              tx={tx}
              money={money}
              fmtNum={fmtNum}
              onChange={(p) => setRoom(r.id, p)}
              onRemove={() => update((d) => ({ ...d, rooms: d.rooms.filter((x) => x.id !== r.id) }))}
            />
          ))}
        </ul>
      </section>

      {/* Döküm */}
      <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200">
        <h3 className="mb-3 text-base font-extrabold text-slate-900">{tx.breakdown}</h3>
        <dl className="space-y-1.5 text-[15px]">
          <Line label={tx.materialCost} value={money(result.material)} />
          <Line label={tx.laborCost} value={money(result.labor)} />
          <Line label={tx.extrasCost} value={money(result.extras)} />
          <Line label={tx.setup} value={money(result.setup)} />
          <Line label={tx.disposal} value={money(result.disposal)} />
          <Line label={tx.net} value={money(result.net)} strong />
          <Line label={fill(tx.contingency, { p: data.rates.contingency })} value={money(result.contingency)} />
          {data.includeVat && <Line label={fill(tx.vat, { p: data.rates.vat })} value={money(result.vat)} />}
          <Line label={tx.total} value={money(result.total)} strong big />
        </dl>
        <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-semibold text-slate-800">
          <input
            type="checkbox"
            className="h-5 w-5 accent-cobalt-700"
            checked={data.includeVat}
            onChange={(e) => update((d) => ({ ...d, includeVat: e.target.checked }))}
          />
          {tx.includeVat}
        </label>
        <p className="mt-3 flex gap-2 rounded-2xl bg-slate-50 p-3 text-sm text-slate-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
          {tx.hidden}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="hw-btn-secondary" onClick={copySummary}>
            <ClipboardCopy className="h-4 w-4" aria-hidden />
            {tx.copy}
          </button>
          <button type="button" className="hw-btn-ghost" onClick={reset}>
            <RotateCcw className="h-4 w-4" aria-hidden />
            {tx.reset}
          </button>
        </div>
      </section>

      {/* Birim fiyatlar */}
      <details className="group rounded-3xl bg-white ring-1 ring-slate-200">
        <summary className="flex min-h-14 cursor-pointer list-none items-center px-5 text-base font-extrabold text-slate-900 [&::-webkit-details-marker]:hidden">
          <span className="flex-1">{tx.rates}</span>
          <span className="text-slate-400 transition-transform group-open:rotate-45">
            <Plus className="h-5 w-5" aria-hidden />
          </span>
        </summary>
        <div className="space-y-5 px-5 pb-5">
          <p className="text-sm text-slate-600">{tx.ratesLead}</p>
          {MATERIALS.map((m) => {
            const mp = data.rates.materials[m];
            return (
              <fieldset key={m} className="rounded-2xl bg-slate-50 p-4">
                <legend className="px-1 text-sm font-bold text-slate-800">{MATERIAL_LABEL[lang][m]}</legend>
                <p className="mb-1 text-xs font-semibold text-slate-600">{tx.colPrice}</p>
                <div className="grid grid-cols-3 gap-2">
                  {QUALITIES.map((q) => (
                    <NumInput
                      key={q}
                      label={QUALITY_LABEL[lang][q]}
                      value={mp.price[q]}
                      onChange={(v) => setMat(m, { price: { ...mp.price, [q]: v } })}
                    />
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <NumInput label={tx.colLabor} value={mp.labor} onChange={(v) => setMat(m, { labor: v })} />
                  <NumInput label={tx.colWaste} value={mp.waste} onChange={(v) => setMat(m, { waste: v })} />
                  <NumInput label={tx.colSupplies} value={mp.supplies} onChange={(v) => setMat(m, { supplies: v })} />
                  <NumInput label={tx.colSkirting} value={mp.skirting} onChange={(v) => setMat(m, { skirting: v })} />
                </div>
              </fieldset>
            );
          })}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <NumInput label={tx.rRemoval} value={data.rates.removal} onChange={(v) => setRate('removal', v)} />
            <NumInput label={tx.rLeveling} value={data.rates.leveling} onChange={(v) => setRate('leveling', v)} />
            <NumInput label={tx.rTransition} value={data.rates.transition} onChange={(v) => setRate('transition', v)} />
            <NumInput label={tx.rDoorTrim} value={data.rates.doorTrim} onChange={(v) => setRate('doorTrim', v)} />
            <NumInput label={tx.rSmall} value={data.rates.smallRoomSurcharge} onChange={(v) => setRate('smallRoomSurcharge', v)} />
            <NumInput label={tx.rSetup} value={data.rates.setup} onChange={(v) => setRate('setup', v)} />
            <NumInput label={tx.rDisposal} value={data.rates.disposal} onChange={(v) => setRate('disposal', v)} />
            <NumInput label={tx.rContingency} value={data.rates.contingency} onChange={(v) => setRate('contingency', v)} />
            <NumInput label={tx.rVat} value={data.rates.vat} onChange={(v) => setRate('vat', v)} />
          </div>
        </div>
      </details>

      <p className={`text-sm ${saveError ? 'text-coral-700' : 'text-slate-500'}`}>
        {saveError ? tx.saveError : signedIn ? tx.stored : tx.storedLocal}
      </p>
    </div>
  );
}

function RoomRow({
  room: r,
  cost,
  lang,
  tx,
  money,
  fmtNum,
  onChange,
  onRemove,
}: {
  room: Room;
  cost: ReturnType<typeof estimate>['rooms'][number];
  lang: Lang;
  tx: (typeof TX)['de'];
  money: (n: number) => string;
  fmtNum: (n: number) => string;
  onChange: (p: Partial<Room>) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const check = (k: 'removeOld' | 'leveling' | 'skirting' | 'trimDoors', label: string) => (
    <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
      <input type="checkbox" className="h-4 w-4 accent-cobalt-700" checked={r[k]} onChange={(e) => onChange({ [k]: e.target.checked })} />
      {label}
    </label>
  );
  return (
    <li className="rounded-3xl bg-white p-4 ring-1 ring-slate-200 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-[2fr_1fr_2fr]">
          <label htmlFor={`${id}-n`} className="col-span-2 block text-xs font-semibold text-slate-600 sm:col-span-1">
            {tx.roomName}
            <input id={`${id}-n`} className="hw-input mt-1 font-semibold" value={r.name} onChange={(e) => onChange({ name: e.target.value })} />
          </label>
          <label htmlFor={`${id}-a`} className="block text-xs font-semibold text-slate-600">
            {tx.area}
            <input
              id={`${id}-a`}
              type="number"
              min={0}
              step={0.5}
              inputMode="decimal"
              className="hw-input mt-1 tabular-nums"
              value={r.area}
              onChange={(e) => onChange({ area: num(e.target.value) })}
            />
          </label>
          <label htmlFor={`${id}-m`} className="block text-xs font-semibold text-slate-600">
            {tx.material}
            <select id={`${id}-m`} className="hw-select mt-1" value={r.material} onChange={(e) => onChange({ material: e.target.value as Material })}>
              {MATERIALS.map((m) => (
                <option key={m} value={m}>
                  {MATERIAL_LABEL[lang][m]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={tx.remove}
          title={tx.remove}
          className="mt-5 grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-xl text-slate-400 transition hover:bg-coral-50 hover:text-coral-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-500"
        >
          <Trash2 className="h-5 w-5" aria-hidden />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div role="radiogroup" aria-label={tx.quality} className="inline-flex rounded-xl bg-slate-100 p-1">
          {QUALITIES.map((q) => (
            <button
              key={q}
              type="button"
              role="radio"
              aria-checked={r.quality === q && r.customPrice === null}
              onClick={() => onChange({ quality: q, customPrice: null })}
              className={`min-h-9 cursor-pointer rounded-lg px-3 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-500 ${
                r.quality === q && r.customPrice === null ? 'bg-white text-cobalt-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {QUALITY_LABEL[lang][q]}
            </button>
          ))}
        </div>
        <label htmlFor={`${id}-p`} className="block w-40 text-xs font-semibold text-slate-600">
          {tx.ownPrice}
          <input
            id={`${id}-p`}
            inputMode="decimal"
            className="hw-input mt-1 min-h-10 tabular-nums"
            placeholder={tx.ownPriceHint}
            value={r.customPrice ?? ''}
            onChange={(e) => onChange({ customPrice: e.target.value.trim() ? num(e.target.value) : null })}
          />
        </label>
        <label htmlFor={`${id}-d`} className="block w-24 text-xs font-semibold text-slate-600">
          {tx.doors}
          <input
            id={`${id}-d`}
            type="number"
            min={0}
            max={10}
            className="hw-input mt-1 min-h-10 tabular-nums"
            value={r.doors}
            onChange={(e) => onChange({ doors: Math.min(10, Math.round(num(e.target.value))) })}
          />
        </label>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-5">
        {check('removeOld', tx.removeOld)}
        {check('leveling', tx.leveling)}
        {check('skirting', tx.skirting)}
        {check('trimDoors', tx.trimDoors)}
      </div>

      <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-sm text-slate-600">
        <span>{fill(tx.buy, { a: fmtNum(cost.buyArea) })}</span>
        {r.skirting && <span>{fill(tx.skirt, { m: fmtNum(cost.skirtingLength) })}</span>}
        <span className="ml-auto text-lg font-extrabold tabular-nums text-slate-900">{money(cost.total)}</span>
      </div>
    </li>
  );
}

function Line({ label, value, strong, big }: { label: string; value: string; strong?: boolean; big?: boolean }) {
  return (
    <div className={`flex items-baseline gap-3 ${strong ? 'border-t border-slate-200 pt-1.5 font-bold text-slate-900' : 'text-slate-700'}`}>
      <dt className="flex-1">{label}</dt>
      <dd className={`tabular-nums ${big ? 'text-xl font-extrabold' : ''}`}>{value}</dd>
    </div>
  );
}

function NumInput({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <label htmlFor={id} className="block text-xs font-semibold text-slate-600">
      {label}
      <input
        id={id}
        type="number"
        min={0}
        step="any"
        inputMode="decimal"
        className="hw-input mt-1 min-h-10 tabular-nums"
        value={value}
        onChange={(e) => onChange(num(e.target.value))}
      />
    </label>
  );
}
