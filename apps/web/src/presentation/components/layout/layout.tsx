import { useQuery, useQueryClient } from '@tanstack/react-query';
import { today } from '@todo/core';
import {
  CalendarDays,
  Gauge,
  Hash,
  Inbox,
  ListTodo,
  LogOut,
  Plus,
  Settings,
  type LucideProps,
} from 'lucide-react';
import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';
import { AppShell, SidebarSection, SourceRow, StatusRow, type NavItem } from 'vibe-design';
import { useTodayStats } from '@/application/task/task-queries';
import { getSubscription, isPushSupported } from '@/infrastructure/pwa/push';
import { systemApi } from '@/infrastructure/system/system-api';
import { authKeys } from '@/presentation/components/layout/auth-gate';
import { useHeaderHeight } from '@/presentation/hooks/use-header-height';
import { useOpenNewTask } from '@/presentation/hooks/use-new-task';

/** Icône d'« Aujourd’hui » avec la pastille du nombre de tâches du jour (retards compris). */
function TodayIcon({ size = 16, strokeWidth }: Pick<LucideProps, 'size' | 'strokeWidth'>) {
  const { data: stats } = useTodayStats();
  const badge = stats?.badge ?? 0;
  return (
    <span className="relative inline-flex">
      <ListTodo size={size} strokeWidth={strokeWidth} />
      {badge > 0 && (
        <span
          className="num absolute -left-2.5 -top-2 min-w-4 rounded-full bg-hud px-1 text-center text-[9.5px] font-semibold leading-4 text-bg"
          aria-label={`${badge} tâche${badge > 1 ? 's' : ''} aujourd’hui`}
        >
          {badge}
        </span>
      )}
    </span>
  );
}

const NAV: NavItem[] = [
  { to: '/', label: 'Contrôle', icon: Gauge, end: true },
  { to: '/today', label: 'Aujourd’hui', icon: TodayIcon },
  { to: '/upcoming', label: 'Agenda', icon: CalendarDays },
  { to: '/inbox', label: 'Inbox', icon: Inbox },
  { to: '/tags', label: 'Tags', icon: Hash },
  { to: '/settings', label: 'Réglages', icon: Settings, mobile: 'header', bottom: true },
];

/**
 * Contexte transmis à l’ajout selon la page : une tâche ajoutée depuis
 * « Aujourd’hui » doit atterrir aujourd’hui (sinon elle part dans l’Inbox et
 * semble ne pas avoir été créée), une tâche ajoutée depuis un tag le porte.
 */
function newTaskQueryFor(pathname: string): string {
  if (pathname === '/today' || pathname === '/upcoming') return `?date=${today()}`;
  const tag = /^\/tags\/([^/]+)$/.exec(pathname)?.[1];
  return tag ? `?tag=${tag}` : '';
}

/**
 * Cadre de l’app : celui de Vibe Design (barre latérale sur ordinateur, en-tête
 * et barre du bas sur téléphone), plus le bouton d’ajout, toujours à portée de
 * pouce — c’est l’action principale de l’app.
 */
export function Layout() {
  const { pathname } = useLocation();
  const openNewTask = useOpenNewTask();
  const query = newTaskQueryFor(pathname);
  useHeaderHeight();

  // « n » ouvre l’ajout depuis n’importe quelle page (hors champ de saisie).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.key !== 'n' || event.metaKey || event.ctrlKey || event.altKey) return;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      event.preventDefault();
      openNewTask(query);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openNewTask, query]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <AppShell
      brand={{ name: 'Todo', tagline: 'tâches du quotidien', icon: '/logo.svg' }}
      nav={NAV}
      sidebar={<SidebarState />}
    >
      {/* `black-translucent` fixe les icônes de la barre de statut iOS en
          blanc quel que soit le thème : sans ce bandeau sombre, elles
          deviennent illisibles en thème clair. Invisible sans encoche. */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-40 bg-black/40 md:hidden"
        style={{ height: 'env(safe-area-inset-top)' }}
      />
      {/* La marge basse dégage le bouton d’ajout au-dessus de la barre du bas. */}
      <div className="pb-16 md:pb-14">
        <Outlet />
      </div>
      <button
        type="button"
        // Le clavier se lève dans le geste même du tap (cf. use-new-task).
        onClick={() => openNewTask(query)}
        aria-label="Ajouter une tâche"
        title="Ajouter une tâche (n)"
        className="fixed right-4 z-40 flex size-14 items-center justify-center rounded-2xl border border-hud/60 bg-hud text-bg shadow-[0_0_28px_-6px_var(--hud)] transition active:scale-95 bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] md:bottom-8 md:right-8 hover:brightness-110"
      >
        <Plus className="size-7" strokeWidth={2.5} />
      </button>
    </AppShell>
  );
}

/** Bas de la barre latérale : état du serveur et des notifications, déconnexion. */
function SidebarState() {
  const client = useQueryClient();
  const stats = useTodayStats();
  const { data: auth } = useQuery({
    queryKey: authKeys.status,
    queryFn: () => systemApi.authStatus(),
    staleTime: Infinity,
  });
  const { data: subscription } = useQuery({
    queryKey: ['push', 'subscription'],
    queryFn: () => getSubscription(),
  });

  const logout = async () => {
    await systemApi.logout();
    client.clear();
    await client.invalidateQueries({ queryKey: authKeys.status });
  };

  return (
    <>
      <SidebarSection title="État">
        {/* La pastille se rafraîchit toutes les 5 min : au-delà de 15, le serveur ne répond plus. */}
        <SourceRow
          label="Serveur"
          at={stats.dataUpdatedAt || null}
          error={stats.error ? stats.error.message : null}
          stale={15 * 60_000}
        />
        <StatusRow
          label="Notifications"
          tone={!isPushSupported() ? 'off' : subscription ? 'good' : 'off'}
          value={!isPushSupported() ? 'non gérées' : subscription ? 'actives' : 'coupées'}
        />
      </SidebarSection>
      {auth?.authRequired && (
        <button
          type="button"
          onClick={() => void logout()}
          className="flex items-center gap-2 pt-1 text-[12px] text-muted transition hover:text-text"
        >
          <LogOut size={14} />
          Se déconnecter
        </button>
      )}
    </>
  );
}
