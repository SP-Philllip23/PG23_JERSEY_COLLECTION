import { ArrowLeft, ChevronLeft, ChevronRight, Expand, Pencil, PenLine, Printer, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { JerseyImage } from '../components/JerseyImage';
import { LikeButton } from '../components/LikeButton';
import { MatchdayMemories } from '../components/MatchdayMemories';
import { PhotoViewer } from '../components/PhotoViewer';
import { ErrorState } from '../components/States';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate, formatMoney } from '../lib/format';
import { playerPath } from '../lib/players';
import { useJersey } from '../lib/useJerseys';

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-fg/[0.06] py-3 last:border-0">
      <dt className="text-sm text-ink-400">{label}</dt>
      <dd className="text-right text-sm font-medium text-ink-100">{value}</dd>
    </div>
  );
}

export function JerseyDetailPage() {
  const id = Number(useParams().id);
  const { jersey, setJersey, loading, error } = useJersey(id);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [photoIndex, setPhotoIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState(false);

  if (loading && !jersey) {
    return <div className="card mx-auto aspect-[16/9] max-w-5xl animate-pulse" />;
  }
  if (error || !jersey) {
    return (
      <ErrorState
        message={error ?? 'Jersey not found'}
        action={
          <Link to={user ? '/collection' : '/showcase'} className="btn-ghost">
            Back to collection
          </Link>
        }
      />
    );
  }

  const mine = !!user && jersey.userId === user.id;
  const backTo = mine ? '/collection' : '/showcase';
  const photos = jersey.photos;
  const current = photos[Math.min(photoIndex, photos.length - 1)];
  const step = (d: number) => setPhotoIndex((i) => (i + d + photos.length) % photos.length);

  const toggleFavorite = async () => {
    setBusy(true);
    try {
      setJersey(await api.updateJersey(jersey.id, { favorite: !jersey.favorite }));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirm(`Delete ${jersey.club} ${jersey.season} ${jersey.kitType}? This can’t be undone.`))
      return;
    setBusy(true);
    await api.deleteJersey(jersey.id);
    navigate(backTo, { replace: true });
  };

  return (
    <div className="mx-auto max-w-6xl">
      <button
        onClick={() => (history.length > 1 ? navigate(-1) : navigate(backTo))}
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-100"
      >
        <ArrowLeft size={16} /> Back to collection
      </button>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-3">
          <div className="card relative aspect-[4/5] overflow-hidden">
            {current ? (
              <button
                type="button"
                onClick={() => setViewing(true)}
                className="group block h-full w-full cursor-zoom-in"
                aria-label="Open photo full screen"
              >
                <img
                  src={current.url}
                  alt={`${jersey.club} ${jersey.season} ${jersey.kitType}`}
                  className="h-full w-full object-contain bg-ink-950/60"
                />
                <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-ink-950/70 px-3 py-1.5 text-xs font-semibold backdrop-blur transition group-hover:bg-ink-950">
                  <Expand size={14} /> Zoom
                </span>
              </button>
            ) : (
              <JerseyImage jersey={jersey} />
            )}
            {photos.length > 1 && (
              <>
                <button
                  onClick={() => step(-1)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-ink-950/70 p-2 backdrop-blur hover:bg-ink-950"
                  aria-label="Previous photo"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  onClick={() => step(1)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-ink-950/70 p-2 backdrop-blur hover:bg-ink-950"
                  aria-label="Next photo"
                >
                  <ChevronRight size={20} />
                </button>
              </>
            )}
          </div>
          {photos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {photos.map((p, i) => (
                <button
                  key={p.id}
                  onClick={() => setPhotoIndex(i)}
                  className={`h-20 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                    i === photoIndex ? 'border-pitch-400' : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  <img src={p.url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip">{jersey.kitType}</span>
            <span className="chip">{jersey.version}</span>
            {jersey.signed && (
              <span className="chip border-gold-400/30 text-gold-400">
                <PenLine size={11} /> Signed
              </span>
            )}
            {jersey.isSample && <span className="chip">Sample</span>}
          </div>

          <h1 className="display mt-4 text-5xl leading-[0.95]">{jersey.club}</h1>
          <p className="display mt-1 text-2xl text-pitch-400">{jersey.season}</p>
          {(jersey.playerName || jersey.playerNumber) && (
            <p className="mt-3 text-lg text-ink-300">
              {jersey.playerName && (
                <Link
                  to={playerPath(jersey.playerName)}
                  className="underline decoration-fg/20 underline-offset-4 hover:text-pitch-400 hover:decoration-pitch-400"
                  title={`All ${jersey.playerName} shirts`}
                >
                  {jersey.playerName}
                </Link>
              )}
              {jersey.playerNumber && (
                <span className="ml-2 font-display text-2xl font-bold text-ink-100">
                  #{jersey.playerNumber}
                </span>
              )}
            </p>
          )}

          <div className="mt-4 flex items-center gap-2">
            <span
              className="h-6 w-6 rounded-full border border-fg/20"
              style={{ background: jersey.primaryColor }}
              title="Main colour"
            />
            <span
              className="h-6 w-6 rounded-full border border-fg/20"
              style={{ background: jersey.secondaryColor }}
              title="Second colour"
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            {mine && (
              <>
                <Link to={`/jerseys/${jersey.id}/edit`} className="btn-primary">
                  <Pencil size={15} /> Edit
                </Link>
                <button className="btn-ghost" onClick={toggleFavorite} disabled={busy}>
                  <Star size={15} className={jersey.favorite ? 'fill-gold-400 text-gold-400' : ''} />
                  {jersey.favorite ? 'Favourite' : 'Mark favourite'}
                </button>
              </>
            )}
            {!jersey.isSample && <LikeButton key={jersey.id} jersey={jersey} variant="full" />}
            <Link to={`/jerseys/${jersey.id}/print`} className="btn-ghost" target="_blank" rel="noopener">
              <Printer size={15} /> Print card
            </Link>
            {mine && (
              <button className="btn-danger" onClick={remove} disabled={busy}>
                <Trash2 size={15} /> Delete
              </button>
            )}
          </div>

          <dl className="card mt-6 px-5 py-1">
            <Row label="Kit" value={jersey.kitType} />
            <Row label="Condition" value={jersey.condition} />
            <Row label="Version" value={jersey.version} />
            <Row label="Size" value={jersey.size} />
            <Row label="League" value={jersey.league} />
            <Row label="Competition" value={jersey.competition} />
            <Row label="Manufacturer" value={jersey.brand} />
            <Row label="Sponsor" value={jersey.sponsor} />
            <Row label="Acquired" value={formatDate(jersey.acquiredOn)} />
            {mine && <Row label="Price paid" value={formatMoney(jersey.pricePaid)} />}
            {mine && <Row label="Estimated value" value={formatMoney(jersey.estimatedValue)} />}
          </dl>

          {jersey.notes && (
            <div className="card mt-4 p-5">
              <h2 className="label">Story &amp; notes</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-ink-300">
                {jersey.notes}
              </p>
            </div>
          )}

          <MatchdayMemories key={jersey.id} jersey={jersey} mine={mine} />
        </div>
      </div>

      {viewing && current && (
        <PhotoViewer
          photos={photos}
          index={Math.min(photoIndex, photos.length - 1)}
          alt={`${jersey.club} ${jersey.season} ${jersey.kitType}`}
          onIndex={setPhotoIndex}
          onClose={() => setViewing(false)}
        />
      )}
    </div>
  );
}
