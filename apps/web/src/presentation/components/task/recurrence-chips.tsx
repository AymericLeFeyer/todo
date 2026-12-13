import { TASK_RECURRENCES, recurrenceLabel, type TaskRecurrence } from '@todo/core';
import { Ban, Repeat } from 'lucide-react';
import { Chip, ChipRow } from '@/presentation/components/kit/chip';

export interface RecurrenceChipsProps {
  value: TaskRecurrence | null;
  onChange: (value: TaskRecurrence | null) => void;
}

/**
 * Rangée « Répétition ». Terminer une tâche répétée engendre l’occurrence
 * suivante : la case cochée reste dans le bilan du jour, la prochaine est
 * déjà posée dans l’agenda.
 */
export function RecurrenceChips({ value, onChange }: RecurrenceChipsProps) {
  return (
    <ChipRow>
      <Chip active={value === null} onClick={() => onChange(null)}>
        <Ban />
        Une fois
      </Chip>
      {TASK_RECURRENCES.map((recurrence) => (
        <Chip
          key={recurrence}
          active={value === recurrence}
          onClick={() => onChange(value === recurrence ? null : recurrence)}
        >
          <Repeat />
          {recurrenceLabel(recurrence)}
        </Chip>
      ))}
    </ChipRow>
  );
}
