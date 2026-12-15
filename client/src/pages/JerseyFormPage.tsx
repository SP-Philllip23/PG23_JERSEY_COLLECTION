import { ArrowLeft, ImagePlus, LoaderCircle, Pipette, Star, Trash2, Undo2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { ColorField } from '../components/ColorField';
import { Combobox, type ComboOption } from '../components/Combobox';
import { DuplicateWarning } from '../components/DuplicateWarning';
import { JerseyArt } from '../components/JerseyArt';
import { ErrorState } from '../components/States';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { findSameShirt } from '../lib/format';
import { colorsFromPhoto, IMAGE_ACCEPT, toUsableImage } from '../lib/image';
import { FAMOUS_SPONSORS, KIT_MAKERS, TOP_LEAGUES } from '../lib/kitColors';
import { groupPlayers, usualNumber } from '../lib/players';
import { useJerseys } from '../lib/useJerseys';
import {
  CONDITIONS,
  KIT_TYPES,
  SIZES,
  VERSIONS,
  type Jersey,
  type JerseyInput,
  type Wish,
} from '../lib/types';

const EMPTY: JerseyInput = {
  club: '',
  season: '',
  kitType: 'Home',
  playerName: '',
  playerNumber: '',
  league: '',
  competition: '',
  brand: '',
  sponsor: '',
  size: '',
  condition: 'Excellent',
  version: 'Replica',
  signed: false,
  favorite: false,
  primaryColor: '#1f3b73',
  secondaryColor: '#ffffff',
  acquiredOn: '',
  pricePaid: null,
  estimatedValue: null,
  notes: '',
};

function fromJersey(j: Jersey): JerseyInput {
  const out = { ...EMPTY };
  for (const key of Object.keys(EMPTY) as (keyof JerseyInput)[]) {
    (out as Record<string, unknown>)[key] = j[key] ?? (typeof EMPTY[key] === 'string' ? '' : null);
  }
  return out;
}

function Field({
  label,
  children,
  hint,
  group,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  /** For controls that hold their own buttons and inputs (a <label> can't wrap those). */
  group?: boolean;
}) {
  const Tag = group ? 'div' : 'label';
  return (
    <Tag className="block" {...(group ? { role: 'group', 'aria-label': label } : {})}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-400">{hint}</span>}
    </Tag>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="card relative p-5 has-[[aria-expanded=true]]:z-20 sm:p-6">
      <legend className="display float-left mb-4 w-full text-xl">{title}</legend>
      <div className="clear-both grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

/** A fixed list of suggestions, followed by the collection's own values that aren't in it. */
function withYourOwn(list: string[], listName: string, own: string[], ownName: string) {
  const known = new Set(list.map((v) => v.toLowerCase()));
  return [
    ...list.map((value) => ({ value, group: listName })),
    ...own
      .filter((v) => !known.has(v.toLowerCase()))
      .sort((a, b) => a.localeCompare(b))
      .map((value) => ({ value, group: ownName })),
  ] satisfies ComboOption[];
}

export function JerseyFormPage() {
  const params = useParams();
  const editingId = params.id ? Number(params.id) : null;
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  const { jerseys } = useJerseys('mine');
  // "Got it!" on the wishlist opens this form with ?wish=ID: start from that wish.
  const [search] = useSearchParams();
  const wishId = !editingId && search.get('wish') ? Number(search.get('wish')) : null;
  const [fromWish, setFromWish] = useState<Wish | null>(null);

  const [form, setForm] = useState<JerseyInput>(EMPTY);
  const [existing, setExisting] = useState<Jersey | null>(null);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** iPhone photos still being converted to JPEG. */
  const [converting, setConverting] = useState(0);
  /** Set once the colours are chosen by hand, so a new photo doesn't overwrite them. */
  const [colorsTouched, setColorsTouched] = useState(false);
  /** The colours from before they were read from a photo, for Undo. */
  const [beforePhotoColors, setBeforePhotoColors] = useState<[string, string] | null>(null);
  const [readingColors, setReadingColors] = useState(false);
  /** Set while the number was filled in from the player's other shirts (not typed). */
  const [autoNumber, setAutoNumber] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editingId) return;
    api
      .getJersey(editingId)
      .then((j) => {
        setExisting(j);
        setForm(fromJersey(j));
      })
      .catch((e: Error) => setLoadError(e.message));
  }, [editingId]);

  useEffect(() => {
    if (!wishId) return;
    api
      .getWish(wishId)
      .then((w) => {
        setFromWish(w);
        setForm({
          ...EMPTY,
          club: w.club,
          season: w.season ?? '',
          kitType: w.kitType,
          playerName: w.playerName ?? '',
          playerNumber: w.playerNumber ?? '',
          version: w.version,
          size: w.size ?? '',
          primaryColor: w.primaryColor,
          secondaryColor: w.secondaryColor,
          notes: w.notes ?? '',
          acquiredOn: new Date().toLocaleDateString('en-CA'),
        });
      })
      .catch(() => undefined);
  }, [wishId]);

  const previews = useMemo(() => newFiles.map((f) => URL.createObjectURL(f)), [newFiles]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const suggestions = useMemo(() => {
    const pick = (fn: (j: Jersey) => string | null) =>
      [...new Set(jerseys.map(fn).filter(Boolean))] as string[];
    return {
      clubs: pick((j) => j.club),
      leagues: pick((j) => j.league),
      sponsors: pick((j) => j.sponsor),
      brands: pick((j) => j.brand),
      competitions: pick((j) => j.competition),
    };
  }, [jerseys]);

  // The top leagues first, then any other league already used in this collection.
  const leagueOptions = useMemo<ComboOption[]>(() => {
    const top = new Set(TOP_LEAGUES.map((l) => l.name.toLowerCase()));
    return [
      ...TOP_LEAGUES.map((l) => ({ value: l.name, detail: l.country, group: 'Top leagues' })),
      ...suggestions.leagues
        .filter((l) => !top.has(l.toLowerCase()))
        .sort((a, b) => a.localeCompare(b))
        .map((l) => ({ value: l, group: 'Your other leagues' })),
    ];
  }, [suggestions.leagues]);

  // Well-known sponsors and makers first, then any others already used in this collection.
  const sponsorOptions = useMemo(
    () => withYourOwn(FAMOUS_SPONSORS, 'Famous sponsors', suggestions.sponsors, 'Your other sponsors'),
    [suggestions.sponsors],
  );
  const playerOptions = useMemo<ComboOption[]>(
    () =>
      groupPlayers(jerseys)
        .filter((p) => !editingId || p.jerseys.some((j) => j.id !== editingId))
        .map((p) => ({
          value: p.name,
          detail: [p.numbers.length ? p.numbers.map((n) => `#${n}`).join(' ') : null,
            `${p.jerseys.length} shirt${p.jerseys.length === 1 ? '' : 's'}`]
            .filter(Boolean)
            .join(' · '),
        }))
        .sort((a, b) => a.value.localeCompare(b.value)),
    [jerseys, editingId],
  );
  const makerOptions = useMemo(
    () => withYourOwn(KIT_MAKERS, 'Kit makers', suggestions.brands, 'Your other makers'),
    [suggestions.brands],
  );

  if (ready && !user) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  }
  if (loadError) return <ErrorState message={loadError} />;
  if (editingId && !existing) return <div className="card mx-auto h-96 max-w-4xl animate-pulse" />;
  if (existing && user && existing.userId !== user.id) {
    return <ErrorState message="You can only edit jerseys in your own collection." />;
  }

  const duplicates = findSameShirt(form, jerseys, editingId);

  const set = <K extends keyof JerseyInput>(key: K, value: JerseyInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const text = (key: keyof JerseyInput) => ({
    value: (form[key] as string | null) ?? '',
    onChange: (e: { target: { value: string } }) => set(key, e.target.value as never),
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const saved = editingId
        ? await api.updateJersey(editingId, form)
        : await api.createJersey(form);
      if (newFiles.length) await api.uploadPhotos(saved.id, newFiles);
      // It's in the collection now, so it comes off the wishlist.
      if (fromWish) await api.deleteWish(fromWish.id).catch(() => undefined);
      navigate(`/jerseys/${saved.id}`, { replace: true });
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  /**
   * Fills in the player's usual number when it's empty, or when it was filled in this way
   * before (so changing the player or club updates it). A typed number is never replaced.
   */
  const fillNumber = (playerName: string, club: string) => {
    const others = jerseys.filter((j) => j.id !== editingId);
    const found = usualNumber(others, playerName, club);
    setForm((f) => {
      const ours = f.playerNumber === '' || (autoNumber !== null && f.playerNumber === autoNumber);
      if (!ours) return f;
      const number = found?.number ?? '';
      setAutoNumber(found ? number : null);
      return { ...f, playerNumber: number };
    });
  };
  const known = form.playerName ? usualNumber(jerseys.filter((j) => j.id !== editingId), form.playerName, form.club) : null;

  const setColor = (key: 'primaryColor' | 'secondaryColor', hex: string) => {
    set(key, hex);
    setColorsTouched(true);
    setBeforePhotoColors(null);
  };

  /** Sets the main and second colour from a photo (a new file or a saved photo's URL). */
  const colorsFrom = async (photo: File | string, quiet: boolean) => {
    setReadingColors(true);
    const found = await colorsFromPhoto(photo);
    setReadingColors(false);
    if (!found) {
      if (!quiet) setError('Couldn’t read the colours from that photo. Pick them below instead.');
      return;
    }
    setForm((f) => {
      setBeforePhotoColors([f.primaryColor, f.secondaryColor]);
      return { ...f, primaryColor: found.primary, secondaryColor: found.secondary };
    });
  };
  const coverPhoto: File | string | undefined = existing?.photos[0]?.url ?? newFiles[0];

  const photoAction = async (action: () => Promise<Jersey>) => {
    try {
      setExisting(await action());
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto max-w-4xl space-y-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-100"
      >
        <ArrowLeft size={16} /> Back
      </button>
      <div className="flex items-center gap-4">
        <div className="h-20 w-20 shrink-0 rounded-2xl bg-ink-850 p-2">
          <JerseyArt
            primary={form.primaryColor}
            secondary={form.secondaryColor}
            number={form.playerNumber}
            className="h-full w-full"
          />
        </div>
        <div>
          <h1 className="display text-4xl">{editingId ? 'Edit jersey' : 'Add a jersey'}</h1>
          <p className="text-sm text-ink-400">
            {fromWish
              ? 'Filled in from your wishlist. Add photos and details, and it comes off your wishlist when you save.'
              : 'Only club and season are required.'}
          </p>
        </div>
      </div>

      {duplicates.length > 0 && (
        <DuplicateWarning>
          You already have{' '}
          {duplicates.map((d, i) => (
            <span key={d.id}>
              {i > 0 && ', '}
              <Link to={`/jerseys/${d.id}`} target="_blank" className="font-semibold underline">
                {d.club} {d.season} {d.kitType}
                {d.playerName ? ` (${d.playerName})` : ''}
              </Link>
            </span>
          ))}{' '}
          in your collection. You can still save this one if it’s a second copy or a different
          version.
        </DuplicateWarning>
      )}

      <Section title="The shirt">
        <Field label="Club or team *">
          <input
            className="field"
            list="clubs"
            required
            maxLength={80}
            value={form.club}
            onChange={(e) => {
              set('club', e.target.value);
              if (form.playerName) fillNumber(form.playerName, e.target.value);
            }}
          />
        </Field>
        <Field label="Season *" hint="For example 2024/25, or 2022 for a tournament shirt">
          <input
            className="field"
            required
            maxLength={20}
            placeholder="2024/25"
            {...text('season')}
          />
        </Field>
        <Field label="Kit type">
          <select className="field" {...text('kitType')}>
            {KIT_TYPES.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </Field>
        <Field label="League">
          <Combobox
            value={form.league ?? ''}
            onChange={(v) => set('league', v)}
            options={leagueOptions}
            maxLength={80}
            placeholder="Pick or type a league"
            footer="Not in the list? Just type it."
          />
        </Field>
        <Field label="Competition" hint="If it’s a cup or tournament shirt">
          <input className="field" list="competitions" maxLength={80} {...text('competition')} />
        </Field>
        <Field label="Manufacturer">
          <Combobox
            value={form.brand ?? ''}
            onChange={(v) => set('brand', v)}
            options={makerOptions}
            maxLength={40}
            placeholder="Pick or type a maker"
            footer="Not in the list? Just type it."
          />
        </Field>
        <Field label="Sponsor">
          <Combobox
            value={form.sponsor ?? ''}
            onChange={(v) => set('sponsor', v)}
            options={sponsorOptions}
            maxLength={60}
            placeholder="Pick or type a sponsor"
            footer="Not in the list? Just type it."
          />
        </Field>
        <div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Main colour" group>
              <ColorField value={form.primaryColor} onChange={(v) => setColor('primaryColor', v)} />
            </Field>
            <Field label="Second colour" group>
              <ColorField
                value={form.secondaryColor}
                onChange={(v) => setColor('secondaryColor', v)}
                align="right"
              />
            </Field>
          </div>
          <div className="mt-1.5 flex min-h-5 items-center gap-1.5 text-xs text-ink-400" aria-live="polite">
            {readingColors ? (
              <>
                <LoaderCircle size={13} className="animate-spin" /> Reading colours from your photo…
              </>
            ) : beforePhotoColors ? (
              <>
                <Pipette size={13} /> Picked from your photo.
                <button
                  type="button"
                  className="inline-flex items-center gap-1 font-semibold text-pitch-400 hover:underline"
                  onClick={() => {
                    setForm((f) => ({
                      ...f,
                      primaryColor: beforePhotoColors[0],
                      secondaryColor: beforePhotoColors[1],
                    }));
                    setBeforePhotoColors(null);
                    setColorsTouched(true);
                  }}
                >
                  <Undo2 size={12} /> Undo
                </button>
              </>
            ) : coverPhoto ? (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 font-semibold text-pitch-400 hover:underline"
                onClick={() => colorsFrom(coverPhoto, false)}
              >
                <Pipette size={13} /> Pick colours from the cover photo
              </button>
            ) : (
              'Add a photo and the colours are picked for you.'
            )}
          </div>
        </div>
      </Section>

      <Section title="Player">
        <Field label="Player name" hint="Pick a player you have, so their shirts stay together">
          <Combobox
            value={form.playerName ?? ''}
            onChange={(v) => {
              set('playerName', v);
              fillNumber(v, form.club);
            }}
            options={playerOptions}
            maxLength={80}
            placeholder={playerOptions.length ? 'Pick or type a player' : undefined}
            footer={playerOptions.length ? 'New player? Just type the name.' : undefined}
          />
        </Field>
        <Field
          label="Number"
          hint={
            autoNumber !== null && form.playerNumber === autoNumber && known
              ? known.atClub && form.club.trim()
                ? `Their usual number at ${form.club.trim()}`
                : `Their usual number in your collection`
              : undefined
          }
        >
          <input
            className="field"
            maxLength={4}
            inputMode="numeric"
            value={form.playerNumber ?? ''}
            onChange={(e) => {
              set('playerNumber', e.target.value);
              setAutoNumber(null); // typed by hand: leave it alone from now on
            }}
          />
        </Field>
      </Section>

      <Section title="Condition & details">
        <Field label="Condition">
          <select className="field" {...text('condition')}>
            {CONDITIONS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Version">
          <select className="field" {...text('version')}>
            {VERSIONS.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </Field>
        <Field label="Size">
          <select className="field" {...text('size')}>
            <option value="">—</option>
            {SIZES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Date acquired">
          <input type="date" className="field" {...text('acquiredOn')} />
        </Field>
        <Field label="Price paid" hint="Only you can see this">
          <input
            type="number"
            min={0}
            step="0.01"
            className="field"
            value={form.pricePaid ?? ''}
            onChange={(e) =>
              set('pricePaid', e.target.value === '' ? null : Number(e.target.value))
            }
          />
        </Field>
        <Field label="Estimated value" hint="What it’s worth today. Only you can see this">
          <input
            type="number"
            min={0}
            step="0.01"
            className="field"
            value={form.estimatedValue ?? ''}
            onChange={(e) =>
              set('estimatedValue', e.target.value === '' ? null : Number(e.target.value))
            }
          />
        </Field>
        <div className="flex items-end gap-6 pb-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 accent-pitch-500"
              checked={form.signed}
              onChange={(e) => set('signed', e.target.checked)}
            />
            Signed
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 accent-pitch-500"
              checked={form.favorite}
              onChange={(e) => set('favorite', e.target.checked)}
            />
            Favourite
          </label>
        </div>
        <div className="sm:col-span-2">
          <Field label="Story & notes" hint="Where you got it, who signed it, memories…">
            <textarea className="field min-h-28" maxLength={4000} {...text('notes')} />
          </Field>
        </div>
      </Section>

      <fieldset className="card p-5 sm:p-6">
        <legend className="display float-left mb-1 w-full text-xl">Photos</legend>
        <p className="clear-both mb-4 text-sm text-ink-400">
          The first photo is the cover. JPG, PNG, WebP or AVIF, up to 15 MB each.
        </p>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {existing?.photos.map((p, i) => (
            <div key={p.id} className="group relative aspect-[4/5] overflow-hidden rounded-xl">
              <img src={p.url} alt="" className="h-full w-full object-cover" />
              {i === 0 && <span className="chip absolute left-2 top-2 bg-ink-950/80">Cover</span>}
              <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/80 p-2 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                {i > 0 && (
                  <button
                    type="button"
                    title="Make cover"
                    className="rounded-lg bg-fg/10 p-1.5 hover:bg-fg/20"
                    onClick={() => photoAction(() => api.makeCover(existing.id, p.id))}
                  >
                    <Star size={14} />
                  </button>
                )}
                <button
                  type="button"
                  title="Delete photo"
                  className="rounded-lg bg-red-500/20 p-1.5 text-red-200 hover:bg-red-500/40"
                  onClick={() =>
                    confirm('Delete this photo?') &&
                    photoAction(() => api.deletePhoto(existing.id, p.id))
                  }
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
          {Array.from({ length: converting }, (_, i) => (
            <div
              key={`converting-${i}`}
              className="flex aspect-[4/5] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-pitch-500/40 text-center text-xs text-ink-400"
              role="status"
            >
              <LoaderCircle size={20} className="animate-spin text-pitch-400" />
              Converting iPhone photo…
            </div>
          ))}
          {previews.map((url, i) => (
            <div
              key={url}
              className="relative aspect-[4/5] overflow-hidden rounded-xl ring-2 ring-pitch-500/50"
            >
              <img src={url} alt="" className="h-full w-full object-cover" />
              <span className="chip absolute left-2 top-2 bg-ink-950/80">New</span>
              <button
                type="button"
                title="Remove"
                className="absolute right-2 top-2 rounded-lg bg-ink-950/80 p-1"
                onClick={() => setNewFiles((files) => files.filter((_, j) => j !== i))}
              >
                <X size={14} />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="flex aspect-[4/5] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-fg/10 text-ink-400 transition hover:border-pitch-500/50 hover:text-pitch-300"
          >
            <ImagePlus size={22} />
            <span className="text-xs font-medium">Add photos</span>
          </button>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept={IMAGE_ACCEPT}
          multiple
          hidden
          onChange={async (e) => {
            const picked = Array.from(e.target.files ?? []);
            e.target.value = '';
            // The first photo of a shirt becomes its cover: read the colours from it, unless
            // they were already chosen by hand.
            let readColors = !colorsTouched && !existing?.photos.length && newFiles.length === 0;
            // iPhone (HEIC) photos become JPEGs first, so they can be previewed and uploaded.
            setConverting((n) => n + picked.length);
            for (const file of picked) {
              try {
                const usable = await toUsableImage(file);
                setNewFiles((files) => [...files, usable].slice(0, 12));
                if (readColors) {
                  readColors = false;
                  void colorsFrom(usable, true);
                }
              } catch (err) {
                setError((err as Error).message);
              } finally {
                setConverting((n) => n - 1);
              }
            }
          }}
        />
      </fieldset>

      <datalist id="clubs">
        {suggestions.clubs.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
      <datalist id="competitions">
        {suggestions.competitions.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>

      {error && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

      <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-fg/[0.06] bg-ink-900/90 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
        <button type="button" className="btn-ghost" onClick={() => navigate(-1)}>
          Cancel
        </button>
        <button className="btn-primary" disabled={saving || converting > 0}>
          {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add to collection'}
        </button>
      </div>
    </form>
  );
}
