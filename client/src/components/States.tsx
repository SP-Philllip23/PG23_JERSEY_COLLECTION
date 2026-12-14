import { AlertTriangle, Shirt } from 'lucide-react';
import type { ReactNode } from 'react';

export function LoadingGrid() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="card overflow-hidden">
          <div className="aspect-[4/5] animate-pulse bg-white/[0.04]" />
          <div className="space-y-2 p-4">
            <div className="h-4 w-2/3 animate-pulse rounded bg-white/[0.06]" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-white/[0.04]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="card mx-auto max-w-md p-8 text-center">
      <AlertTriangle className="mx-auto mb-3 text-gold-400" />
      <p className="text-ink-300">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="card mx-auto max-w-md p-10 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-pitch-500/10 text-pitch-400">
        <Shirt />
      </div>
      <h3 className="display text-2xl">{title}</h3>
      <p className="mt-1 text-sm text-ink-400">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
