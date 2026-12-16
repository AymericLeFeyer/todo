import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Task } from '@todo/core';
import { GripVertical } from 'lucide-react';
import { cx } from 'vibe-design';
import { TaskItem, type TaskItemProps } from './task-item';

export type SortableTaskItemProps = TaskItemProps & { task: Task };

/**
 * Tâche déplaçable. Toute la ligne sert de poignée : sur mobile, l’appui long
 * déclenche le déplacement (voir la contrainte d’activation du DndContext),
 * donc un simple appui reste réservé à l’ouverture de la fiche. La poignée
 * visible n’a pas ses propres écouteurs — elle ne fait qu’indiquer que la
 * ligne entière se glisse, souris comme tactile.
 * `touch-action: manipulation` (par défaut, non modifié ici) laisse le
 * scroll vertical au navigateur ; dnd-kit ne prend la main qu’après le délai
 * d’appui long sur tactile, ou un léger déplacement à la souris.
 */
export function SortableTaskItem({ task, ...props }: SortableTaskItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task', dueDate: task.dueDate },
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      // Sans `select-none` ni callout coupé, l’appui long d’iOS sélectionne le
      // texte ou ouvre son menu avant que le glisser ne démarre.
      className={cx(
        'group/drag relative select-none [-webkit-touch-callout:none]',
        isDragging ? 'cursor-grabbing' : 'cursor-grab',
      )}
      {...attributes}
      {...listeners}
    >
      <TaskItem task={task} isDragging={isDragging} {...props} className="pr-9" />
      {/* Vraie zone de saisie (pas pointer-events-none) : large, sans scroll au
          doigt, ses événements remontent aux écouteurs de la ligne. */}
      <div
        className="absolute inset-y-0 right-0 flex w-11 touch-none select-none items-center justify-center"
        aria-hidden
      >
        <GripVertical
          className={cx(
            'size-4 text-faint transition-opacity',
            isDragging ? 'text-hud opacity-100' : 'opacity-70 group-hover/drag:opacity-100',
          )}
        />
      </div>
    </div>
  );
}
