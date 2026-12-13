import {
  addDays,
  fromDateOnly,
  isWeekend,
  nextWeekend,
  today,
  tomorrow,
  type DateOnly,
} from '@todo/core';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { CalendarDays, CalendarOff, Sofa, Sun, Sunrise } from 'lucide-react';
import { useRef, useState } from 'react';
import { Calendar } from '@/presentation/components/kit/calendar';
import { Chip, ChipRow } from '@/presentation/components/kit/chip';
import { FloatingPop } from '@/presentation/components/kit/floating';

export interface DueDateChipsProps {
  value: DateOnly | null;
  onChange: (value: DateOnly | null) => void;
}

/**
 * Rangée « Pour quand ». Les trois raccourcis couvrent l’immense majorité des
 * cas ; le calendrier n’est ouvert que pour le reste, ce qui garde la saisie
 * à un seul geste la plupart du temps.
 */
export function DueDateChips({ value, onChange }: DueDateChipsProps) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const calendarAnchor = useRef<HTMLButtonElement>(null);

  const todayDate = today();
  const tomorrowDate = tomorrow();
  const weekendDate = nextWeekend();

  // « Ce week-end » n’a pas de sens un samedi ou un dimanche : le raccourci
  // désignerait le jour même, déjà proposé par « Aujourd’hui ».
  const showWeekend = !isWeekend(todayDate) && weekendDate !== tomorrowDate;
  const isCustom =
    value !== null && value !== todayDate && value !== tomorrowDate && value !== weekendDate;

  return (
    <ChipRow>
      <Chip
        active={value === todayDate}
        onClick={() => onChange(value === todayDate ? null : todayDate)}
      >
        <Sun />
        Aujourd’hui
      </Chip>

      <Chip
        active={value === tomorrowDate}
        onClick={() => onChange(value === tomorrowDate ? null : tomorrowDate)}
      >
        <Sunrise />
        Demain
      </Chip>

      {showWeekend && (
        <Chip
          active={value === weekendDate}
          onClick={() => onChange(value === weekendDate ? null : weekendDate)}
        >
          <Sofa />
          Ce week-end
        </Chip>
      )}

      <Chip
        ref={calendarAnchor}
        active={isCustom}
        aria-expanded={calendarOpen}
        onClick={() => setCalendarOpen((open) => !open)}
      >
        <CalendarDays />
        {isCustom ? format(fromDateOnly(value), 'd MMM', { locale: fr }) : 'Date…'}
      </Chip>
      <FloatingPop
        anchor={calendarAnchor}
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        title="Échéance"
      >
        <Calendar
          value={value}
          min={addDays(todayDate, -365)}
          onSelect={(date) => {
            onChange(date);
            setCalendarOpen(false);
          }}
        />
      </FloatingPop>

      <Chip active={value === null} onClick={() => onChange(null)}>
        <CalendarOff />
        Sans date
      </Chip>
    </ChipRow>
  );
}
