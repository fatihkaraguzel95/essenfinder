import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabase } from '../../lib/supabase';
import type { ISODate } from './dates';
import type { ImportedRow } from './importRows';

const TABLE = 'tl_events';
// '*': done_at kolonu henüz eklenmemiş veritabanında da liste yüklenebilsin
const COLUMNS = '*';

export const COLORS = ['blue', 'teal', 'green', 'amber', 'orange', 'red', 'pink', 'violet', 'slate'] as const;
export type BuiltinColor = (typeof COLORS)[number];
export type CustomColor = `#${string}`;
/** Hazır renk adı ya da paletten seçilen "#rrggbb". */
export type EventColor = BuiltinColor | CustomColor;

export const isCustomColor = (c: string): c is CustomColor => /^#[0-9a-f]{6}$/.test(c);

/** Özel renk üzerinde okunur yazı rengi (WCAG bağıl parlaklığına göre). */
export function textOn(hex: CustomColor): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.3 ? '#0f172a' : '#ffffff';
}

export interface TlEvent {
  id: string;
  title: string;
  start_date: ISODate;
  end_date: ISODate;
  category: string;
  color: EventColor;
  notes: string;
  sort_order: number;
  source_key: string | null;
  /** Bitirildiği an; boşsa olay devam ediyor. */
  done_at?: string | null;
  created_at: string;
  updated_at: string;
}

export type EventDraft = Pick<TlEvent, 'title' | 'start_date' | 'end_date' | 'category' | 'color' | 'notes'>;

/** Olaylar (Supabase tl_events). Değişiklikler realtime ile diğer cihazlara yansır. */
export function useTimeline(user: User | null) {
  const [events, setEvents] = useState<TlEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) {
      setEvents([]);
      return;
    }
    const sb = getSupabase();
    let active = true;
    setLoading(true);
    setError(null);
    sb.from(TABLE)
      .select(COLUMNS)
      .order('start_date')
      .then(({ data, error: err }) => {
        if (!active) return;
        if (err) setError(err.message);
        else setEvents(data as TlEvent[]);
        setLoading(false);
      });

    const channel = sb
      .channel(`tl-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: `user_id=eq.${userId}` }, (p) => {
        if (p.eventType === 'DELETE') {
          const id = (p.old as { id?: string }).id;
          if (id) setEvents((prev) => prev.filter((e) => e.id !== id));
          return;
        }
        const row = p.new as TlEvent;
        setEvents((prev) => {
          const cur = prev.find((e) => e.id === row.id);
          if (cur && cur.updated_at >= row.updated_at) return prev;
          return cur ? prev.map((e) => (e.id === row.id ? row : e)) : [...prev, row];
        });
      })
      .subscribe();

    return () => {
      active = false;
      void sb.removeChannel(channel);
    };
  }, [userId, nonce]);

  const add = useCallback(async (draft: EventDraft) => {
    const { data, error: err } = await getSupabase().from(TABLE).insert(draft).select(COLUMNS).single();
    if (err || !data) return err?.message ?? 'error';
    setEvents((prev) => (prev.some((e) => e.id === (data as TlEvent).id) ? prev : [...prev, data as TlEvent]));
    return null;
  }, []);

  const update = useCallback(async (id: string, patch: Partial<EventDraft & Pick<TlEvent, 'done_at'>>) => {
    const { data, error: err } = await getSupabase().from(TABLE).update(patch).eq('id', id).select(COLUMNS).single();
    if (err || !data) return err?.message ?? 'error';
    setEvents((prev) => prev.map((e) => (e.id === id ? (data as TlEvent) : e)));
    return null;
  }, []);

  const remove = useCallback(async (id: string) => {
    const { error: err } = await getSupabase().from(TABLE).delete().eq('id', id);
    if (err) return err.message;
    setEvents((prev) => prev.filter((e) => e.id !== id));
    return null;
  }, []);

  /** Aynı satır (ad + tarihler) ikinci kez eklenmez. */
  const importRows = useCallback(async (rows: ImportedRow[], color: EventColor) => {
    if (!rows.length) return { added: 0, error: null as string | null };
    const payload = rows.map((r) => ({ ...r, color }));
    const { data, error: err } = await getSupabase()
      .from(TABLE)
      .upsert(payload, { onConflict: 'user_id,source_key', ignoreDuplicates: true })
      .select(COLUMNS);
    if (err) return { added: 0, error: err.message };
    const added = (data ?? []) as TlEvent[];
    setEvents((prev) => [...prev, ...added.filter((a) => !prev.some((e) => e.id === a.id))]);
    return { added: added.length, error: null };
  }, []);

  return { events, loading, error, reload: () => setNonce((n) => n + 1), add, update, remove, importRows };
}
