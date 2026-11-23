import { SortableContext } from '@dnd-kit/sortable';
import { buildAgenda, type Task } from '@todo/core';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useReorderTasks, useTasks, useToggleTask } from '@/application/task/task-queries';
import { AppShell } from '@/presentation/components/layout/app-shell';
import { DaySection } from '@/presentation/components/task/day-section';
import { SortableTaskItem } from '@/presentation/components/task/sortable-task-item';
import {
  OVERDUE_CONTAINER_ID,
  TaskDndBoard,
  dayContainerId,
  type BoardContainer,
} from '@/presentation/components/task/task-dnd-board';
import { TaskListSkeleton } from '@/presentation/components/task/task-skeleton';
import { useInfiniteDays } from '@/presentation/hooks/use-infinite-days';

/**
 * Agenda vertical continu : une section par jour, du jour même jusqu'au bout
 * du défilement, précédée du retard. Les tâches se déplacent d'un jour à
 * l'autre au glisser-déposer.
 */
export function UpcomingPage() {
  const navigate = useNavigate();
  const { from, to, sentinelRef } = useInfiniteDays();
  const toggle = useToggleTask();
  const reorder = useReorderTasks();

  // `to` sans `from` ramène aussi le retard : il se range en tête de l'agenda.
  const { data: tasks, isPending } = useTasks({ status: 'open', to });
  const agenda = useMemo(() => buildAgenda(tasks ?? [], from, to), [tasks, from, to]);

  const containers = useMemo<BoardContainer[]>(
    () => [
      { id: OVERDUE_CONTAINER_ID, date: null, tasks: agenda.overdue },
      ...agenda.days.map((day) => ({
        id: dayContainerId(day.date),
        date: day.date,
        tasks: day.tasks,
      })),
    ],
    [agenda],
  );

  const handleToggle = (task: Task) =>
    toggle.mutate({ id: task.id, completed: task.completedAt === null });

  return (
    <AppShell
      title="Agenda"
      subtitle="Glisse une tâche pour la déplacer d'un jour à l'autre"
      newTaskQuery={`?date=${from}`}
    >
      {isPending ? (
        <TaskListSkeleton rows={6} />
      ) : (
        <TaskDndBoard
          containers={containers}
          onMove={(move) =>
            reorder.mutate(
              { moves: [move] },
              { onError: () => toast.error('Déplacement non enregistré') },
            )
          }
        >
          {(lists) => {
            const overdue = lists[OVERDUE_CONTAINER_ID] ?? [];
            return (
              <>
                <div className="space-y-5">
                  {overdue.length > 0 && (
                    <section>
                      <h2 className="px-1 pb-1.5 text-sm font-semibold text-destructive">
                        En retard · {overdue.length}
                      </h2>
                      {/* Déplaçables vers un jour, pas réordonnables : repousser
                          un retard à aujourd'hui est le geste le plus fréquent. */}
                      <SortableContext
                        id={OVERDUE_CONTAINER_ID}
                        items={overdue.map((task) => task.id)}
                        strategy={() => null}
                      >
                        <div className="space-y-1">
                          {overdue.map((task) => (
                            <SortableTaskItem
                              key={task.id}
                              task={task}
                              showDate
                              onToggle={handleToggle}
                              onOpen={(t) => navigate(`/task/${t.id}`)}
                            />
                          ))}
                        </div>
                      </SortableContext>
                    </section>
                  )}

                  {agenda.days.map((day) => (
                    <DaySection
                      key={day.date}
                      date={day.date}
                      tasks={lists[dayContainerId(day.date)] ?? day.tasks}
                      onToggle={handleToggle}
                      onOpen={(task) => navigate(`/task/${task.id}`)}
                    />
                  ))}
                </div>
                <div ref={sentinelRef} className="h-8" aria-hidden />
              </>
            );
          }}
        </TaskDndBoard>
      )}
    </AppShell>
  );
}
