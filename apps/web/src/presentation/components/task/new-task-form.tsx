import {
  fromDateOnly,
  quickParse,
  relativeDayLabel,
  slugifyTag,
  today,
  type DateOnly,
  type TaskDuration,
  type TaskRecurrence,
} from '@todo/core';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { ArrowUp, Maximize2, Minimize2, Sparkles, X } from 'lucide-react';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useCreateTask } from '@/application/task/task-queries';
import { DueDateChips } from '@/presentation/components/task/due-date-chips';
import { DurationChips } from '@/presentation/components/task/duration-chips';
import { RecurrenceChips } from '@/presentation/components/task/recurrence-chips';
import { TagPicker } from '@/presentation/components/task/tag-picker';
import { useKeyboardInset } from '@/presentation/hooks/use-keyboard-inset';
import { useAutoFocus } from '@/presentation/hooks/use-new-task';
import { cx } from 'vibe-design';

export type NewTaskVariant = 'screen' | 'card' | 'full';

export interface NewTaskFormProps {
  /**
   * `screen` : écran mobile plein écran, clavier iOS géré.
   * `card` : carte compacte (bureau) — on écrit directement dans la tâche.
   * `full` : la même saisie en grand, centrée, pour rédiger longuement.
   */
  variant: NewTaskVariant;
  initialDate?: string | null;
  initialTag?: string | null;
  /** Ferme le formulaire (annulation ou enregistrement terminé). */
  onClose: () => void;
  /** Bascule carte ↔ plein écran (bureau uniquement). */
  onToggleExpand?: () => void;
}

/**
 * Formulaire d’ajout.
 *
 * Le parti pris : une seule zone de frappe, et tout ce qui peut être déduit du
 * texte l’est (« demain 30min #aylabs », « chaque lundi »). Les rangées de
 * puces montrent en direct ce qui a été compris et restent modifiables — un
 * choix manuel prend toujours le pas sur la détection.
 */
