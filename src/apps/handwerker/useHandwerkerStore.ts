import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabase } from '../../lib/supabase';
import type { FirmKey, FirmStatus, HwFirmState, HwNote, NoteDraft } from './model';

const NOTES = 'hw_notes';
const STATES = 'hw_firm_status';
const NOTE_COLUMNS = 'id, firm_key, kind, body, amount, due_at, rating, pinned, done, created_at, updated_at';

export type SyncState = 'idle' | 'saving' | 'saved' | 'error';

export interface HandwerkerStore {
  notes: HwNote[];
  states: Map<FirmKey, HwFirmState>;
  loading: boolean;
  loadError: string | null;
  sync: SyncState;
  reload: () => void;
  addNote: (firmKey: FirmKey | null, draft: NoteDraft) => Promise<boolean>;
  updateNote: (id: string, patch: Partial<Omit<HwNote, 'id' | 'created_at'>>) => Promise<boolean>;
  deleteNote: (id: string) => Promise<HwNote | null>;
  restoreNote: (note: HwNote) => Promise<boolean>;
  setStatus: (firmKey: FirmKey, status: FirmStatus) => Promise<boolean>;
  toggleFavorite: (firmKey: FirmKey) => Promise<boolean>;
}

function normalizeNote(row: HwNote): HwNote {
  return { ...row, amount: row.amount === null ? null : Number(row.amount) };
}

/**
 * Handwerker notları ve firma durumları (Supabase hw_ tabloları).
 * Değişiklikler önce ekranda uygulanır, hata olursa geri alınır.
 * Realtime ile diğer cihazlardaki değişiklikler anında gelir.
 */
