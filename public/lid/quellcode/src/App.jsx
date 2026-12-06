// Lern- und Prüfungs-App für den Test "Leben in Deutschland" (Niedersachsen)
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import DATA from './data.js';
import KITAP from './kitap.js';
import './kitap.css';

const FRAGEN = DATA.fragen;
const PRUEFUNG = DATA.meta.pruefung; // 33 Fragen, 60 Minuten, 17 richtig
const BUCHSTABEN = ['A', 'B', 'C', 'D'];

// ---------- Hilfsfunktionen ----------

// Lokalen Speicher sicher lesen
function laden(key, standard) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : standard;
  } catch {
    return standard;
  }
}

// Lokalen Speicher sicher schreiben
function speichern(key, wert) {
  try {
    localStorage.setItem(key, JSON.stringify(wert));
  } catch {
    /* Speicher nicht verfügbar – ignorieren */
  }
}

// Zustand, der im Browser gespeichert bleibt
function useGespeichert(key, standard) {
  const [wert, setWert] = useState(() => laden(key, standard));
  useEffect(() => { speichern(key, wert); }, [key, wert]);
  return [wert, setWert];
}

// Liste zufällig mischen (Fisher-Yates)
function mischen(liste) {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Index der richtigen Antwort
const richtigIndex = (q) => q.antworten.findIndex((a) => a.richtig);

// Zeit im Format mm:ss
const zeitFormat = (s) =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

// ---------- Filter ----------
const FILTER = [
  { id: 'alle', label: 'Tümü (310)' },
  { id: 'allgemein', label: 'Genel (1–300)' },
  { id: 'nds', label: 'Niedersachsen (301–310)' },
  { id: 'bild', label: 'Resimli' },
  { id: 'falsch', label: 'Yanlış yaptıklarım' },
  { id: 'markiert', label: 'İşaretlediklerim' },
  { id: 'neu', label: 'Hiç çözülmemiş' },
];

function filtern(filter, stats, markiert) {
  return FRAGEN.filter((q) => {
    const s = stats[q.nr];
    switch (filter) {
      case 'allgemein': return q.nr <= 300;
      case 'nds': return q.nr > 300;
      case 'bild': return !!q.bildData;
      case 'falsch': return s && s.letzte === false;
      case 'markiert': return markiert.includes(q.nr);
      case 'neu': return !s;
      default: return true;
    }
  });
}

// ---------- Fragekarte ----------
function FrageKarte({ q, gewaehlt, onWahl, aufgedeckt, zeigeTr, markiert, onMarkieren, kopf }) {
  const ri = richtigIndex(q);
  return (
    <div className="karte">
      <div className="karte-kopf">
        <span className="badge">{kopf || `Soru ${q.nr}`}</span>
        <span className={`badge ${q.nr > 300 ? 'nds' : ''}`}>
          {q.nr > 300 ? 'Niedersachsen' : 'Genel'}
        </span>
        {onMarkieren && (
          <button className={`stern ${markiert ? 'an' : ''}`} onClick={onMarkieren} title="İşaretle">
            {markiert ? '★' : '☆'}
          </button>
        )}
      </div>

      {!q.bildData && <h2 className="frage">{q.frage_de}</h2>}
      {q.bildData && (
        <>
          <h2 className="frage">{q.frage_de}</h2>
          <img className="bild" src={q.bildData} alt={`Soru ${q.nr} resmi`} />
        </>
      )}
      {zeigeTr && <p className="tr">🇹🇷 {q.frage_tr}</p>}

      <div className="antworten">
        {q.antworten.map((a, i) => {
          let klasse = 'antwort';
          if (gewaehlt === i) klasse += ' gewaehlt';
          if (aufgedeckt) {
            if (i === ri) klasse += ' richtig';
            else if (gewaehlt === i) klasse += ' falsch';
          }
          return (
            <button key={i} className={klasse} onClick={() => onWahl && onWahl(i)} disabled={!onWahl}>
              <span className="buchstabe">{BUCHSTABEN[i]}</span>
              <span className="atext">
                {a.de}
                {zeigeTr && a.tr !== a.de && <small className="tr">{a.tr}</small>}
              </span>
              {aufgedeckt && i === ri && <span className="haken">✓</span>}
              {aufgedeckt && gewaehlt === i && i !== ri && <span className="kreuz">✗</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Modus: Lernen (der Reihe nach / zufällig) ----------
function Lernen({ zufaellig, stats, setStats, markiert, setMarkiert, zeigeTr }) {
  const [filter, setFilter] = useState('alle');
  const [seed, setSeed] = useState(0);
  const liste = useMemo(() => {
    const l = filtern(filter, stats, markiert);
    return zufaellig ? mischen(l) : l;
    // Liste nur bei Filterwechsel/neu mischen neu bilden
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, zufaellig, seed]);
  const [pos, setPos] = useGespeichert(zufaellig ? 'lid_pos_zufall' : 'lid_pos_reihe', 0);
  const [wahl, setWahl] = useState(null);
  const [sprung, setSprung] = useState('');

  const p = Math.min(pos, Math.max(0, liste.length - 1));
  const q = liste[p];

  useEffect(() => { setWahl(null); }, [p, filter, seed]);

  const waehlen = useCallback(
    (i) => {
      if (wahl !== null || !q) return;
      setWahl(i);
      const ok = i === richtigIndex(q);
      setStats((s) => {
        const alt = s[q.nr] || { r: 0, f: 0 };
        return { ...s, [q.nr]: { r: alt.r + (ok ? 1 : 0), f: alt.f + (ok ? 0 : 1), letzte: ok } };
      });
    },
    [wahl, q, setStats]
  );

  const weiter = useCallback(() => setPos(Math.min(p + 1, liste.length - 1)), [p, liste.length, setPos]);
  const zurueck = useCallback(() => setPos(Math.max(p - 1, 0)), [p, setPos]);

  // Tastatur: 1-4 / A-D wählen, Pfeiltasten blättern
  useEffect(() => {
    const h = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      const k = e.key.toLowerCase();
      const idx = ['1', '2', '3', '4'].indexOf(k) >= 0 ? Number(k) - 1 : ['a', 'b', 'c', 'd'].indexOf(k);
      if (idx >= 0) waehlen(idx);
      if (e.key === 'ArrowRight' || e.key === 'Enter') weiter();
      if (e.key === 'ArrowLeft') zurueck();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [waehlen, weiter, zurueck]);

  const umschalten = () =>
    q && setMarkiert((m) => (m.includes(q.nr) ? m.filter((x) => x !== q.nr) : [...m, q.nr]));

  return (
    <div>
      <div className="leiste">
        <select value={filter} onChange={(e) => { setFilter(e.target.value); setPos(0); }}>
          {FILTER.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
        {zufaellig ? (
          <button className="btn hell" onClick={() => { setSeed((s) => s + 1); setPos(0); }}>🔀 Yeniden karıştır</button>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); const i = liste.findIndex((x) => x.nr === Number(sprung)); if (i >= 0) setPos(i); setSprung(''); }}>
            <input value={sprung} onChange={(e) => setSprung(e.target.value)} placeholder="Soru no." inputMode="numeric" />
            <button className="btn hell">Git</button>
          </form>
        )}
        <span className="zaehler">{liste.length ? `${p + 1} / ${liste.length}` : '0'}</span>
      </div>

      {liste.length > 0 && (
        <div className="fortschritt"><div style={{ width: `${((p + 1) / liste.length) * 100}%` }} /></div>
      )}

      {!q ? (
        <div className="karte leer">Bu filtrede soru yok.</div>
      ) : (
        <>
          <FrageKarte
            q={q}
            gewaehlt={wahl}
            onWahl={waehlen}
            aufgedeckt={wahl !== null}
            zeigeTr={zeigeTr}
            markiert={markiert.includes(q.nr)}
            onMarkieren={umschalten}
          />
          {wahl !== null && (
            <div className={`feedback ${wahl === richtigIndex(q) ? 'ok' : 'nein'}`}>
              {wahl === richtigIndex(q) ? '✓ Doğru!' : `✗ Yanlış. Doğru cevap: ${BUCHSTABEN[richtigIndex(q)]} – ${q.richtige_antwort_de}`}
            </div>
          )}
          <div className="nav unten">
            <button className="btn hell" onClick={zurueck} disabled={p === 0}>← Önceki</button>
            <button className="btn" onClick={weiter} disabled={p >= liste.length - 1}>Sonraki →</button>
          </div>
          <p className="tipp">Klavye: 1–4 veya A–D ile cevapla, ← → ile gezin.</p>
        </>
      )}
    </div>
  );
}

// ---------- Modus: Prüfungssimulation ----------
function neuePruefung() {
  // 30 allgemeine + 3 Niedersachsen-Fragen, nach Nummer sortiert wie im echten Fragebogen
  const allg = mischen(FRAGEN.filter((q) => q.nr <= 300)).slice(0, PRUEFUNG.allgemein);
  const land = mischen(FRAGEN.filter((q) => q.nr > 300)).slice(0, PRUEFUNG.bundesland);
  return [...allg.sort((a, b) => a.nr - b.nr), ...land.sort((a, b) => a.nr - b.nr)].map((q) => q.nr);
}

function Pruefung({ setStats, zeigeTrGlobal }) {
  const [sitzung, setSitzung] = useGespeichert('lid_pruefung', null);
  const [verlauf, setVerlauf] = useGespeichert('lid_verlauf', []);
  const [schwelle, setSchwelle] = useGespeichert('lid_schwelle', PRUEFUNG.bestanden_ab_einbuergerung);
  const [nurFalsch, setNurFalsch] = useState(false);
  const [jetzt, setJetzt] = useState(Date.now());

  const laeuft = sitzung && !sitzung.fertig;

  // Sekunden-Takt für den Timer
  useEffect(() => {
    if (!laeuft) return;
    const t = setInterval(() => setJetzt(Date.now()), 1000);
    return () => clearInterval(t);
  }, [laeuft]);

  const rest = laeuft ? Math.max(0, Math.round((sitzung.ende - jetzt) / 1000)) : 0;

  const abgeben = useCallback(() => {
    const s = sitzung;
    if (!s || s.fertig) return;
    {
      const qs = s.fragen.map((nr) => FRAGEN[nr - 1]);
      const richtig = qs.filter((q, i) => s.antworten[i] === richtigIndex(q)).length;
      const dauer = Math.round((Math.min(Date.now(), s.ende) - s.start) / 1000);
      // Statistik aktualisieren
      setStats((st) => {
        const n = { ...st };
        qs.forEach((q, i) => {
          if (s.antworten[i] == null) return;
          const ok = s.antworten[i] === richtigIndex(q);
          const alt = n[q.nr] || { r: 0, f: 0 };
          n[q.nr] = { r: alt.r + (ok ? 1 : 0), f: alt.f + (ok ? 0 : 1), letzte: ok };
        });
        return n;
      });
      setVerlauf((v) => [{ datum: Date.now(), richtig, gesamt: qs.length, dauer, schwelle: s.schwelle }, ...v].slice(0, 50));
      setSitzung({ ...s, fertig: true, richtig, dauer });
    }
  }, [sitzung, setSitzung, setStats, setVerlauf]);

  // Zeit abgelaufen → automatisch abgeben
  useEffect(() => {
    if (laeuft && rest === 0) abgeben();
  }, [laeuft, rest, abgeben]);

  const starten = () => {
    const start = Date.now();
    setSitzung({
      fragen: neuePruefung(),
      antworten: Array(PRUEFUNG.fragen).fill(null),
      markiert: [],
      pos: 0,
      start,
      ende: start + PRUEFUNG.zeit_minuten * 60 * 1000,
      schwelle,
      fertig: false,
    });
    setNurFalsch(false);
  };

  // ----- Startbildschirm -----
  if (!sitzung) {
    return (
      <div className="karte start">
        <h2>Sınav Simülasyonu</h2>
        <ul className="regeln">
          <li><b>{PRUEFUNG.fragen} soru</b>: {PRUEFUNG.allgemein} genel + {PRUEFUNG.bundesland} Niedersachsen sorusu (310 soruluk katalogdan rastgele)</li>
          <li>Süre: <b>{PRUEFUNG.zeit_minuten} dakika</b> – süre bitince sınav otomatik teslim edilir</li>
          <li>Her sorunun 4 şıkkı var, yalnızca 1'i doğru</li>
          <li>Sınav sırasında doğru/yanlış gösterilmez; sonuç teslimden sonra</li>
        </ul>
        <div className="schwelle">
          <label>
            <input type="radio" checked={schwelle === 17} onChange={() => setSchwelle(17)} />
            <span><b>Vatandaşlık (Einbürgerungstest):</b> en az 17 doğru → en fazla 16 yanlış hakkı</span>
          </label>
          <label>
            <input type="radio" checked={schwelle === 15} onChange={() => setSchwelle(15)} />
            <span><b>Uyum kursu (Leben in Deutschland):</b> en az 15 doğru → en fazla 18 yanlış hakkı</span>
          </label>
        </div>
        <button className="btn gross" onClick={starten}>Sınavı başlat</button>
        {verlauf.length > 0 && (
          <div className="verlauf">
            <h3>Önceki sınavlar</h3>
            {verlauf.slice(0, 10).map((v, i) => (
              <div key={i} className="verlauf-zeile">
                <span>{new Date(v.datum).toLocaleString('tr-TR')}</span>
                <span>{v.richtig}/{v.gesamt} doğru</span>
                <span>{zeitFormat(v.dauer)}</span>
                <span className={v.richtig >= v.schwelle ? 'ok' : 'nein'}>{v.richtig >= v.schwelle ? 'GEÇTİ' : 'KALDI'}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const qs = sitzung.fragen.map((nr) => FRAGEN[nr - 1]);

  // ----- Ergebnis -----
  if (sitzung.fertig) {
    const bestanden = sitzung.richtig >= sitzung.schwelle;
    const falsch = qs.length - sitzung.richtig;
    const unbeantwortet = sitzung.antworten.filter((a) => a == null).length;
    return (
      <div>
        <div className={`karte ergebnis ${bestanden ? 'ok' : 'nein'}`}>
          <h2>{bestanden ? '🎉 Geçtin!' : '❌ Kaldın'}</h2>
          <div className="gross-zahl">{sitzung.richtig} / {qs.length}</div>
          <p>
            {falsch} yanlış{unbeantwortet ? ` (${unbeantwortet} boş)` : ''} · gerekli: en az {sitzung.schwelle} doğru (en fazla {qs.length - sitzung.schwelle} yanlış) · süre {zeitFormat(sitzung.dauer)}
          </p>
          <div className="nav">
            <button className="btn" onClick={starten}>Yeni sınav</button>
            <button className="btn hell" onClick={() => setSitzung(null)}>Ana ekran</button>
            <label className="check"><input type="checkbox" checked={nurFalsch} onChange={(e) => setNurFalsch(e.target.checked)} /> Yalnızca yanlışları göster</label>
          </div>
        </div>
        {qs.map((q, i) =>
          nurFalsch && sitzung.antworten[i] === richtigIndex(q) ? null : (
            <FrageKarte key={q.nr} q={q} gewaehlt={sitzung.antworten[i]} aufgedeckt zeigeTr kopf={`${i + 1}. soru · Katalog no. ${q.nr}`} />
          )
        )}
      </div>
    );
  }

  // ----- Laufende Prüfung -----
  const pos = sitzung.pos;
  const q = qs[pos];
  const setze = (aend) => setSitzung((s) => ({ ...s, ...aend(s) }));
  const beantwortet = sitzung.antworten.filter((a) => a != null).length;

  return (
    <div className="pruefung">
      <div className="leiste">
        <span className={`timer ${rest < 300 ? 'knapp' : ''}`}>⏱ {zeitFormat(rest)}</span>
        <span className="zaehler">{beantwortet} / {qs.length} cevaplandı</span>
        <button className="btn rot" onClick={() => { if (confirm(`Sınavı teslim etmek istiyor musun? (${qs.length - beantwortet} soru boş)`)) abgeben(); }}>Teslim et</button>
      </div>

      <div className="raster">
        {qs.map((x, i) => (
          <button
            key={i}
            className={`zelle ${i === pos ? 'aktiv' : ''} ${sitzung.antworten[i] != null ? 'beantwortet' : ''} ${sitzung.markiert.includes(i) ? 'markiert' : ''}`}
            onClick={() => setze(() => ({ pos: i }))}
          >{i + 1}</button>
        ))}
      </div>

      <FrageKarte
        q={q}
        kopf={`${pos + 1}. soru / ${qs.length}`}
        gewaehlt={sitzung.antworten[pos]}
        onWahl={(i) => setze((s) => { const a = [...s.antworten]; a[pos] = i; return { antworten: a }; })}
        aufgedeckt={false}
        zeigeTr={zeigeTrGlobal}
        markiert={sitzung.markiert.includes(pos)}
        onMarkieren={() => setze((s) => ({ markiert: s.markiert.includes(pos) ? s.markiert.filter((x) => x !== pos) : [...s.markiert, pos] }))}
      />
      <div className="nav unten">
        <button className="btn hell" disabled={pos === 0} onClick={() => setze(() => ({ pos: pos - 1 }))}>← Önceki</button>
        <button className="btn" disabled={pos === qs.length - 1} onClick={() => setze(() => ({ pos: pos + 1 }))}>Sonraki →</button>
      </div>
      <p className="tipp">★ ile emin olmadığın soruları işaretleyip sonra dönebilirsin. Gerçek sınavda Türkçe çeviri yoktur.</p>
    </div>
  );
}

// ---------- Statistik ----------
function Statistik({ stats, setStats, markiert }) {
  const gesehen = Object.keys(stats).length;
  const richtigZuletzt = Object.values(stats).filter((s) => s.letzte).length;
  const schwer = Object.entries(stats)
    .filter(([, s]) => s.f > 0)
    .sort((a, b) => b[1].f - a[1].f)
    .slice(0, 20);
  return (
    <div className="karte">
      <h2>İstatistik</h2>
      <div className="kacheln">
        <div><b>{gesehen}</b><span>/ 310 soru çözüldü</span></div>
        <div><b>{richtigZuletzt}</b><span>son denemede doğru</span></div>
        <div><b>{gesehen - richtigZuletzt}</b><span>son denemede yanlış</span></div>
        <div><b>{markiert.length}</b><span>işaretli</span></div>
      </div>
      <div className="fortschritt gross"><div style={{ width: `${(richtigZuletzt / 310) * 100}%` }} /></div>
      {schwer.length > 0 && (
        <>
          <h3>En çok yanlış yaptığın sorular</h3>
          {schwer.map(([nr, s]) => (
            <div key={nr} className="verlauf-zeile">
              <span>#{nr}</span>
              <span className="lang">{FRAGEN[nr - 1].frage_de}</span>
              <span className="nein">{s.f}× yanlış</span>
            </div>
          ))}
        </>
      )}
      <button className="btn hell" onClick={() => { if (confirm('Tüm istatistikler silinsin mi?')) setStats({}); }}>İstatistikleri sıfırla</button>
    </div>
  );
}

// ---------- Kitapçık (Lernheft) ----------
// Bild-Platzhalter in der Liste durch eingebettete Bilder ersetzen
const KITAP_HTML = {
  ...KITAP,
  liste: KITAP.liste.replace(/__IMG_(\d+)__/g, (_, n) => FRAGEN[Number(n) - 1].bildData),
};
function Kitapcik() {
  const [teil, setTeil] = useGespeichert('lid_kitap', 'hikaye');
  useEffect(() => { window.scrollTo(0, 0); }, [teil]);
  return (
    <div>
      <div className="segment">
        <button className={teil === 'madde' ? 'aktiv' : ''} onClick={() => setTeil('madde')}>Madde madde</button>
        <button className={teil === 'hikaye' ? 'aktiv' : ''} onClick={() => setTeil('hikaye')}>Hikâye</button>
        <button className={teil === 'liste' ? 'aktiv' : ''} onClick={() => setTeil('liste')}>Tüm cevaplar</button>
      </div>
      {/* Inhalt stammt aus den eigenen PDF-Vorlagen */}
      <div className="karte kitap" dangerouslySetInnerHTML={{ __html: KITAP_HTML[teil] }} />
    </div>
  );
}

// ---------- Hauptkomponente ----------
const MODI = [
  { id: 'reihe', label: '📖 Sırayla çalış' },
  { id: 'zufall', label: '🔀 Rastgele pratik' },
  { id: 'pruefung', label: '📝 Sınav simülasyonu' },
  { id: 'kitap', label: '📚 Kitapçık' },
  { id: 'stat', label: '📊 İstatistik' },
];

export default function App() {
  const [modus, setModus] = useGespeichert('lid_modus', 'reihe');
  const [stats, setStats] = useGespeichert('lid_stats', {});
  const [markiert, setMarkiert] = useGespeichert('lid_markiert', []);
  const [zeigeTr, setZeigeTr] = useGespeichert('lid_tr_v2', false);

  return (
    <div className="app">
      <header>
        <div className="titel">
          <h1>Leben in Deutschland</h1>
          <span>Niedersachsen · 310 soru · Türkçe çeviri</span>
        </div>
        <button className={`tr-knopf ${zeigeTr ? 'an' : ''}`} onClick={() => setZeigeTr((v) => !v)}>
          🇹🇷 {zeigeTr ? 'Çeviriyi gizle' : 'Türkçe çeviri'}
        </button>
      </header>
      <nav className="tabs">
        {MODI.map((m) => (
          <button key={m.id} className={modus === m.id ? 'aktiv' : ''} onClick={() => setModus(m.id)}>{m.label}</button>
        ))}
      </nav>
      <main>
        {modus === 'reihe' && <Lernen key="reihe" zufaellig={false} {...{ stats, setStats, markiert, setMarkiert, zeigeTr }} />}
        {modus === 'zufall' && <Lernen key="zufall" zufaellig {...{ stats, setStats, markiert, setMarkiert, zeigeTr }} />}
        {modus === 'pruefung' && <Pruefung setStats={setStats} zeigeTrGlobal={zeigeTr} />}
        {modus === 'kitap' && <Kitapcik />}
        {modus === 'stat' && <Statistik {...{ stats, setStats, markiert }} />}
      </main>
      <footer>Kaynak: BAMF Gesamtfragenkatalog (oet.bamf.de) · Sınav kuralları: EinbTestV § 1</footer>
    </div>
  );
}
