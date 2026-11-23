import { useNavigate, useSearchParams } from 'react-router-dom';
import { NewTaskForm } from '@/presentation/components/task/new-task-form';

/** Écran d'ajout plein écran (mobile) : voir `NewTaskForm`. */
export function NewTaskPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  return (
    <NewTaskForm
      variant="screen"
      initialDate={searchParams.get('date')}
      initialTag={searchParams.get('tag')}
      onClose={() => navigate(-1)}
    />
  );
}