export function useHandwerkerStore(user: User | null): HandwerkerStore {
  const [notes, setNotes] = useState<HwNote[]>([]);
  const [states, setStates] = useState<Map<FirmKey, HwFirmState>>(new Map());
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sync, setSync] = useState<SyncState>('idle');
  const [nonce, setNonce] = useState(0);
  const pending = useRef(0);
  const savedTimer = useRef<ReturnType<typeof setTimeout>>();

  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) {
      setNotes([]);
      setStates(new Map());
      setLoadError(null);
      return;
    }
    const sb = getSupabase();
    let active = true;
    setLoading(true);
    setLoadError(null);
    Promise.all([
      sb.from(NOTES).select(NOTE_COLUMNS).order('created_at', { ascending: false }),
      sb.from(STATES).select('firm_key, status, favorite, updated_at'),
    ])
      .then(([n, s]) => {
        if (!active) return;
        const err = n.error ?? s.error;
        if (err) {
          setLoadError(err.message);
          return;
        }
        setNotes((n.data as HwNote[]).map(normalizeNote));
        setStates(new Map((s.data as HwFirmState[]).map((r) => [r.firm_key, r])));
      })
      .catch((e: unknown) => active && setLoadError(e instanceof Error ? e.message : String(e)))
      .finally(() => active && setLoading(false));

    const channel = sb
      .channel(`hw-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: NOTES, filter: `user_id=eq.${userId}` }, (p) => {
        if (p.eventType === 'DELETE') {
          const id = (p.old as { id?: string }).id;
          if (id) setNotes((prev) => prev.filter((x) => x.id !== id));
          return;
        }
        const row = normalizeNote(p.new as HwNote);
        setNotes((prev) => {
          const cur = prev.find((x) => x.id === row.id);
          if (cur && cur.updated_at >= row.updated_at) return prev;
          return cur ? prev.map((x) => (x.id === row.id ? row : x)) : [row, ...prev];
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: STATES, filter: `user_id=eq.${userId}` }, (p) => {
        if (p.eventType === 'DELETE') return;
        const row = p.new as HwFirmState;
        setStates((prev) => {
          const cur = prev.get(row.firm_key);
          if (cur && cur.updated_at >= row.updated_at) return prev;
          return new Map(prev).set(row.firm_key, row);
        });
      })
      .subscribe();

    return () => {
      active = false;
      void sb.removeChannel(channel);
    };
  }, [userId, nonce]);

  useEffect(() => () => clearTimeout(savedTimer.current), []);

  /** Yazma işlemini sarar: kayıt durumunu günceller, hata olursa geri alır. */
  const run = useCallback(async (op: () => PromiseLike<{ error: { message: string } | null }>, rollback: () => void) => {
    pending.current += 1;
    setSync('saving');
    clearTimeout(savedTimer.current);
    let ok = true;
    try {
      const { error } = await op();
      if (error) throw new Error(error.message);
    } catch {
      ok = false;
      rollback();
    }
    pending.current -= 1;
    if (!ok) setSync('error');
    else if (pending.current === 0) {
      setSync('saved');
      savedTimer.current = setTimeout(() => setSync('idle'), 2000);
    }
    return ok;
  }, []);

  const addNote = useCallback(
    async (firmKey: FirmKey | null, draft: NoteDraft) => {
      const now = new Date().toISOString();
      const note: HwNote = {
        id: crypto.randomUUID(),
        firm_key: firmKey,
        ...draft,
        body: draft.body.trim(),
        pinned: false,
        done: false,
        created_at: now,
        updated_at: now,
      };
      setNotes((prev) => [note, ...prev]);
      return run(
        () => getSupabase().from(NOTES).insert(note),
        () => setNotes((prev) => prev.filter((x) => x.id !== note.id)),
      );
    },
    [run],
  );

  const updateNote = useCallback(
    async (id: string, patch: Partial<Omit<HwNote, 'id' | 'created_at'>>) => {
      let before: HwNote | undefined;
      const updated_at = new Date().toISOString();
      setNotes((prev) =>
        prev.map((x) => {
          if (x.id !== id) return x;
          before = x;
          return { ...x, ...patch, updated_at };
        }),
      );
      return run(
        () => getSupabase().from(NOTES).update(patch).eq('id', id),
        () => before && setNotes((prev) => prev.map((x) => (x.id === id ? before! : x))),
      );
    },
    [run],
  );

  const deleteNote = useCallback(
    async (id: string) => {
      const note = notes.find((x) => x.id === id) ?? null;
      if (!note) return null;
      setNotes((prev) => prev.filter((x) => x.id !== id));
      const ok = await run(
        () => getSupabase().from(NOTES).delete().eq('id', id),
        () => setNotes((prev) => [note, ...prev]),
      );
      return ok ? note : null;
    },
    [notes, run],
  );

  const restoreNote = useCallback(
    async (note: HwNote) => {
      setNotes((prev) => [note, ...prev.filter((x) => x.id !== note.id)]);
      return run(
        () => getSupabase().from(NOTES).insert(note),
        () => setNotes((prev) => prev.filter((x) => x.id !== note.id)),
      );
    },
    [run],
  );

  const writeState = useCallback(
    async (firmKey: FirmKey, patch: Partial<Pick<HwFirmState, 'status' | 'favorite'>>) => {
      const before = states.get(firmKey);
      const next: HwFirmState = {
        firm_key: firmKey,
        status: before?.status ?? 'open',
        favorite: before?.favorite ?? false,
        ...patch,
        updated_at: new Date().toISOString(),
      };
      setStates((prev) => new Map(prev).set(firmKey, next));
      return run(
        () =>
          getSupabase()
            .from(STATES)
            .upsert({ firm_key: firmKey, status: next.status, favorite: next.favorite }, { onConflict: 'user_id,firm_key' }),
        () =>
          setStates((prev) => {
            const m = new Map(prev);
            if (before) m.set(firmKey, before);
            else m.delete(firmKey);
            return m;
          }),
      );
    },
    [states, run],
  );

  const setStatus = useCallback((firmKey: FirmKey, status: FirmStatus) => writeState(firmKey, { status }), [writeState]);
  const toggleFavorite = useCallback(
    (firmKey: FirmKey) => writeState(firmKey, { favorite: !states.get(firmKey)?.favorite }),
    [writeState, states],
  );

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return {
    notes,
    states,
    loading,
    loadError,
    sync,
    reload,
    addNote,
    updateNote,
    deleteNote,
    restoreNote,
    setStatus,
    toggleFavorite,
  };
}
