import { CheckCircle2 } from 'lucide-react';
import type { ReactNode } from 'react';

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
}

/** Liste vide : pictogramme cyan estompé, titre, phrase d’explication. */
export function EmptyState({ title, description, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-6 py-14 text-center">
      <div className="mb-1 text-hud/60 [&_svg]:drop-shadow-[0_0_10px_var(--hud)]">
        {icon ?? <CheckCircle2 className="size-10" strokeWidth={1.25} />}
      </div>
      <p className="font-display font-semibold">{title}</p>
      <p className="max-w-xs text-sm text-muted">{description}</p>
    </div>
  );
}
