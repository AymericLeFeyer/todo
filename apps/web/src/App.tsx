import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Navigate, Route, BrowserRouter as Router, Routes } from 'react-router';
import { VibeToaster } from 'vibe-design';
import { BadgeSync } from '@/application/push/use-badge-sync';
import { AuthGate } from '@/presentation/components/layout/auth-gate';
import { Layout } from '@/presentation/components/layout/layout';
import { NewTaskDialog } from '@/presentation/components/task/new-task-dialog';
import { ControlPage } from '@/presentation/pages/control-page';
import { InboxPage } from '@/presentation/pages/inbox-page';
import { NewTaskPage } from '@/presentation/pages/new-task-page';
import { SettingsPage } from '@/presentation/pages/settings-page';
import { TagTasksPage, TagsPage } from '@/presentation/pages/tags-page';
import { TaskDetailPage } from '@/presentation/pages/task-detail-page';
import { TodayPage } from '@/presentation/pages/today-page';
import { UpcomingPage } from '@/presentation/pages/upcoming-page';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Les données viennent d’un serveur local : un rafraîchissement au
      // retour sur l’app suffit, inutile de marteler le réseau.
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: true,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <AuthGate>
          <BadgeSync />
          <NewTaskDialog />
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<ControlPage />} />
              <Route path="/today" element={<TodayPage />} />
              <Route path="/upcoming" element={<UpcomingPage />} />
              <Route path="/inbox" element={<InboxPage />} />
              <Route path="/tags" element={<TagsPage />} />
              <Route path="/tags/:slug" element={<TagTasksPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
            {/* Plein écran, hors du cadre : saisie au clavier et fiche d’une tâche. */}
            <Route path="/new" element={<NewTaskPage />} />
            <Route path="/task/:id" element={<TaskDetailPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthGate>
      </Router>
      {/* Aux couleurs du thème, au-dessus de la barre du bas sur téléphone. */}
      <VibeToaster />
    </QueryClientProvider>
  );
}
