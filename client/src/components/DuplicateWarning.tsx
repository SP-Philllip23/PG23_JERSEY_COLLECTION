import { CopyCheck } from 'lucide-react';
import type { ReactNode } from 'react';

/** A gentle, non-blocking heads-up that something similar already exists. */
export function DuplicateWarning({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="flex gap-3 rounded-xl border border-gold-400/30 bg-gold-400/10 p-4 text-sm text-gold-400"
    >
      <CopyCheck size={18} className="mt-0.5 shrink-0" />
      <div className="leading-relaxed">{children}</div>
    </div>
  );
}
