import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { fromDateOnly, isWeekend, relativeDayLabel, type DateOnly, type Task } from '@todo/core';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Plus } from 'lucide-react';
import { useOpenNewTask } from '@/presentation/hooks/use-new-task';
import { cx } from 'vibe-design';
import { SortableTaskItem } from './sortable-task-item';
import { dayContainerId } from './task-dnd-board';

export interface DaySectionProps {
  date: DateOnly;
  tasks: Task[];
  onToggle: (task: Task) => void;
  onOpen: (task: Task) => void;
}

/**
 * Une journée de l’agenda. La zone reste déposable même vide : c’est ce qui
 * permet de repousser une tâche à un jour où il n’y a encore rien.
 */
export function DaySection({ date, tasks, onToggle, onOpen }: DaySectionProps) {
  const openNewTask = useOpenNewTask();
  const { setNodeRef, isOver } = useDroppable({
    id: dayContainerId(date),
    data: { type: 'day', date },
  });

  const label = relativeDayLabel(date);
  const parsed = fromDateOnly(date);

  return (
    <section ref={setNodeRef} className="scroll-mt-16">
      <header className="sticky top-[var(--app-header-height,0px)] z-10 -mx-3 mb-1 flex items-baseline gap-2 border-b border-line-soft bg-bg/90 px-4 py-1.5 backdrop-blur md:-mx-2 md:px-3">
        <h2
          className={cx(
            'font-display text-sm font-semibold first-letter:uppercase',
            label === "Aujourd'hui" ? 'text-hud glow' : 'text-text',
          )}
        >
          {label ?? format(parsed, 'EEEE d MMMM', { locale: fr })}
        </h2>
        {label && (
          <span className="label !text-[9.5px]">{format(parsed, 'd MMMM', { locale: fr })}</span>
        )}
        {isWeekend(date) && !label && <span className="label !text-[9.5px]">week-end</span>}
        <span className="num ml-auto text-xs text-muted">{tasks.length || ''}</span>
      </header>

      <div
        className={cx(
          'min-h-11 space-y-1 rounded-lg transition-colors',
          isOver && 'bg-hud/8 ring-1 ring-hud/40',
        )}
      >
        <SortableContext
          items={tasks.map((task) => task.id)}
          strategy={verticalListSortingStrategy}
        >
          {tasks.map((task) => (
            <SortableTaskItem key={task.id} task={task} onToggle={onToggle} onOpen={onOpen} />
          ))}
        </SortableContext>

        {tasks.length === 0 && (
          <button
            type="button"
            // Bouton et non lien : le clavier doit se lever dans le geste même
            // du tap (cf. use-new-task).
            onClick={() => openNewTask(`?date=${date}`)}
            className="flex h-11 w-full items-center gap-2 rounded-lg border border-dashed border-line-soft px-3 text-sm text-faint transition-colors hover:border-hud/40 hover:text-hud"
          >
            <Plus className="size-4" />
            Ajouter une tâche
          </button>
        )}
      </div>
    </section>
  );
}
