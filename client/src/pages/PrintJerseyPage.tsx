import { Printer, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useParams, useSearchParams } from 'react-router';
import { JerseyArt } from '../components/JerseyArt';
import { useAuth } from '../lib/auth';
import { formatDate, formatMoney } from '../lib/format';
import { matchResult } from '../lib/memories';
import type { Memory } from '../lib/types';
import { useJersey } from '../lib/useJerseys';

/**
 * A one-page sheet for a jersey, for a display frame or insurance records. Always printed
 * black on white, whatever the app's theme. Opens the print dialog once it's ready
 * (add ?noprint to skip that).
 */
export function PrintJerseyPage() {
  const id = Number(useParams().id);
  const [params] = useSearchParams();
  const { jersey, error } = useJersey(id);
  const { user, ready } = useAuth();
  const [imageReady, setImageReady] = useState(false);
  const [memories, setMemories] = useState<Memory[] | null>(null);

  useEffect(() => {
    api.listMemories(id).then(setMemories, () => setMemories([]));
  }, [id]);
  const printed = useRef(false);

  const cover = jersey?.photos[0];

  useEffect(() => {
    if (jersey) document.title = `${jersey.club} ${jersey.season} · PG23`;
  }, [jersey]);

  // Wait for the photo (and for login, which decides whether prices show) before printing.
  useEffect(() => {
    if (!jersey || !ready || !memories || printed.current || params.has('noprint')) return;
    if (cover && !imageReady) return;
    printed.current = true;
    const t = setTimeout(() => window.print(), 300);
    return () => clearTimeout(t);
  }, [jersey, ready, memories, cover, imageReady, params]);

  if (error) return <p className="p-10 text-center">{error}</p>;
  if (!jersey) return <p className="p-10 text-center text-[#555]">Loading…</p>;

  const mine = !!user && jersey.userId === user.id;
  const player = [jersey.playerName, jersey.playerNumber && `#${jersey.playerNumber}`]
    .filter(Boolean)
    .join(' ');
  const rows: [string, string | null | undefined][] = [
    ['Kit', jersey.kitType],
    ['Version', jersey.version],
    ['Condition', jersey.condition],
    ['Size', jersey.size],
    ['Manufacturer', jersey.brand],
    ['Sponsor', jersey.sponsor],
    ['League', jersey.league],
    ['Competition', jersey.competition],
    ['Signed', jersey.signed ? 'Yes' : null],
    ['Acquired', formatDate(jersey.acquiredOn)],
    ...(mine
      ? ([
          ['Price paid', formatMoney(jersey.pricePaid)],
          ['Estimated value', formatMoney(jersey.estimatedValue)],
        ] as [string, string | null][])
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#e9ebef] py-8 text-[#111] print:bg-white print:py-0">
      <style>{'@page { size: A4; margin: 14mm; } @media print { html, body { background: #fff !important; } }'}</style>

      <div className="mx-auto mb-4 flex max-w-[190mm] justify-end gap-2 print:hidden">
        <button
          className="inline-flex items-center gap-2 rounded-lg bg-[#111] px-4 py-2 text-sm font-semibold text-white"
          onClick={() => window.print()}
        >
          <Printer size={16} /> Print
        </button>
        <button
          className="inline-flex items-center gap-2 rounded-lg border border-[#bbb] bg-white px-4 py-2 text-sm font-semibold"
          onClick={() => window.close()}
        >
          <X size={16} /> Close
        </button>
      </div>

      <article className="mx-auto max-w-[190mm] bg-white p-[12mm] shadow-lg print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-end justify-between border-b-2 border-[#111] pb-3">
          <div className="font-display text-sm font-bold uppercase tracking-[0.3em]">PG23 Jersey Collection</div>
          <div className="text-xs text-[#555]">No. {String(jersey.id).padStart(4, '0')}</div>
        </header>

        <div className="mt-6 grid grid-cols-[1fr_1fr] gap-8">
          <div className="flex aspect-[4/5] items-center justify-center overflow-hidden rounded-lg border border-[#ddd] bg-[#f6f6f6]">
            {cover ? (
              <img
                src={cover.url}
                alt=""
                className="h-full w-full object-contain"
                onLoad={() => setImageReady(true)}
                onError={() => setImageReady(true)}
              />
            ) : (
              <JerseyArt
                primary={jersey.primaryColor}
                secondary={jersey.secondaryColor}
                name={jersey.playerName}
                number={jersey.playerNumber}
                className="h-4/5 w-4/5"
              />
            )}
          </div>

          <div>
            <h1 className="font-display text-5xl font-bold uppercase leading-[0.95]">{jersey.club}</h1>
            <p className="mt-1 font-display text-2xl font-semibold">{jersey.season}</p>
            {player && <p className="mt-3 text-lg">{player}</p>}
            <div className="mt-4 flex items-center gap-2 text-xs text-[#555]">
              <span
                className="h-5 w-5 rounded-full border border-[#999]"
                style={{ background: jersey.primaryColor, printColorAdjust: 'exact' }}
              />
              <span
                className="h-5 w-5 rounded-full border border-[#999]"
                style={{ background: jersey.secondaryColor, printColorAdjust: 'exact' }}
              />
              Club colours
            </div>
            <dl className="mt-6 text-sm">
              {rows
                .filter(([, v]) => v)
                .map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 border-b border-[#e3e3e3] py-2">
                    <dt className="text-[#555]">{label}</dt>
                    <dd className="text-right font-semibold">{value}</dd>
                  </div>
                ))}
            </dl>
          </div>
        </div>

        {jersey.notes && (
          <section className="mt-8">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.2em]">The story</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{jersey.notes}</p>
          </section>
        )}

        {memories && memories.length > 0 && (
          <section className="mt-8">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.2em]">Matchday memories</h2>
            <table className="mt-2 w-full text-left text-sm">
              <tbody>
                {memories.map((m) => {
                  const r = matchResult(m);
                  return (
                    <tr key={m.id} className="border-b border-[#e3e3e3] align-top">
                      <td className="w-28 py-1.5 pr-3 text-[#555]">{formatDate(m.matchDate)}</td>
                      <td className="py-1.5 pr-3">
                        <span className="font-semibold">vs {m.opponent}</span>
                        {r && ` · ${r.word} ${m.scoreFor}–${m.scoreAgainst}`}
                        {(m.competition || m.venue) && (
                          <span className="text-[#555]"> · {[m.competition, m.venue].filter(Boolean).join(', ')}</span>
                        )}
                        {m.note && <div className="text-xs text-[#555]">{m.note}</div>}
                      </td>
                      <td className="w-24 py-1.5 text-right text-xs text-[#555]">
                        {m.attended ? 'At the ground' : 'Watched'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}

        {jersey.photos.length > 1 && (
          <section className="mt-8 grid grid-cols-4 gap-3">
            {jersey.photos.slice(1, 5).map((p) => (
              <img key={p.id} src={p.url} alt="" className="aspect-square w-full rounded border border-[#ddd] object-cover" />
            ))}
          </section>
        )}

        <footer className="mt-10 border-t border-[#ddd] pt-3 text-xs text-[#777]">
          Printed {new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}
        </footer>
      </article>
    </div>
  );
}
