import { addDays, fromDateOnly, today, toDateOnly, type DateOnly } from '@todo/core';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { cx } from 'vibe-design';

const WEEKDAYS = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'];

/** Premier jour (AAAA-MM-01) du mois d’une date. */
const monthOf = (date: DateOnly): DateOnly => `${date.slice(0, 7)}-01`;

function shiftMonth(month: DateOnly, delta: number): DateOnly {
  const d = fromDateOnly(month);
  return toDateOnly(new Date(d.getFullYear(), d.getMonth() + delta, 1));
}

/**
 * Calendrier d’un mois, semaines du lundi au dimanche, chiffres monospace.
 * Aujourd’hui est cerclé, le jour choisi est allumé ; les jours avant `min`
 * sont grisés.
 */
export function Calendar({
  value,
  onSelect,
  min,
}: {
  value: DateOnly | null;
  onSelect: (date: DateOnly) => void;
  min?: DateOnly;
}) {
  const now = today();
  const [month, setMonth] = useState<DateOnly>(monthOf(value ?? now));
  const first = fromDateOnly(month);
  // Lundi = 0 : nombre de cases vides avant le 1er du mois.
  const lead = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (DateOnly | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => addDays(month, i)),
  ];

  return (
    <div className="w-full select-none">
      <div className="mb-2 flex items-center">
        <button
          type="button"
          onClick={() => setMonth(shiftMonth(month, -1))}
          className="rounded-md p-1.5 text-muted transition hover:bg-panel-2 hover:text-hud"
          aria-label="Mois précédent"
        >
          <ChevronLeft size={16} />
        </button>
        <span className="flex-1 text-center font-display text-sm font-semibold capitalize">
          {format(first, 'MMMM yyyy', { locale: fr })}
        </span>
        <button
          type="button"
          onClick={() => setMonth(shiftMonth(month, 1))}
          className="rounded-md p-1.5 text-muted transition hover:bg-panel-2 hover:text-hud"
          aria-label="Mois suivant"
        >
          <ChevronRight size={16} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {WEEKDAYS.map((day) => (
          <span key={day} className="label py-1 !text-[9.5px]">
            {day}
          </span>
        ))}
        {cells.map((date, i) =>
          date === null ? (
            <span key={`vide-${i}`} />
          ) : (
            <button
              key={date}
              type="button"
              disabled={min !== undefined && date < min}
              onClick={() => onSelect(date)}
              aria-pressed={date === value}
              aria-label={format(fromDateOnly(date), 'EEEE d MMMM yyyy', { locale: fr })}
              className={cx(
                'num h-9 rounded-md text-[13px] transition disabled:opacity-30',
                date === value
                  ? 'bg-hud/15 font-semibold text-hud shadow-[inset_0_0_0_1px_var(--hud)]'
                  : 'text-text/85 hover:bg-panel-2 hover:text-hud',
                date === now && date !== value && 'shadow-[inset_0_0_0_1px_var(--line)]',
              )}
            >
              {Number(date.slice(8))}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
