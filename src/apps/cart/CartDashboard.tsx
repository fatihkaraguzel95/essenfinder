// ============================================================
// Einkaufsliste — Ana panel (cartapp app/dashboard/page.tsx'ten taşındı)
// ============================================================
// Kullanıcının tüm alışveriş listelerini gösterir.
// Liste oluşturma ve koda katılma burada yapılır.
// Hesap işlemleri (şifre, çıkış) ortak Ayarlar sayfasındadır.
// ============================================================

import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { User } from '@supabase/supabase-js'
import { getSupabase } from '../../lib/supabase'
import type { ShoppingList } from './types'
import { getLists, saveLists } from './offlineStore'

export default function CartDashboard({ user }: { user: User }) {
  const [lists, setLists] = useState<ShoppingList[]>([])
  const [showCreate, setShowCreate] = useState(false)
  const [showJoin, setShowJoin] = useState(false)
  const [listName, setListName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [isOnline, setIsOnline] = useState(() => navigator.onLine)
  const navigate = useNavigate()

  // Çevrimiçi/çevrimdışı durum takibi
  useEffect(() => {
    const on = () => setIsOnline(true)
    const off = () => setIsOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  // --- LİSTELERİ YÜKLE ---
  // RLS sayesinde yalnızca üye olunan listeler gelir. Çevrimdışıysa önbellekten yüklenir.
  useEffect(() => {
    let active = true
    const load = async () => {
      const { data, error } = await getSupabase()
        .from('cart_lists')
        .select('*')
        .order('created_at', { ascending: false })
      if (!active) return
      if (data) {
        setLists(data as ShoppingList[])
        await saveLists(data as ShoppingList[]).catch(() => {})
      } else if (error) {
        const cached = await getLists().catch(() => [] as ShoppingList[])
        if (active) setLists(cached.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()))
      }
      if (active) setLoading(false)
    }
    void load()
    return () => { active = false }
  }, [user.id])

  // --- YENİ LİSTE OLUŞTUR ---
  // Liste ve sahibin üyeliği veritabanında tek işlemde oluşturulur (cart_create_list).
  const createList = async () => {
    if (!listName.trim() || busy) return
    setError('')
    setBusy(true)
    const { data, error } = await getSupabase().rpc('cart_create_list', { p_name: listName.trim() })
    setBusy(false)
    const list = data as ShoppingList | null
    if (error || !list) { setError('Liste oluşturulamadı.'); return }
    setListName('')
    setShowCreate(false)
    navigate(`/einkauf/${list.id}`)
  }

  // --- KODA KATIL ---
  const joinList = async () => {
    if (!joinCode.trim() || busy) return
    setError('')
    setBusy(true)
    const { data, error } = await getSupabase().rpc('cart_join_list', { p_code: joinCode.trim() })
    setBusy(false)
    if (error) { setError('Listeye katılınamadı'); return }
    if (!data) { setError('Liste kodu bulunamadı'); return }
    setJoinCode('')
    setShowJoin(false)
    navigate(`/einkauf/${data as string}`)
  }

  // --- LİSTEYİ SİL --- (yalnızca sahibi; RLS de zorlar)
  const deleteList = async (listId: string) => {
    const { error } = await getSupabase().from('cart_lists').delete().eq('id', listId)
    if (error) { setError('Liste silinemedi.'); return }
    setLists(prev => prev.filter(l => l.id !== listId))
    setConfirmDelete(null)
  }

  if (loading) {
    return (
      <div className="min-h-dvh bg-slate-950 flex items-center justify-center">
        <div className="text-slate-400 text-lg">Yükleniyor...</div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-slate-950 text-white">

      {!isOnline && (
        <div className="bg-amber-900 border-b border-amber-700 text-amber-200 text-xs text-center py-2 px-4">
          Çevrimdışı — listeler önbellekten gösteriliyor
        </div>
      )}

      <div className="bg-slate-900 border-b border-slate-800 px-4 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="min-w-0">
          <h1 className="font-bold text-lg text-white">🛒 Listelerim</h1>
          <p className="text-slate-500 text-xs mt-0.5 truncate max-w-[12rem]">{user.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/uygulamalar"
            className="text-slate-300 text-sm bg-slate-800 px-4 py-2.5 rounded-xl active:scale-95 transition-all"
          >
            Uygulamalar
          </Link>
          <Link
            to="/ayarlar"
            className="text-slate-300 text-sm bg-slate-800 px-3 py-2.5 rounded-xl active:scale-95 transition-all"
            title="Ayarlar"
            aria-label="Ayarlar"
          >
            ⚙️
          </Link>
        </div>
      </div>

      <div className="p-4 max-w-lg mx-auto">

        <div className="grid grid-cols-2 gap-3 mb-5">
          <button
            onClick={() => { setShowCreate(!showCreate); setShowJoin(false); setError('') }}
            className="bg-green-700 hover:bg-green-600 text-white font-bold rounded-2xl py-5 text-sm active:scale-95 transition-all"
          >
            + Liste Oluştur
          </button>
          <button
            onClick={() => { setShowJoin(!showJoin); setShowCreate(false); setError('') }}
            className="bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-2xl py-5 text-sm active:scale-95 transition-all"
          >
            # Koda Katıl
          </button>
        </div>

        {showCreate && (
          <div className="bg-slate-800 rounded-2xl p-4 mb-4">
            <h3 className="font-semibold mb-3 text-slate-200">Yeni Liste Oluştur</h3>
            <input
              type="text"
              placeholder="Liste adı (örn: Haftalık Market)"
              value={listName}
              onChange={(e) => setListName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && createList()}
              className="w-full bg-slate-700 text-white rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-green-500 placeholder-slate-400 mb-3"
              autoFocus
            />
            <div className="flex gap-2">
              <button onClick={createList} disabled={busy} className="flex-1 bg-green-600 disabled:opacity-50 py-3 rounded-xl text-sm font-bold active:scale-95">Oluştur</button>
              <button onClick={() => setShowCreate(false)} className="flex-1 bg-slate-700 py-3 rounded-xl text-sm active:scale-95">İptal</button>
            </div>
          </div>
        )}

        {showJoin && (
          <div className="bg-slate-800 rounded-2xl p-4 mb-4">
            <h3 className="font-semibold mb-3 text-slate-200">Listeye Katıl</h3>
            <input
              type="text"
              placeholder="6 haneli kod (örn: ABC123)"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && joinList()}
              className="w-full bg-slate-700 text-white rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-green-500 placeholder-slate-400 mb-3 tracking-widest font-mono text-center text-lg"
              autoFocus
              maxLength={6}
            />
            <div className="flex gap-2">
              <button onClick={joinList} disabled={busy} className="flex-1 bg-green-600 disabled:opacity-50 py-3 rounded-xl text-sm font-bold active:scale-95">Katıl</button>
              <button onClick={() => setShowJoin(false)} className="flex-1 bg-slate-700 py-3 rounded-xl text-sm active:scale-95">İptal</button>
            </div>
          </div>
        )}

        {error && (
          <div role="alert" className="bg-red-950 border border-red-800 text-red-300 text-sm rounded-xl px-4 py-3 mb-4">{error}</div>
        )}

        {lists.length === 0 ? (
          <div className="text-center py-16 text-slate-500">
            <div className="text-5xl mb-4">🛒</div>
            <p className="font-medium">Henüz listeniz yok</p>
            <p className="text-sm mt-1">Liste oluşturun veya bir koda katılın</p>
          </div>
        ) : (
          <div className="space-y-3">
            <h2 className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Listeler ({lists.length})</h2>
            {lists.map(list => (
              <div key={list.id} className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden">
                {confirmDelete === list.id ? (
                  <div className="p-4 flex items-center justify-between gap-3">
                    <p className="text-sm text-red-300 font-medium">&quot;{list.name}&quot; silinsin mi?</p>
                    <div className="flex gap-2 flex-shrink-0">
                      <button onClick={() => deleteList(list.id)} className="bg-red-700 text-white text-xs font-bold px-3 py-2.5 rounded-xl active:scale-95">Sil</button>
                      <button onClick={() => setConfirmDelete(null)} className="bg-slate-700 text-slate-300 text-xs px-3 py-2.5 rounded-xl active:scale-95">İptal</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center">
                    <button
                      onClick={() => navigate(`/einkauf/${list.id}`)}
                      className="flex-1 p-4 text-left active:bg-slate-700 transition-all"
                    >
                      <div className="font-semibold text-white">{list.name}</div>
                      <div className="text-slate-500 text-xs mt-1 font-mono">KOD: {list.join_code}</div>
                    </button>
                    {list.owner_id === user.id ? (
                      <button
                        onClick={() => setConfirmDelete(list.id)}
                        aria-label={`${list.name} listesini sil`}
                        className="px-4 py-4 text-slate-600 hover:text-red-400 transition-colors active:scale-95 text-lg flex-shrink-0"
                      >
                        🗑️
                      </button>
                    ) : (
                      <span className="px-4 text-slate-600 text-xl">›</span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