export function NewTaskForm({
  variant,
  initialDate,
  initialTag,
  onClose,
  onToggleExpand,
}: NewTaskFormProps) {
  const navigate = useNavigate();
  const create = useCreateTask();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Le clavier masquerait sinon les puces de date, de durée et de tags.
  useKeyboardInset();
  const screen = variant === 'screen';
  const full = variant === 'full';
  // Reprend le clavier déjà levé par le bouton « + » (cf. use-new-task).
  useAutoFocus(inputRef);

  const [raw, setRaw] = useState('');
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(variant !== 'screen');

  // `undefined` = on suit la détection ; une valeur = l’utilisateur a tranché.
  const [manualDate, setManualDate] = useState<DateOnly | null | undefined>(
    parseInitialDate(initialDate ?? null),
  );
  const [manualDuration, setManualDuration] = useState<TaskDuration | null | undefined>(undefined);
  const [manualRecurrence, setManualRecurrence] = useState<TaskRecurrence | null | undefined>(
    undefined,
  );
  const [manualTags, setManualTags] = useState<string[] | undefined>(
    parseInitialTags(initialTag ?? null),
  );

  const parsed = useMemo(() => quickParse(raw), [raw]);

  const dueDate = manualDate !== undefined ? manualDate : parsed.dueDate;
  const duration = manualDuration !== undefined ? manualDuration : parsed.duration;
  const recurrence = manualRecurrence !== undefined ? manualRecurrence : parsed.recurrence;
  const tags = manualTags ?? parsed.tagNames.map(slugifyTag);
  const detected = manualDate === undefined && parsed.matches.length > 0;

  // Une répétition a besoin d’un point de départ : sans échéance choisie, la
  // première occurrence part d’aujourd’hui, sinon la tâche dormirait dans
  // l’Inbox sans jamais se reproduire.
  const effectiveDueDate = recurrence !== null && dueDate === null ? today() : dueDate;

  // Retirer l’échéance retire la répétition : elle n’aurait plus d’ancre, et
  // la puce « Sans date » resterait sinon inactivable.
  const changeDate = (value: DateOnly | null) => {
    setManualDate(value);
    if (value === null) setManualRecurrence(null);
  };

  const title = parsed.title.trim();
  const canSubmit = title.length > 0 && !create.isPending;

  const submit = (event: FormEvent, keepOpen = false) => {
    event.preventDefault();
    if (!canSubmit) return;

    create.mutate(
      {
        title,
        dueDate: effectiveDueDate,
        duration,
        recurrence,
        tags: tags.length > 0 ? tags : undefined,
        notes: notes.trim() || undefined,
      },
      {
        onSuccess: (task) => {
          // L’écran se referme sur la vue d’où l’on vient, où la tâche
          // n’apparaît pas forcément (une tâche sans date part dans l’Inbox).
          // Le message dit donc toujours où elle a atterri, et propose d’y aller.
          toast.success(`Ajoutée à ${describeDestination(task.dueDate)}`, {
            action: {
              label: 'Voir',
              onClick: () => navigate(task.dueDate === null ? '/inbox' : '/upcoming'),
            },
          });

          if (keepOpen) {
            // « Enregistrer et continuer » : on garde date, durée et tags pour
            // enchaîner une série de tâches sans tout re-choisir.
            setRaw('');
            setNotes('');
            setManualDate(effectiveDueDate);
            setManualDuration(duration);
            setManualRecurrence(recurrence);
            setManualTags(tags);
            inputRef.current?.focus();
          } else {
            onClose();
          }
        },
        onError: () => toast.error('Impossible d’enregistrer la tâche'),
      },
    );
  };

  const chips = (
    <>
      <DueDateChips value={effectiveDueDate} onChange={changeDate} />
      <DurationChips value={duration} onChange={setManualDuration} />
      {/* La répétition s’ancre sur une échéance : sans date, la rangée
          n’aurait rien à faire répéter et mangerait la place du clavier. */}
      {effectiveDueDate !== null && (
        <RecurrenceChips value={recurrence} onChange={setManualRecurrence} />
      )}
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <TagPicker value={tags} onChange={setManualTags} />
        </div>
        {screen ? (
          <button
            type="submit"
            disabled={!canSubmit}
            aria-label="Enregistrer"
            className="mb-1 flex size-10 shrink-0 items-center justify-center rounded-xl border border-hud/60 bg-hud text-bg shadow-[0_0_18px_-6px_var(--hud)] transition active:scale-95 disabled:opacity-40"
          >
            <ArrowUp className="size-5" strokeWidth={2.5} />
          </button>
        ) : (
          <div className="mb-1 flex shrink-0 items-center gap-2">
            <button
              type="button"
              className="btn border-transparent bg-transparent"
              onClick={onClose}
            >
              Annuler
            </button>
            <button
              type="button"
              className="btn"
              disabled={!canSubmit}
              onClick={(event) => submit(event, true)}
            >
              Et continuer
            </button>
            <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
              Ajouter
            </button>
          </div>
        )}
      </div>
    </>
  );

  const detectedHint = detected && (
    <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-hud/90">
      <Sparkles className="size-3.5" />
      Reconnu dans le texte :{' '}
      <span className="num">{parsed.matches.map((match) => match.text).join(', ')}</span>
    </p>
  );

  const titleField = (
    <textarea
      ref={inputRef}
      rows={screen ? 3 : 1}
      value={raw}
      onChange={(event) => setRaw(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.shiftKey) submit(event);
      }}
      placeholder="Que faut-il faire ?"
      aria-label="Tâche"
      className={cx(
        'field-bare w-full resize-none leading-snug',
        screen && 'min-h-24 !text-xl',
        variant === 'card' && 'min-h-9 !text-lg font-medium [field-sizing:content]',
        full && 'min-h-14 font-display !text-3xl font-semibold [field-sizing:content]',
      )}
    />
  );

  if (!screen) {
    return (
      <form onSubmit={submit} className={cx('flex flex-col', full ? 'h-full' : '')}>
        <header className="flex items-center justify-between px-5 pt-4">
          <span className="label !text-hud/80">// Nouvelle tâche</span>
          <div className="flex items-center gap-1">
            {onToggleExpand && (
              <button
                type="button"
                className="rounded-md p-2 text-muted transition hover:bg-panel-2 hover:text-hud"
                onClick={onToggleExpand}
                aria-label={full ? 'Réduire' : 'Plein écran'}
                title={full ? 'Réduire' : 'Plein écran'}
              >
                {full ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </button>
            )}
            <button
              type="button"
              className="rounded-md p-2 text-muted transition hover:bg-panel-2 hover:text-text"
              onClick={onClose}
              aria-label="Fermer"
            >
              <X className="size-4" />
            </button>
          </div>
        </header>

        <div
          className={cx(
            'flex min-h-0 flex-1 flex-col px-5 pt-2',
            full && 'mx-auto w-full max-w-3xl overflow-y-auto pt-10',
          )}
        >
          {titleField}
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Notes"
            aria-label="Notes"
            className={cx(
              'field-bare w-full resize-none !text-sm text-text/85',
              full ? 'min-h-64 flex-1 !text-base' : 'min-h-16',
            )}
          />
          {detectedHint}
        </div>

        <div className="border-t border-line px-5 py-3">
          <div className={cx('space-y-2', full && 'mx-auto max-w-3xl')}>{chips}</div>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="flex min-h-dvh flex-col">
      <header className="safe-top flex items-center justify-between border-b border-line-soft px-2 py-2">
        <button
          type="button"
          className="flex size-10 items-center justify-center rounded-md text-muted"
          onClick={onClose}
          aria-label="Annuler"
        >
          <X className="size-5" />
        </button>
        <span className="label !text-hud/80">// Nouvelle tâche</span>
        <button
          type="button"
          className="rounded-md px-3 py-2 text-sm text-hud disabled:opacity-40"
          disabled={!canSubmit}
          onClick={(event) => submit(event, true)}
        >
          Et continuer
        </button>
      </header>

      <div className="flex-1 px-4 pt-3" style={{ paddingBottom: 'var(--keyboard-inset, 0px)' }}>
        {titleField}

        {showNotes ? (
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Notes"
            aria-label="Notes"
            className="field-bare mt-1 min-h-16 w-full resize-none !text-sm text-text/85"
          />
        ) : (
          <button
            type="button"
            onClick={() => setShowNotes(true)}
            className="text-sm text-muted underline-offset-4 hover:text-hud hover:underline"
          >
            Ajouter une note
          </button>
        )}

        {detectedHint}
      </div>

      {/* Remontée au-dessus du clavier : les puces restent visibles et
          manipulables pendant qu’on tape, sans refermer la saisie. */}
      <div
        className="safe-bottom sticky bottom-0 space-y-2 border-t border-line bg-overlay/95 px-4 py-3 backdrop-blur transition-transform duration-150"
        style={{ transform: 'translateY(calc(-1 * var(--keyboard-inset, 0px)))' }}
      >
        {chips}
      </div>
    </form>
  );
}

/** « aujourd’hui », « l’Inbox », « lundi 14 septembre » : où la tâche a atterri. */
function describeDestination(dueDate: DateOnly | null): string {
  if (dueDate === null) return 'l’Inbox';
  const label = relativeDayLabel(dueDate);
  if (label) return label.toLowerCase();
  return format(fromDateOnly(dueDate), 'EEEE d MMMM', { locale: fr });
}

function parseInitialDate(value: string | null): DateOnly | null | undefined {
  return value ?? undefined;
}

function parseInitialTags(value: string | null): string[] | undefined {
  return value ? [slugifyTag(value)] : undefined;
}
