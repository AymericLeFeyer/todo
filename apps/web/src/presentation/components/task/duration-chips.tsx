import { TASK_DURATIONS, formatDuration, type TaskDuration } from '@todo/core';
import { Clock, Infinity as InfinityIcon } from 'lucide-react';
import { Chip, ChipRow } from '@/presentation/components/kit/chip';

export interface DurationChipsProps {
  value: TaskDuration | null;
  onChange: (value: TaskDuration | null) => void;
}

/** Rangée « Durée estimée » : trois paliers, plus « indéterminée ». */
export function DurationChips({ value, onChange }: DurationChipsProps) {
  return (
    <ChipRow>
      {TASK_DURATIONS.map((duration) => (
        <Chip
          key={duration}
          active={value === duration}
          onClick={() => onChange(value === duration ? null : duration)}
        >
          <Clock />
          {formatDuration(duration)}
        </Chip>
      ))}
      <Chip active={value === null} onClick={() => onChange(null)}>
        <InfinityIcon />
        Indéterminée
      </Chip>
    </ChipRow>
  );
}
