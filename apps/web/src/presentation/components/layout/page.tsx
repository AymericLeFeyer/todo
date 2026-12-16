import type { ReactNode } from 'react';
import { PageHeader, cx } from 'vibe-design';
import { isEmbedded } from '@/presentation/embed';

/**
 * Une page dans le cadre : l’en-tête commun de Vibe Design (nom de la page en
 * petit, titre, actions à droite), une ligne d’explication, puis le contenu.
 */
export function Page({
  kicker,
  title,
  subtitle,
  actions,
  children,
}: {
  kicker?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  // Intégré, les onglets du cadre nomment déjà la page : seul le résumé reste.
  if (isEmbedded) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        {(subtitle || actions) && (
          <div className="flex items-center gap-3 px-1 text-sm text-muted">
            {subtitle}
            {actions && <div className="ml-auto">{actions}</div>}
          </div>
        )}
        {children}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <PageHeader kicker={kicker} title={title} right={actions} />
        {subtitle && <div className="mt-1 text-sm text-muted">{subtitle}</div>}
      </div>
      {children}
    </div>
  );
}

/** Titre d’un groupe de tâches (« En retard · 3 ») : petites capitales, rouge pour le retard. */
export function GroupTitle({ children, tone }: { children: ReactNode; tone?: 'late' | 'hud' }) {
  return (
    <h2
      className={cx(
        'label flex items-center gap-2 px-1 pb-2 !text-[10px]',
        tone === 'late' && '!text-bad',
        tone === 'hud' && '!text-hud/80',
      )}
    >
      {tone === 'late' && <span className="pulse size-1.5 rounded-full bg-bad" aria-hidden />}
      {children}
    </h2>
  );
}
