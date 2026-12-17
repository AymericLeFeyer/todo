import {
  today,
  type DateOnly,
  type Task,
  type TaskDuration,
  type TaskRecurrence,
} from '@todo/core';
import { Check, ExternalLink, RotateCcw, Trash2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import {
  useDeleteTask,
  useTask,
  useToggleTask,
  useUpdateTask,
} from '@/application/task/task-queries';
import { DueDateChips } from '@/presentation/components/task/due-date-chips';
import { DurationChips } from '@/presentation/components/task/duration-chips';
import { RecurrenceChips } from '@/presentation/components/task/recurrence-chips';
import { TagPicker } from '@/presentation/components/task/tag-picker';
import { HudPop } from 'vibe-design';

/** Fiche d’une tâche : même vocabulaire de puces que l’écran d’ajout. */
export function TaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: task } = useTask(id);

  if (!task) return <div className="min-h-dvh" />;

  // La `key` remonte le formulaire quand on passe d’une tâche à l’autre :
  // les brouillons de titre et de notes repartent des bonnes valeurs sans
  // effet de synchronisation.
  return <TaskDetailForm key={task.id} task={task} />;
}

function TaskDetailForm({ task }: { task: Task }) {
  const navigate = useNavigate();
  const update = useUpdateTask();
  const toggle = useToggleTask();
  const remove = useDeleteTask();

  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes ?? '');

  // Ce qui est déjà parti au serveur. Le bouton « Enregistrer » reçoit le
  // `blur` du champ juste avant son clic : sans cette trace, la même valeur
  // serait envoyée deux fois.
  const saved = useRef({ title: task.title, notes: task.notes ?? '' });

  const completed = task.completedAt !== null;

  const patch = (input: Parameters<typeof update.mutate>[0]['input']) =>
    update.mutate(
      { id: task.id, input },
      { onError: () => toast.error('Modification non enregistrée') },
    );

  const saveTitle = () => {
    const trimmed = title.trim();
    // Un titre vide n’a pas de sens : on remet celui qui est enregistré.
    if (trimmed.length === 0) {
      setTitle(saved.current.title);
      return;
    }
    if (trimmed === saved.current.title) return;
    saved.current.title = trimmed;
    patch({ title: trimmed });
  };

  const saveNotes = () => {
    const trimmed = notes.trim();
    if (trimmed === saved.current.notes) return;
    saved.current.notes = trimmed;
    patch({ notes: trimmed || null });
  };

  /**
   * Bouton principal : il ferme la fiche en enregistrant les champs libres.
   * Cocher la tâche est une action distincte, plus bas — « terminer » l’édition
   * et « terminer » la tâche ne doivent pas se confondre dans un même bouton.
   */
  const saveAndClose = () => {
    saveTitle();
    saveNotes();
    navigate(-1);
  };

  const late = !completed && task.dueDate !== null && task.dueDate < today();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col">
      <header className="safe-top flex items-center justify-between border-b border-line-soft px-2 py-2">
        <button
          type="button"
          className="flex size-10 items-center justify-center rounded-md text-muted transition hover:text-text"
          onClick={() => navigate(-1)}
          aria-label="Fermer"
        >
          <X className="size-5" />
        </button>
        <span className="label !text-hud/80">// Fiche</span>
        <button type="button" className="btn btn-primary" onClick={saveAndClose}>
          <Check className="size-4" />
          Enregistrer
        </button>
      </header>

      <div className="flex-1 space-y-4 px-4 pt-4">
        <textarea
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onBlur={saveTitle}
          rows={2}
          aria-label="Titre"
          className={`field-bare min-h-16 w-full resize-none font-display !text-xl leading-snug ${completed ? 'text-muted line-through' : ''}`}
        />

        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          onBlur={saveNotes}
          placeholder="Notes"
          aria-label="Notes"
          className="field-bare min-h-20 w-full resize-none !text-sm text-text/85"
        />

        {task.link && (
          // tâche venue d'une autre appli (Projets…) : sa fiche complète est là-bas
          <a href={task.link} target="_blank" rel="noopener noreferrer" className="btn w-fit">
            <ExternalLink className="size-4" />
            Ouvrir la fiche d’origine
          </a>
        )}

        <HudPop
          title="Planification"
          tone={completed ? 'good' : late ? 'bad' : undefined}
          word={completed ? 'Terminée' : late ? 'En retard' : undefined}
          className="w-full max-w-none"
        >
          <div className="space-y-3">
            <Field label="Pour quand">
              <DueDateChips
                value={task.dueDate}
                onChange={(value: DateOnly | null) =>
                  // Sans échéance, une répétition n’a plus d’ancre : les deux
                  // champs se vident ensemble.
                  patch(value === null ? { dueDate: null, recurrence: null } : { dueDate: value })
                }
              />
            </Field>
            <Field label="Durée estimée">
              <DurationChips
                value={task.duration}
                onChange={(value: TaskDuration | null) => patch({ duration: value })}
              />
            </Field>
            {task.dueDate !== null && (
              <Field label="Répétition">
                <RecurrenceChips
                  value={task.recurrence}
                  onChange={(value: TaskRecurrence | null) => patch({ recurrence: value })}
                />
              </Field>
            )}
            <Field label="Tags">
              <TagPicker
                value={task.tags.map((tag) => tag.slug)}
                onChange={(slugs) => patch({ tags: slugs })}
              />
            </Field>
          </div>
        </HudPop>
      </div>

      <div className="safe-bottom space-y-1.5 px-4 py-4">
        <button
          type="button"
          className={`btn w-full !py-2.5 ${completed ? '' : 'btn-primary'}`}
          onClick={() => toggle.mutate({ id: task.id, completed: !completed })}
        >
          {completed ? <RotateCcw className="size-4" /> : <Check className="size-4" />}
          {completed ? 'Rouvrir la tâche' : 'Marquer comme terminée'}
        </button>
        <button
          type="button"
          className="btn w-full border-transparent bg-transparent !py-2.5 !text-bad hover:!border-bad/40 hover:bg-bad/10"
          onClick={() => {
            remove.mutate(task.id);
            navigate(-1);
          }}
        >
          <Trash2 className="size-4" />
          Supprimer la tâche
        </button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="label pb-1.5 !text-[9.5px]">{label}</p>
      {children}
    </div>
  );
}
