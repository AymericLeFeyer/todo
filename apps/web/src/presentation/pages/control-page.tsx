// Centre de contrôle : le scan des orbites de la semaine, « En bref », les indices et les tendances.
import { addDays, fromDateOnly, today } from '@todo/core';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  AlarmClock,
  Activity,
  CalendarRange,
  Inbox,
  Plus,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  BriefTag,
  HudPop,
  Indices,
  PageHeader,
  Panel,
  Stat,
  cx,
  useDismiss,
  useMedia,
  type HudTone,
} from 'vibe-design';
import { useTags } from '@/application/tag/tag-queries';
import { useTasks } from '@/application/task/task-queries';
import {
  DEBT_CAP_DAYS,
  DEBT_POINTS,
  HABIT_DAYS,
  HISTORY_DAYS,
  balanceScore,
  buildControl,
  formatMinutes,
  loadTone,
  overdueTone,
  plural,
  punctualityScore,
  slateScore,
  type ControlData,
} from '@/presentation/components/control/metrics';
import { OrbitScan } from '@/presentation/components/control/orbit-scan';
import { useOpenNewTask } from '@/presentation/hooks/use-new-task';

const habitText = (h: number) => h.toFixed(1).replace('.', ',');

export function ControlPage() {
  const todayDate = today();
  const openNewTask = useOpenNewTask();
  const { data: open } = useTasks({ status: 'open', limit: 500 });
  const { data: done } = useTasks({
    status: 'done',
    completedFrom: fromDateOnly(addDays(todayDate, -(HISTORY_DAYS - 1))).toISOString(),
    limit: 500,
  });
  const { data: tags = [] } = useTags();
  const d = useMemo(
    () => (open && done ? buildControl(open, done, todayDate) : null),
    [open, done, todayDate],
  );

  // « En bref » → zone ouverte sur le scan
  const [focus, setFocus] = useState<string | null>(null);
  const [pin, setPin] = useState<{ key: string; n: number } | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const scanRef = useRef<HTMLDivElement>(null);
  const pick = (zone: string | null) => {
    setPin(zone ? { key: zone, n: Date.now() } : null);
    const r = scanRef.current?.getBoundingClientRect();
    if (zone && r && (r.bottom < 120 || r.top > window.innerHeight - 120)) {
      scanRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const punctuality = d ? punctualityScore(d) : null;
  const balance = d ? balanceScore(d) : null;
  const slate = d ? slateScore(d) : null;

  return (
    <div className="space-y-5 lg:space-y-4">
      <PageHeader
        kicker="Centre de contrôle"
        title={
          <h1 className="truncate text-2xl font-semibold first-letter:uppercase md:text-3xl">
            {format(fromDateOnly(todayDate), 'EEEE d MMMM', { locale: fr })}
          </h1>
        }
        right={
          <>
            <Link to="/today" className="label hover:text-hud">
              liste du jour →
            </Link>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openNewTask(`?date=${todayDate}`)}
            >
              <Plus className="size-4" />
              Ajouter
            </button>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr] lg:gap-4 [&>*]:min-w-0">
        <div ref={scanRef} className="scroll-mt-20">
          <Panel className="h-full overflow-hidden !p-0">
            <OrbitScan d={d} tags={tags} focus={focus} pin={pin} onPin={setPinned} />
          </Panel>
        </div>

        <div className="flex flex-col gap-5 lg:gap-4">
          <Panel title="En bref" accent="var(--hud)" className="flex-1">
            <Brief d={d} active={pinned} onFocus={setFocus} onPick={pick} />
          </Panel>
          <Panel title="Indices" accent="var(--hud)">
            <Indices
              items={[
                {
                  key: 'ponctualite',
                  label: 'À temps',
                  value: punctuality,
                  color: 'var(--c-done)',
                  title: 'Indice de ponctualité',
                  explain: (
                    <>
                      <p>
                        La part des tâches datées terminées <b>le jour de leur échéance ou avant</b>
                        , sur les {HISTORY_DAYS} derniers jours (chaque occurrence d’une tâche
                        répétée compte).
                      </p>
                      <p>
                        {d && d.punctual.dated ? (
                          <>
                            <b>{d.punctual.onTime}</b> à temps sur <b>{d.punctual.dated}</b>{' '}
                            terminées avec une échéance.
                          </>
                        ) : (
                          'Aucune tâche datée terminée sur la période.'
                        )}
                      </p>
                    </>
                  ),
                },
                {
                  key: 'equilibre',
                  label: 'Équilibre',
                  value: balance,
                  color: 'var(--hud)',
                  title: 'Indice d’équilibre',
                  explain: (
                    <>
                      <p>
                        La charge du jour (à faire aujourd’hui, retards compris, plus ce qui est
                        déjà fait) comparée à ton rythme habituel : le nombre moyen de tâches
                        terminées par jour sur les {HABIT_DAYS} jours précédents. <b>100</b> =
                        journée à ta mesure ; au-delà, 100 × habitude ÷ charge (<b>50</b> = le
                        double).
                      </p>
                      <p>
                        {d && d.habit !== null ? (
                          <>
                            Charge <b>{d.load}</b>, habitude <b>{habitText(d.habit)}</b> par jour.
                          </>
                        ) : (
                          'Pas encore assez d’historique (3 jours au moins depuis la première tâche terminée).'
                        )}
                      </p>
                    </>
                  ),
                },
                {
                  key: 'ardoise',
                  label: 'Ardoise',
                  value: slate,
                  color: 'var(--c-slate)',
                  title: 'Indice d’ardoise',
                  explain: (
                    <>
                      <p>
                        La dette des retards : on part de <b>100</b>, chaque jour de retard d’une
                        tâche ouverte coûte <b>{DEBT_POINTS}</b> points (au plus {DEBT_CAP_DAYS}{' '}
                        jours comptés par tâche). <b>100</b> = rien en retard.
                      </p>
                      <p>
                        {d && d.overdue.length ? (
                          <>
                            {plural(d.overdue.length, 'tâche', 'tâches')} en retard,{' '}
                            <b>{d.debtDays}</b> jours de retard comptés : 100 − {d.debtDays} ×{' '}
                            {DEBT_POINTS}.
                          </>
                        ) : (
                          'Aucune tâche en retard.'
                        )}
                      </p>
                    </>
                  ),
                },
              ]}
            />
          </Panel>
        </div>
      </div>

      <Trends d={d} />
    </div>
  );
}

type BriefItem = {
  key: string;
  zone: string;
  label: string;
  icon: LucideIcon;
  color: string;
  tone: HudTone;
  word?: string;
  text: ReactNode;
  wide?: boolean;
};

/** « En bref » : une pastille par sujet ; un clic ouvre la zone du scan (ordinateur) ou la fenêtre (téléphone). */
function Brief({
  d,
  active,
  onFocus,
  onPick,
}: {
  d: ControlData | null;
  active: string | null;
  onFocus: (k: string | null) => void;
  onPick: (k: string | null) => void;
}) {
  const desktop = useMedia('(min-width: 1024px)');
  const [open, setOpen] = useState<string | null>(null);
  const box = useDismiss<HTMLDivElement>(open !== null, () => setOpen(null));

  const items: BriefItem[] = useMemo(() => {
    if (!d) return [];
    const todayOpen = d.week[0] ?? [];
    const left = todayOpen.length + d.overdue.length;
    const oldest = d.overdue[0];
    const coming = d.week.slice(1);
    const comingCount = coming.flat().length;
    const busiest = coming.map((l, i) => ({ i: i + 1, n: l.length })).sort((a, b) => b.n - a.n)[0];
    const week7 = d.history.slice(-7).reduce((n, x) => n + x.count, 0);
    const prev7 = d.history.slice(-14, -7).reduce((n, x) => n + x.count, 0);
    const dayName = (i: number) =>
      format(fromDateOnly(addDays(d.today, i)), 'EEEE', { locale: fr });
    return [
      {
        key: 'today',
        zone: 'today',
        label: 'Aujourd’hui',
        icon: Sun,
        color: 'var(--hud)',
        wide: true,
        tone: loadTone(d),
        word: left ? `${left} à faire` : d.doneToday.length ? 'Tout est fait' : 'Libre',
        text: left
          ? `${plural(left, 'tâche', 'tâches')} à faire${d.minutesToday ? ` (${formatMinutes(d.minutesToday)} estimées)` : ''}, ${plural(d.doneToday.length, 'faite', 'faites')}${
              d.habit !== null
                ? d.load >= d.habit * 1.5
                  ? ` : c’est beaucoup plus que ton rythme (${habitText(d.habit)} par jour).`
                  : ` ; ton rythme : ${habitText(d.habit)} par jour.`
                : '.'
            }`
          : d.doneToday.length
            ? `${plural(d.doneToday.length, 'tâche terminée', 'tâches terminées')}, plus rien au programme.`
            : 'Rien de prévu aujourd’hui.',
      },
      {
        key: 'overdue',
        zone: 'overdue',
        label: 'Retards',
        icon: AlarmClock,
        color: 'var(--bad)',
        tone: overdueTone(d),
        word: d.overdue.length ? `${d.overdue.length} en retard` : 'À jour',
        text: oldest
          ? `Le plus ancien : « ${oldest.title} », ${d.daysLate(oldest)} j de retard.`
          : 'Aucune tâche en retard.',
      },
      {
        key: 'week',
        zone: 'week',
        label: 'Six jours',
        icon: CalendarRange,
        color: 'var(--hud)',
        tone:
          d.habit !== null && busiest && busiest.n >= Math.max(3, d.habit * 1.5) ? 'warn' : 'ok',
        word: comingCount ? `${comingCount} prévues` : 'Libre',
        text: comingCount
          ? `${plural(coming[0]?.length ?? 0, 'tâche', 'tâches')} demain ; le jour le plus chargé : ${dayName(busiest!.i)} (${busiest!.n}).`
          : 'Rien de prévu d’ici six jours.',
      },
      {
        key: 'inbox',
        zone: 'inbox',
        label: 'Inbox',
        icon: Inbox,
        color: 'var(--hud)',
        tone: d.inbox.length > 15 ? 'warn' : d.inbox.length ? 'ok' : 'good',
        word: d.inbox.length ? `${d.inbox.length} sans date` : 'Vide',
        text: d.inbox.length
          ? `${plural(d.inbox.length, 'tâche attend', 'tâches attendent')} une date ; la plus ancienne depuis ${d.ageDays(d.inbox[0]!)} j.`
          : 'Tout ce qui est noté a une date.',
      },
      {
        key: 'rhythm',
        zone: 'done',
        label: 'Rythme',
        icon: Activity,
        color: 'var(--c-done)',
        tone:
          !week7 && !prev7
            ? 'none'
            : week7 >= prev7
              ? 'good'
              : week7 >= prev7 * 0.5
                ? 'ok'
                : 'warn',
        word: !week7 && !prev7 ? 'Pas de donnée' : `${week7} en 7 j`,
        text:
          week7 || prev7
            ? `${plural(week7, 'tâche terminée', 'tâches terminées')} ces 7 jours, contre ${prev7} les 7 d’avant.`
            : 'Aucune tâche terminée ces deux dernières semaines.',
      },
    ];
  }, [d]);

  if (!d) return <p className="text-sm text-muted">Chargement…</p>;

  return (
    <div ref={box} className="grid gap-2.5 sm:grid-cols-2">
      {items.map((it) => {
        const on = desktop ? active === it.zone : open === it.key;
        if (!desktop && on) {
          return (
            <HudPop
              key={it.key}
              title={it.label}
              color={it.color}
              tone={it.tone}
              word={it.word}
              icon={it.icon}
              onClose={() => setOpen(null)}
              className={cx('w-full max-w-none', it.wide && 'sm:col-span-2')}
            >
              <p className="text-sm">{it.text}</p>
              <p className="mt-1 text-[11px] text-faint">Le détail est dans le scan, au-dessus.</p>
            </HudPop>
          );
        }
        return (
          <BriefTag
            key={it.key}
            icon={it.icon}
            label={it.label}
            tone={it.tone}
            word={it.word}
            text={it.text}
            color={it.color}
            wide={it.wide}
            on={on}
            onClick={() => (desktop ? onPick(on ? null : it.zone) : setOpen(it.key))}
            onMouseEnter={() => desktop && onFocus(it.zone)}
            onMouseLeave={() => desktop && onFocus(null)}
          />
        );
      })}
    </div>
  );
}

/** Tendances : complétions sur 14 jours, charge des 7 prochains jours, temps estimé, Inbox. */
function Trends({ d }: { d: ControlData | null }) {
  const last14 = d?.history.slice(-14) ?? [];
  const next7 = d
    ? d.week.map((l, i) => ({ i, n: l.length + (i === 0 ? d.overdue.length : 0) }))
    : [];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="panel p-3.5">
        <div className="label !text-[9.5px]">Terminées · 14 j</div>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="num text-xl font-semibold">
              {d ? last14.reduce((n, x) => n + x.count, 0) : '—'}
            </div>
            <div className="num text-[11px] text-muted">
              {d ? `${d.activeDays14} j actifs sur 14` : '—'}
            </div>
          </div>
          <Bars values={last14.map((x) => x.count)} color="var(--c-done)" highlightLast />
        </div>
      </div>
      <div className="panel p-3.5">
        <div className="label !text-[9.5px]">Prévu · 7 j</div>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="num text-xl font-semibold">
              {d ? next7.reduce((n, x) => n + x.n, 0) : '—'}
            </div>
            <div className="num text-[11px] text-muted">retards compris</div>
          </div>
          <Bars values={next7.map((x) => x.n)} color="var(--hud)" highlightFirst />
        </div>
      </div>
      <Stat
        label="Temps du jour"
        value={d ? formatMinutes(d.minutesToday) : '—'}
        color="var(--hud)"
        sub="somme des durées des tâches du jour"
      />
      <Stat
        label="Inbox"
        value={d ? d.inbox.length : '—'}
        color="var(--hud)"
        sub={d && d.inbox.length ? 'tâches sans date à planifier' : 'rien à planifier'}
      />
    </div>
  );
}

/** Petit histogramme (un bâton par jour). */
function Bars({
  values,
  color,
  highlightLast,
  highlightFirst,
}: {
  values: number[];
  color: string;
  highlightLast?: boolean;
  highlightFirst?: boolean;
}) {
  const w = 110;
  const h = 36;
  const max = Math.max(1, ...values);
  const step = values.length ? w / values.length : w;
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="shrink-0 overflow-visible"
      aria-hidden
    >
      <line x1={0} y1={h - 0.5} x2={w} y2={h - 0.5} stroke="var(--line)" strokeWidth={1} />
      {values.map((v, i) => {
        const bh = v ? Math.max(2, (v / max) * (h - 2)) : 0;
        const on = (highlightLast && i === values.length - 1) || (highlightFirst && i === 0);
        return (
          <rect
            key={i}
            x={i * step + step * 0.18}
            y={h - 1 - bh}
            width={step * 0.64}
            height={bh}
            rx={1}
            fill={color}
            opacity={on ? 1 : 0.55}
            style={on ? { filter: `drop-shadow(0 0 4px ${color})` } : undefined}
          />
        );
      })}
    </svg>
  );
}
