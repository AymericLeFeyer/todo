import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Navigate, Route, BrowserRouter as Router, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { BadgeSync } from '@/application/push/use-badge-sync';
import { AuthGate } from '@/presentation/components/layout/auth-gate';
import { NewTaskDialog } from '@/presentation/components/task/new-task-dialog';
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
      // Les données viennent d'un serveur local : un rafraîchissement au
      // retour sur l'app suffit, inutile de marteler le réseau.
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
            <Route path="/" element={<Navigate to="/today" replace />} />
            <Route path="/today" element={<TodayPage />} />
            <Route path="/upcoming" element={<UpcomingPage />} />
            <Route path="/inbox" element={<InboxPage />} />
            <Route path="/tags" element={<TagsPage />} />
            <Route path="/tags/:slug" element={<TagTasksPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/new" element={<NewTaskPage />} />
            <Route path="/task/:id" element={<TaskDetailPage />} />
            <Route path="*" element={<Navigate to="/today" replace />} />
          </Routes>
        </AuthGate>
      </Router>
      {/* Sans décalage de zone sûre, les messages passent sous l'heure et
          l'encoche de l'iPhone. `mobileOffset` s'applique sous 600 px de large. */}
      <Toaster
        position="top-center"
        theme="dark"
        richColors
        closeButton
        offset={{ top: 'calc(env(safe-area-inset-top) + 1rem)' }}
        mobileOffset={{
          top: 'calc(env(safe-area-inset-top) + 0.75rem)',
          left: '0.75rem',
          right: '0.75rem',
        }}
      />
    </QueryClientProvider>
  );
}
