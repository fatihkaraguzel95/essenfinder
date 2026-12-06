import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { readStorage, writeStorage } from '../../lib/hooks';
import { getSupabase } from '../../lib/supabase';
import { DEFAULT_RATES, MATERIALS, defaultRooms, newRoom, type Rates, type Room } from './calc';

const STORAGE_KEY = 'handwerker:estimate:v1';
const TABLE = 'hw_estimates';

export interface EstimateData {
  rooms: Room[];
  rates: Rates;
  includeVat: boolean;
}

const DEFAULT_DATA = (): EstimateData => ({ rooms: defaultRooms(), rates: DEFAULT_RATES, includeVat: true });

/** Kaydedilmiş veriyi güvenli biçimde varsayılanlarla birleştirir. */
function sanitize(raw: unknown): EstimateData {
  const d = (raw ?? {}) as Partial<EstimateData>;
  const base = DEFAULT_DATA();
  const rates: Rates = { ...DEFAULT_RATES, ...(d.rates ?? {}), materials: { ...DEFAULT_RATES.materials } };
  for (const m of MATERIALS) {
    const src = d.rates?.materials?.[m];
    if (src) {
      rates.materials[m] = {
        ...DEFAULT_RATES.materials[m],
        ...src,
        price: { ...DEFAULT_RATES.materials[m].price, ...(src.price ?? {}) },
      };
    }
  }
  const rooms = Array.isArray(d.rooms)
    ? d.rooms.filter((r) => r && MATERIALS.includes(r.material)).map((r) => newRoom({ ...r }))
    : base.rooms;
  return { rooms, rates, includeVat: typeof d.includeVat === 'boolean' ? d.includeVat : true };
}

/**
 * Maliyet hesabı verisi. Girişliyse Supabase'e (hw_estimates), değilse tarayıcıya kaydedilir.
 */
export function useEstimate(user: User | null) {
  const [data, setData] = useState<EstimateData>(() => sanitize(readStorage(STORAGE_KEY, null)));
  const [ready, setReady] = useState(!user);
  const [saveError, setSaveError] = useState(false);
  const loadedFor = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) {
      loadedFor.current = null;
      setReady(true);
      return;
    }
    let active = true;
    setReady(false);
    getSupabase()
      .from(TABLE)
      .select('data')
      .maybeSingle()
      .then(({ data: row, error }) => {
        if (!active) return;
        if (!error && row?.data && Object.keys(row.data as object).length) setData(sanitize(row.data));
        loadedFor.current = userId;
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    writeStorage(STORAGE_KEY, data);
    if (!userId || loadedFor.current !== userId) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const { error } = await getSupabase().from(TABLE).upsert({ data }, { onConflict: 'user_id' });
      setSaveError(Boolean(error));
    }, 800);
    return () => clearTimeout(timer.current);
  }, [data, userId]);

  const update = useCallback((fn: (d: EstimateData) => EstimateData) => setData((d) => fn(d)), []);
  const reset = useCallback(() => setData(DEFAULT_DATA()), []);

  return { data, update, reset, ready, saveError };
}
