import { today } from '@todo/core';
import { CalendarDays, ListTodo, Plus } from 'lucide-react';
import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { cx } from 'vibe-design';
import { useTodayStats } from '@/application/task/task-queries';
import { useHeaderHeight } from '@/presentation/hooks/use-header-height';
import { useOpenNewTask } from '@/presentation/hooks/use-new-task';

const TABS = [
  { to: '/today', label: 'Aujourd’hui', icon: ListTodo },
  { to: '/upcoming', label: 'Agenda', icon: CalendarDays },
] as const;

/**
 * Cadre du mode intégré (cf. `embed.ts`) : deux onglets collés en haut, le
 * contenu, le bouton d’ajout. Pas de marque, de barre latérale, de barre du
 * bas ni de réglages — l’app hôte fournit déjà tout cela.
 *
 * L’en-tête précède `<main>` : `useHeaderHeight` le retrouve ainsi et les
 * jours de l’agenda se collent juste en dessous.
 */
export function EmbedLayout() {
  const { pathname } = useLocation();
  const openNewTask = useOpenNewTask();
  const { data: stats } = useTodayStats();
  const badge = stats?.badge ?? 0;
  useHeaderHeight();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/90 px-3 py-2 backdrop-blur">
        <nav className="mx-auto flex max-w-3xl gap-1.5" aria-label="Vues">
          {TABS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cx(
                  'flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] transition',
                  isActive
                    ? 'border-hud/60 bg-hud/10 text-hud'
                    : 'border-line text-muted hover:text-text',
                )
              }
            >
              <Icon size={15} strokeWidth={1.8} />
              {label}
              {to === '/today' && badge > 0 && (
                <span className="num rounded-full bg-hud px-1.5 text-[10px] font-semibold leading-4 text-bg">
                  {badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="px-3 pb-24 pt-4 md:px-6">
        <Outlet />
      </main>

      <button
        type="button"
        onClick={() => openNewTask(`?date=${today()}`)}
        aria-label="Ajouter une tâche"
        title="Ajouter une tâche"
        className="fixed bottom-4 right-4 z-40 flex size-12 items-center justify-center rounded-2xl border border-hud/60 bg-hud text-bg shadow-[0_0_24px_-6px_var(--hud)] transition hover:brightness-110 active:scale-95"
      >
        <Plus className="size-6" strokeWidth={2.5} />
      </button>
    </div>
  );
}
