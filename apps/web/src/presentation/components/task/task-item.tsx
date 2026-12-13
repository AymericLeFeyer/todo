import {
  formatDuration,
  fromDateOnly,
  isOverdue,
  recurrenceShortLabel,
  today,
  type Task,
} from '@todo/core';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Check, Clock, Repeat } from 'lucide-react';
import { cx } from 'vibe-design';

export interface TaskItemProps {
  task: Task;
  onToggle: (task: Task) => void;
  onOpen?: (task: Task) => void;
  /** Affiche l’échéance sous le titre (utile hors vue par jour). */
  showDate?: boolean;
  isDragging?: boolean;
  className?: string;
}

export function TaskItem({
  task,
  onToggle,
  onOpen,
  showDate = false,
  isDragging = false,
  className,
}: TaskItemProps) {
  const completed = task.completedAt !== null;
  const late = isOverdue(task, today());

  return (
    <div
      className={cx(
        'group flex items-start gap-3 rounded-lg border border-line-soft bg-panel/75 px-3 py-3 backdrop-blur-sm transition-colors',
        'hover:border-line',
        late && !completed && 'shadow-[inset_2px_0_0_var(--bad)]',
        // Le fantôme laissé en place : la vraie carte est dans l’overlay.
        isDragging && 'opacity-30 ring-1 ring-hud/40',
        className,
      )}
    >
      <button
        type="button"
        onClick={() => onToggle(task)}
        aria-label={completed ? 'Rouvrir la tâche' : 'Terminer la tâche'}
        aria-pressed={completed}
        // Cible tactile de 44 px obtenue par la zone de clic, sans grossir le cercle.
        className="-m-2 flex size-11 shrink-0 items-center justify-center p-2"
      >
        {/* Case HUD, comme sur l’icône de l’app : cyan, cochée = allumée. */}
        <span
          className={cx(
            'flex size-5 items-center justify-center rounded-[5px] border-[1.5px] transition-all',
            completed
              ? 'border-hud bg-hud text-bg shadow-[0_0_10px_-2px_var(--hud)]'
              : 'border-faint group-hover:border-hud',
          )}
        >
          <Check
            className={cx('size-3 transition-opacity', completed ? 'opacity-100' : 'opacity-0')}
            strokeWidth={3}
          />
        </span>
      </button>

      <button
        type="button"
        onClick={() => onOpen?.(task)}
        className="min-w-0 flex-1 text-left"
        disabled={!onOpen}
      >
        <p
          className={cx(
            'text-[15px] leading-snug break-words',
            completed && 'text-muted line-through',
          )}
        >
          {task.title}
        </p>

        {(task.duration !== null ||
          task.recurrence !== null ||
          task.tags.length > 0 ||
          (showDate && task.dueDate)) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            {showDate && task.dueDate && (
              <span className={cx('num', late && 'font-medium text-bad')}>
                {format(fromDateOnly(task.dueDate), 'EEE d MMM', { locale: fr })}
              </span>
            )}
            {task.duration !== null && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" />
                {formatDuration(task.duration)}
              </span>
            )}
            {task.recurrence !== null && (
              <span className="inline-flex items-center gap-1">
                <Repeat className="size-3" />
                {recurrenceShortLabel(task.recurrence)}
              </span>
            )}
            {task.tags.map((tag) => (
              <span key={tag.id} className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full" style={{ backgroundColor: tag.color }} />
                {tag.name}
              </span>
            ))}
          </div>
        )}
      </button>
    </div>
  );
}
