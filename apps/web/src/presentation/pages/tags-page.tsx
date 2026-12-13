import type { Task } from '@todo/core';
import { ChevronRight, Hash, Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { useTags } from '@/application/tag/tag-queries';
import { useTasks, useToggleTask } from '@/application/task/task-queries';
import { Page } from '@/presentation/components/layout/page';
import { EmptyState } from '@/presentation/components/task/empty-state';
import { TaskItem } from '@/presentation/components/task/task-item';
import { TaskListSkeleton } from '@/presentation/components/task/task-skeleton';
import { useOpenNewTask } from '@/presentation/hooks/use-new-task';

/** Liste des tags avec leur charge de travail en cours. */
export function TagsPage() {
  const { data: tags, isPending } = useTags();

  return (
    <Page
      kicker="Classement"
      title="Tags"
      subtitle="Chaque tag garde sa couleur ; le nombre à droite compte ses tâches en cours."
    >
      {isPending ? (
        <TaskListSkeleton rows={4} />
      ) : (tags?.length ?? 0) === 0 ? (
        <EmptyState
          icon={<Hash className="size-10" strokeWidth={1.25} />}
          title="Aucun tag"
          description="Les tags se créent à la volée en tapant #nom dans le titre d’une tâche."
        />
      ) : (
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {tags?.map((tag) => (
            <li key={tag.id}>
              <Link
                to={`/tags/${tag.slug}`}
                className="hud-tag flex items-center gap-3 rounded-lg px-3 py-3"
                style={{ ['--c' as string]: tag.color }}
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: tag.color, boxShadow: `0 0 8px ${tag.color}` }}
                />
                <span className="min-w-0 flex-1 truncate">{tag.name}</span>
                <span className="num text-sm text-muted">{tag.openTasks || '—'}</span>
                <ChevronRight className="size-4 text-faint" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

/**
 * Tâches d’un tag. C’est la vue miroir de `GET /api/tasks?tags=<slug>` :
 * ce qu’AyLabs lit par l’API se retrouve tel quel ici.
 */
export function TagTasksPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const toggle = useToggleTask();
  const openNewTask = useOpenNewTask();
  const { data: tags } = useTags();
  const { data: tasks, isPending } = useTasks(
    { status: 'open', tags: slug ? [slug] : [] },
    Boolean(slug),
  );

  const tag = tags?.find((item) => item.slug === slug);

  const handleToggle = (task: Task) =>
    toggle.mutate({ id: task.id, completed: task.completedAt === null });

  return (
    <Page
      kicker={
        <Link to="/tags" className="hover:text-hud">
          ← Tags
        </Link>
      }
      title={
        <h1 className="flex min-w-0 items-center gap-2.5 truncate text-2xl font-semibold md:text-3xl">
          <span
            className="size-3 shrink-0 rounded-full"
            style={{
              backgroundColor: tag?.color ?? 'var(--hud)',
              boxShadow: `0 0 10px ${tag?.color ?? 'var(--hud)'}`,
            }}
          />
          <span className="truncate">{tag?.name ?? slug ?? 'Tag'}</span>
        </h1>
      }
      subtitle={
        tasks ? (
          <span className="num">
            {tasks.length} tâche{tasks.length > 1 ? 's' : ''} en cours
          </span>
        ) : undefined
      }
      actions={
        <button
          type="button"
          onClick={() => openNewTask(`?tag=${slug}`)}
          className="btn btn-primary"
        >
          <Plus className="size-4" />
          Ajouter
        </button>
      }
    >
      {isPending ? (
        <TaskListSkeleton rows={3} />
      ) : (tasks?.length ?? 0) === 0 ? (
        <EmptyState title="Rien ici" description="Aucune tâche en cours pour ce tag." />
      ) : (
        <div className="space-y-1.5">
          {tasks?.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              showDate
              onToggle={handleToggle}
              onOpen={(item) => navigate(`/task/${item.id}`)}
            />
          ))}
        </div>
      )}
    </Page>
  );
}
