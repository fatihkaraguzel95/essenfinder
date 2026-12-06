import { ExternalLink, Grid3x3, Layers, Store, TreeDeciduous, type LucideIcon } from 'lucide-react';
import type { Lang } from '../../i18n';

interface Shop {
  name: string;
  url: string;
  note: Record<Lang, string>;
}

interface Group {
  id: string;
  icon: LucideIcon;
  title: Record<Lang, string>;
  shops: Shop[];
}

/** Malzeme seçmek için siteler: online katalog, baumarkt ve Wolfsburg çevresindeki sergiler. */
const GROUPS: Group[] = [
  {
    id: 'tiles',
    icon: Grid3x3,
    title: { de: 'Fliesen & Feinsteinzeug', tr: 'Fayans ve seramik (kalebodur)' },
    shops: [
      { name: 'Kalebodur', url: 'https://www.kalebodur.com.tr/', note: { de: 'Türkischer Hersteller, Katalog zum Vergleichen', tr: 'Türk üretici, karşılaştırma için katalog' } },
      { name: 'Fliesen Kemmler', url: 'https://www.fliesen-kemmler.de/', note: { de: 'Großes Fliesensortiment online', tr: 'Geniş online fayans çeşidi' } },
      { name: 'Fliesen Dehm (Wolfsburg)', url: 'https://www.fliesen-dehm.com/', note: { de: '1.000 m² Ausstellung, Heinenkamp 7', tr: '1.000 m² sergi, Heinenkamp 7' } },
      { name: 'Fliesen Aktuell (Vorsfelde)', url: 'http://www.fliesen-aktuell-wolfsburg.de', note: { de: '450 m² Ausstellung, rund 3.000 Fliesen', tr: '450 m² sergi, yaklaşık 3.000 fayans' } },
      { name: 'Fliesenhandel Glasek (Wolfsburg)', url: 'https://www.fliesenhandel-glasek.de/', note: { de: 'Fliesen, Mosaik, auch Laminat und Vinyl', tr: 'Fayans, mozaik; laminat ve vinil de var' } },
      { name: 'Keramik Fliesen (Gifhorn)', url: 'https://keramik-fliesen-verkauf.de/', note: { de: 'Fliesenhandel mit Verlegung', tr: 'Döşemeli fayans satışı' } },
    ],
  },
  {
    id: 'laminate',
    icon: Layers,
    title: { de: 'Laminat & Vinyl', tr: 'Laminat ve vinil' },
    shops: [
      { name: 'EGGER', url: 'https://www.egger.com/', note: { de: 'Hersteller: Laminat- und Designböden', tr: 'Üretici: laminat ve dizayn zemin' } },
      { name: 'MEISTER', url: 'https://www.meister.com/', note: { de: 'Hersteller: Laminat, Parkett, Designböden', tr: 'Üretici: laminat, parke, dizayn zemin' } },
      { name: 'rainerfarbton (Wolfsburg)', url: 'https://rainerfarbton.de/bodenbelaege-wolfsburg/', note: { de: 'Beratung und Verlegung vor Ort', tr: 'Yerinde danışmanlık ve döşeme' } },
      { name: 'Schöner Boden', url: 'https://schoener-boden-wolfsburg.de/', note: { de: 'Laminat, Parkett, Designbeläge', tr: 'Laminat, parke, dizayn kaplama' } },
    ],
  },
  {
    id: 'parquet',
    icon: TreeDeciduous,
    title: { de: 'Parkett', tr: 'Parke' },
    shops: [
      { name: 'HARO', url: 'https://www.haro.com/', note: { de: 'Parkett-Hersteller aus Deutschland', tr: 'Alman parke üreticisi' } },
      { name: 'Holzland', url: 'https://www.holzland.de/', note: { de: 'Holzfachhandel, Händlersuche', tr: 'Ahşap uzman mağazası, bayi arama' } },
    ],
  },
  {
    id: 'diy',
    icon: Store,
    title: { de: 'Baumärkte (alles)', tr: 'Yapı marketler (hepsi)' },
    shops: [
      { name: 'HORNBACH', url: 'https://www.hornbach.de/', note: { de: 'Fliesen, Laminat, Parkett', tr: 'Fayans, laminat, parke' } },
      { name: 'OBI', url: 'https://www.obi.de/', note: { de: 'Fliesen, Laminat, Parkett', tr: 'Fayans, laminat, parke' } },
      { name: 'BAUHAUS', url: 'https://www.bauhaus.info/', note: { de: 'Fliesen, Laminat, Parkett', tr: 'Fayans, laminat, parke' } },
      { name: 'toom', url: 'https://toom.de/', note: { de: 'Fliesen, Laminat, Vinyl', tr: 'Fayans, laminat, vinil' } },
      { name: 'hagebau', url: 'https://www.hagebau.de/', note: { de: 'Fliesen, Laminat, Parkett', tr: 'Fayans, laminat, parke' } },
    ],
  },
];

export default function Materials({ lang }: { lang: Lang }) {
  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-600">
        {lang === 'de'
          ? 'Muster ansehen und Preise vergleichen. Die Preise trägst du anschließend im Kostenrechner ein.'
          : 'Numunelere bak, fiyatları karşılaştır. Sonra fiyatı maliyet hesabına gir.'}
      </p>
      {GROUPS.map((g) => {
        const Icon = g.icon;
        return (
          <section key={g.id}>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-500">
              <Icon className="h-4 w-4" aria-hidden />
              {g.title[lang]}
            </h3>
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
              {g.shops.map((s) => (
                <li key={s.url}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex min-h-14 items-center gap-3 px-4 py-2.5 transition hover:bg-cobalt-50 focus:outline-none focus-visible:bg-cobalt-50"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-slate-900">{s.name}</span>
                      <span className="block text-sm text-slate-500">{s.note[lang]}</span>
                    </span>
                    <ExternalLink className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-cobalt-700" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
