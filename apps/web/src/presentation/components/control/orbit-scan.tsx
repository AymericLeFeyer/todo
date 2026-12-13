// Scan « Orbites de la semaine » : au cœur, les retards ; autour, une orbite par jour (aujourd’hui au plus près,
// puis demain… jusqu’à dans six jours) ; au bord, le halo de l’Inbox (sans date). Chaque tâche est un écho,
// coloré par son premier tag, d’autant plus gros que sa durée estimée est longue ; les tâches faites aujourd’hui
// restent sur l’orbite du jour, creuses. Les retards plongent vers le centre à mesure qu’ils vieillissent.
// Comme les autres scans de Vibe Design : des étiquettes reliées aux orbites, survol = la zone s’allume,
// clic = une fenêtre HUD avec le détail ; un clic sur un écho ouvre la tâche.
import { formatDuration, fromDateOnly, type Tag, type Task } from '@todo/core';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  AlarmClock,
  CalendarDays,
  CalendarRange,
  CheckCheck,
  Hash,
  Inbox,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Link } from 'react-router';
import {
  HudPop,
  HudStat,
  ScanBackdrop,
  StatusDot,
  cx,
  useDismiss,
  type HudTone,
} from 'vibe-design';
import { useToggleTask } from '@/application/task/task-queries';
import {
  formatMinutes,
  loadTone,
  overdueTone,
  plural,
  type ControlData,
} from '@/presentation/components/control/metrics';
import { estimatedMinutes } from '@todo/core';

type Kind = 'overdue' | 'open' | 'done' | 'inbox';
interface Echo {
  task: Task;
  kind: Kind;
  /** -1 = cœur (retard), 0…6 = orbite du jour, 7 = Inbox */
  ring: number;
  x: number;
  y: number;
  r: number;
  color: string;
}

interface Zone {
  key: string;
  side: 'left' | 'right';
  label: string;
  icon: LucideIcon;
  color: string;
  tone: HudTone;
  value: string;
  sub?: string;
  match: (e: Echo) => boolean;
  /** rayon visé par le trait (orbite), ou null : le trait vise le premier écho de la zone */
  anchor: number | null;
  tasks: Task[];
  stats: { label: string; value: ReactNode; color?: string }[];
  note?: ReactNode;
  link: { to: string; label: string };
}

interface Line {
  points: string;
  dot: [number, number];
  top: number;
  height: number;
}

const tagColor = (task: Task) => task.tags[0]?.color ?? 'var(--hud)';
const dayShort = (date: string) => format(fromDateOnly(date), 'EEE d', { locale: fr });

/** Petit hachage stable : la même tâche garde la même place d’un rendu à l’autre. */
function hash(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

export function OrbitScan({
  d,
  tags,
  pin,
  onPin,
  focus,
}: {
  d: ControlData | null;
  tags: (Tag & { openTasks?: number })[];
  pin?: { key: string; n: number } | null;
  onPin?: (key: string | null) => void;
  focus?: string | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const mobile = size.w > 0 && size.w < 560;

  // géométrie : le cœur au centre, sept orbites, le halo de l’Inbox au bord
  const W = size.w;
  // téléphone : un bandeau en haut pour le titre du scan
  const H = mobile ? Math.min(size.w * 0.98, 400) + 22 : size.h;
  const cxp = W / 2;
  const cyp = mobile ? H / 2 + 11 : H / 2;
  const R = mobile
    ? Math.min(W, H - 22) / 2 - 14
    : // les étiquettes se rangent aux coins (deux en haut, deux en bas) : le cercle prend la hauteur
      Math.max(120, Math.min(W / 2 - 135, H / 2 - 30));
  const rCore = R * 0.2;
  const ringR = (i: number) => R * (0.31 + i * 0.085);
  const rInbox = R * 0.93;
  const scale = R / 260;
  const pt = (a: number, r: number): [number, number] => [
    cxp + r * Math.cos(a),
    cyp + r * Math.sin(a),
  ];

  const echoes = useMemo<Echo[]>(() => {
    if (!d || !W) return [];
    const out: Echo[] = [];
    const size = (t: Task) =>
      (t.duration === 60 ? 5.6 : t.duration === 30 ? 4.4 : 3.4) * Math.max(0.8, scale);
    // retards : répartis autour du cœur, d’autant plus près du centre qu’ils sont anciens
    d.overdue.forEach((task, k) => {
      const a = -Math.PI / 2 + ((k + 0.5) / d.overdue.length) * 2 * Math.PI + 0.3;
      const depth = Math.min(d.daysLate(task), 14) / 14;
      const [x, y] = pt(a, rCore * (0.9 - depth * 0.22));
      out.push({ task, kind: 'overdue', ring: -1, x, y, r: size(task), color: tagColor(task) });
    });
    // orbites des jours ; aujourd’hui garde aussi ce qui est déjà fait (creux)
    d.week.forEach((list, i) => {
      const all: [Task, Kind][] = [...list.map((t) => [t, 'open'] as [Task, Kind])];
      if (i === 0) all.push(...d.doneToday.map((t) => [t, 'done'] as [Task, Kind]));
      all.forEach(([task, kind], k) => {
        const a = -Math.PI / 2 + ((k + 0.5) / all.length) * 2 * Math.PI + i * 0.55;
        const [x, y] = pt(a, ringR(i));
        out.push({ task, kind, ring: i, x, y, r: size(task), color: tagColor(task) });
      });
    });
    // halo de l’Inbox : un léger flottement autour de son orbite
    d.inbox.forEach((task, k) => {
      const a = -Math.PI / 2 + ((k + 0.5) / d.inbox.length) * 2 * Math.PI + 0.15;
      const jitter = ((hash(task.id) % 100) / 100 - 0.5) * R * 0.07;
      const [x, y] = pt(a, rInbox + jitter);
      out.push({ task, kind: 'inbox', ring: 7, x, y, r: size(task) * 0.9, color: tagColor(task) });
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, W, H, R]);

  const zones = useMemo<Zone[]>(() => {
    if (!d) return [];
    const todayOpen = d.week[0] ?? [];
    const tomorrow = d.week[1] ?? [];
    const later = d.week.slice(2).flat();
    const busiest = d.week
      .map((list, i) => ({ i, n: list.length }))
      .slice(2)
      .sort((a, b) => b.n - a.n)[0];
    const oldest = d.overdue[0];
    const left: Zone[] = [
      {
        key: 'overdue',
        side: 'left',
        label: 'Retard',
        icon: AlarmClock,
        color: 'var(--bad)',
        tone: overdueTone(d),
        value: String(d.overdue.length),
        sub: oldest ? `le plus ancien : ${d.daysLate(oldest)} j` : 'aucun',
        match: (e) => e.kind === 'overdue',
        anchor: rCore,
        tasks: d.overdue,
        stats: [
          { label: 'Tâches', value: d.overdue.length, color: 'var(--bad)' },
          { label: 'Plus ancien', value: oldest ? `${d.daysLate(oldest)} j` : '—' },
          { label: 'Jours dus', value: d.debtDays },
        ],
        note: d.overdue.length
          ? 'Plus un écho est ancien, plus il plonge vers le cœur. Glisse-les sur un jour depuis Aujourd’hui ou l’Agenda.'
          : 'Rien en retard : le cœur est vide.',
        link: { to: '/today', label: 'reprendre les retards' },
      },
      {
        key: 'today',
        side: 'left',
        label: 'Aujourd’hui',
        icon: Sun,
        color: 'var(--hud)',
        tone: loadTone(d),
        value: String(todayOpen.length + d.overdue.length),
        sub: d.minutesToday
          ? `${formatMinutes(d.minutesToday)} estimées`
          : `${d.doneToday.length} faite${d.doneToday.length > 1 ? 's' : ''}`,
        match: (e) => e.ring === 0 && e.kind === 'open',
        anchor: ringR(0),
        tasks: todayOpen,
        stats: [
          { label: 'Du jour', value: todayOpen.length, color: 'var(--hud)' },
          { label: 'Faites', value: d.doneToday.length },
          { label: 'Estimé', value: d.minutesToday ? formatMinutes(d.minutesToday) : '—' },
        ],
        note:
          d.habit !== null ? (
            <>
              Charge du jour (retards et faites compris) : <b className="num text-text">{d.load}</b>{' '}
              pour une habitude de{' '}
              <b className="num text-text">{d.habit.toFixed(1).replace('.', ',')}</b> tâche(s)
              terminée(s) par jour.
            </>
          ) : (
            'Pas encore assez d’historique pour connaître ton rythme habituel.'
          ),
        link: { to: '/today', label: 'liste du jour' },
      },
      {
        key: 'tomorrow',
        side: 'left',
        label: 'Demain',
        icon: CalendarDays,
        color: 'var(--hud)',
        tone:
          d.habit !== null && tomorrow.length >= Math.max(3, d.habit * 1.5)
            ? 'warn'
            : tomorrow.length
              ? 'ok'
              : 'good',
        value: String(tomorrow.length),
        sub: tomorrow.length ? formatMinutes(estimatedMinutes(tomorrow)) + ' estimées' : 'libre',
        match: (e) => e.ring === 1,
        anchor: ringR(1),
        tasks: tomorrow,
        stats: [
          { label: 'Tâches', value: tomorrow.length, color: 'var(--hud)' },
          { label: 'Estimé', value: formatMinutes(estimatedMinutes(tomorrow)) },
          { label: 'Jour', value: dayShort(d.week.length ? dayOf(d, 1) : d.today) },
        ],
        link: { to: '/upcoming', label: 'agenda' },
      },
      {
        key: 'week',
        side: 'left',
        label: 'Semaine',
        icon: CalendarRange,
        color: 'var(--hud)',
        tone: 'ok',
        value: String(later.length),
        sub:
          busiest && busiest.n
            ? `pic ${dayShort(dayOf(d, busiest.i))} (${busiest.n})`
            : 'rien de prévu',
        match: (e) => e.ring >= 2 && e.ring <= 6,
        anchor: ringR(4),
        tasks: later,
        stats: [
          { label: 'J+2 à J+6', value: later.length, color: 'var(--hud)' },
          { label: 'Estimé', value: formatMinutes(estimatedMinutes(later)) },
          {
            label: 'Jour chargé',
            value: busiest && busiest.n ? dayShort(dayOf(d, busiest.i)) : '—',
          },
        ],
        note: 'Une orbite par jour : plus elle est loin du cœur, plus le jour est loin.',
        link: { to: '/upcoming', label: 'agenda' },
      },
    ];

    const counts = new Map<string, { tag: Tag; n: number }>();
    for (const t of [...d.overdue, ...d.week.flat()]) {
      for (const tag of t.tags)
        counts.set(tag.slug, { tag, n: (counts.get(tag.slug)?.n ?? 0) + 1 });
    }
    const topTags = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 2);
    const known = (slug: string) => tags.find((t) => t.slug === slug);

    const right: Zone[] = [
      {
        key: 'inbox',
        side: 'right',
        label: 'Inbox',
        icon: Inbox,
        color: 'var(--hud)',
        tone: d.inbox.length > 15 ? 'warn' : d.inbox.length ? 'ok' : 'good',
        value: String(d.inbox.length),
        sub: d.inbox[0] ? `la plus ancienne : ${d.ageDays(d.inbox[0])} j` : 'vide',
        match: (e) => e.kind === 'inbox',
        anchor: rInbox,
        tasks: d.inbox,
        stats: [
          { label: 'Sans date', value: d.inbox.length, color: 'var(--hud)' },
          { label: 'Plus ancienne', value: d.inbox[0] ? `${d.ageDays(d.inbox[0])} j` : '—' },
          { label: 'Estimé', value: formatMinutes(estimatedMinutes(d.inbox)) },
        ],
        note: 'Le halo du bord : ce qui attend une date.',
        link: { to: '/inbox', label: 'planifier l’Inbox' },
      },
      {
        key: 'done',
        side: 'right',
        label: 'Fait',
        icon: CheckCheck,
        color: 'var(--c-done)',
        tone: d.doneToday.length ? 'good' : 'ok',
        value: String(d.doneToday.length),
        sub: `${d.history.slice(-7).reduce((n, x) => n + x.count, 0)} sur 7 jours`,
        match: (e) => e.kind === 'done',
        anchor: ringR(0),
        tasks: d.doneToday,
        stats: [
          { label: 'Aujourd’hui', value: d.doneToday.length, color: 'var(--c-done)' },
          { label: '7 jours', value: d.history.slice(-7).reduce((n, x) => n + x.count, 0) },
          {
            label: 'Habitude / j',
            value: d.habit === null ? '—' : d.habit.toFixed(1).replace('.', ','),
          },
        ],
        note: 'Les échos creux de l’orbite du jour : ce qui est déjà coché.',
        link: { to: '/today', label: 'bilan du jour' },
      },
      ...topTags.map(({ tag, n }): Zone => {
        const list = [...d.overdue, ...d.week.flat()].filter((t) =>
          t.tags.some((x) => x.slug === tag.slug),
        );
        const color = known(tag.slug)?.color ?? tag.color;
        return {
          key: `tag:${tag.slug}`,
          side: 'right',
          label: tag.name,
          icon: Hash,
          color,
          tone: list.some((t) => t.dueDate! < d.today) ? 'warn' : 'ok',
          value: String(n),
          sub: `${formatMinutes(estimatedMinutes(list))} sur 7 j`,
          match: (e) =>
            e.kind !== 'done' && e.kind !== 'inbox' && e.task.tags.some((x) => x.slug === tag.slug),
          anchor: null,
          tasks: list,
          stats: [
            { label: 'Sur 7 jours', value: n, color },
            { label: 'En retard', value: list.filter((t) => t.dueDate! < d.today).length },
            { label: 'En cours', value: known(tag.slug)?.openTasks ?? '—' },
          ],
          note: 'Le tag le plus présent dans la semaine : ses échos s’allument sur les orbites.',
          link: { to: `/tags/${tag.slug}`, label: `tâches #${tag.name}` },
        };
      }),
    ];
    return [...left, ...right];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, tags, R]);

  // survol, sélection au clic, et ouverture depuis l’extérieur (« En bref »)
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const frame = useDismiss<HTMLDivElement>(pinned !== null, () => setPinned(null));
  // « En bref » demande une zone : on la suit (motif « état ajusté pendant le rendu »).
  const [lastPin, setLastPin] = useState(pin);
  if (pin !== lastPin) {
    setLastPin(pin);
    setPinned(pin ? pin.key : null);
  }
  useEffect(() => {
    onPin?.(pinned);
  }, [pinned, onPin]);
  const activeKey = pinned ?? focus ?? null;
  const active = zones.find((z) => z.key === activeKey) ?? null;
  const lit = active ?? zones.find((z) => z.key === hover) ?? null;
  const echoPicked = activeKey?.startsWith('task:')
    ? (echoes.find((e) => `task:${e.task.id}` === activeKey) ?? null)
    : null;

  // traits : de l’étiquette vers son orbite (ou son premier écho), un point marque l’arrivée
  const tagEls = useRef<Record<string, HTMLButtonElement | null>>({});
  const [lines, setLines] = useState<Record<string, Line>>({});
  // Mesure des étiquettes après mise en page (positions DOM), d’où l’état posé dans l’effet.
  useLayoutEffect(() => {
    if (mobile || !W) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLines({});
      return;
    }
    const out: Record<string, Line> = {};
    for (const z of zones) {
      const el = tagEls.current[z.key];
      if (!el) continue;
      const x0 = z.side === 'left' ? el.offsetLeft + el.offsetWidth : el.offsetLeft;
      const y0 = el.offsetTop + el.offsetHeight / 2;
      const ex = x0 + (z.side === 'left' ? 18 : -18);
      let dot: [number, number];
      if (z.anchor !== null) {
        const a = Math.atan2(y0 - cyp, ex - cxp);
        dot = pt(a, z.anchor);
      } else {
        const mine = echoes.filter(z.match);
        const near = mine.sort(
          (p, q) => Math.hypot(p.x - ex, p.y - y0) - Math.hypot(q.x - ex, q.y - y0),
        )[0];
        dot = near ? [near.x, near.y] : pt(Math.atan2(y0 - cyp, ex - cxp), ringR(3));
      }
      out[z.key] = {
        points: `${x0},${y0} ${ex},${y0} ${dot[0]},${dot[1]}`,
        dot,
        top: el.offsetTop,
        height: el.offsetHeight,
      };
    }
    setLines(out);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zones, echoes, mobile, W, H]);

  const dim = (e: Echo) => {
    if (echoPicked) return echoPicked === e ? 1 : 0.2;
    if (!lit) return e.kind === 'done' ? 0.6 : 0.95;
    return lit.match(e) ? 1 : 0.13;
  };

  const POP_W = 300;
  const popStyle = (z: Zone): CSSProperties => {
    const el = lines[z.key];
    if (mobile || !el) return {};
    const below = el.top > H / 2;
    return {
      ...(z.side === 'left' ? { left: 12 } : { right: 12 }),
      width: POP_W,
      ...(below ? { bottom: Math.max(8, H - el.top - el.height) } : { top: Math.max(8, el.top) }),
    };
  };
  const echoPopStyle = (e: Echo): CSSProperties => {
    if (mobile) return {};
    const left = Math.max(8, Math.min(e.x + 14, W - POP_W - 8));
    return e.y > H / 2
      ? { left, width: POP_W, bottom: Math.max(8, H - e.y + 10) }
      : { left, width: POP_W, top: Math.max(8, e.y + 10) };
  };

  const tagButton = (z: Zone, i: number) => {
    const on = lit?.key === z.key;
    // deux étiquettes en haut, deux en bas : le milieu, où le cercle est le plus large, reste libre
    const top = [6.5, 23, 65, 83.5][i] ?? 6.5 + i * 21;
    return (
      <button
        key={z.key}
        ref={(el) => {
          tagEls.current[z.key] = el;
        }}
        type="button"
        aria-expanded={activeKey === z.key}
        onMouseEnter={() => setHover(z.key)}
        onMouseLeave={() => setHover(null)}
        onFocus={() => setHover(z.key)}
        onBlur={() => setHover(null)}
        onClick={() => setPinned((k) => (k === z.key ? null : z.key))}
        className={cx(
          'hud-tag rounded-md px-2.5 py-1.5 transition-opacity duration-300',
          active && active.key !== z.key && 'opacity-25',
          mobile
            ? 'w-full text-left'
            : cx(
                'absolute z-10 w-[150px]',
                z.side === 'left' ? 'left-3 text-left' : 'right-3 text-right',
              ),
        )}
        style={{ ...(mobile ? {} : { top: `${top}%` }), ['--c' as string]: z.color }}
        data-on={on}
      >
        <div
          className={cx(
            'flex items-center gap-1.5',
            !mobile && z.side === 'right' && 'flex-row-reverse',
          )}
        >
          <z.icon size={12} style={{ color: z.color }} className="shrink-0" />
          <span
            className="label truncate !text-[9px] !tracking-[0.12em]"
            style={{ color: z.color }}
          >
            {z.label}
          </span>
          <span className={!mobile && z.side === 'right' ? 'mr-auto' : 'ml-auto'}>
            <StatusDot tone={z.tone} size={6} />
          </span>
        </div>
        <div className="num truncate text-[17px] font-semibold leading-tight">{z.value}</div>
        {z.sub && <div className="truncate text-[10.5px] text-muted">{z.sub}</div>}
      </button>
    );
  };
  const leftZones = zones.filter((z) => z.side === 'left');
  const rightZones = zones.filter((z) => z.side === 'right');
  const left = d ? d.overdue.length + (d.week[0]?.length ?? 0) : 0;

  return (
    <div ref={frame} className="relative h-full">
      <div
        ref={box}
        className={cx(
          'relative select-none',
          mobile ? 'h-auto' : 'h-[600px] lg:h-full lg:min-h-[660px]',
        )}
        style={mobile ? { height: H } : undefined}
      >
        <ScanBackdrop label="Orbites de la semaine" />

        {W > 0 && (
          <svg
            className="absolute inset-0 h-full w-full overflow-visible"
            role="img"
            aria-label={
              d
                ? `${left} tâche(s) à faire aujourd’hui, ${d.overdue.length} en retard, ${d.week.slice(1).flat().length} dans les six jours, ${d.inbox.length} sans date`
                : 'Chargement'
            }
          >
            <defs>
              <radialGradient id="orbit-core">
                <stop
                  offset="0%"
                  stopColor="var(--bad)"
                  stopOpacity={d?.overdue.length ? 0.28 : 0}
                />
                <stop offset="100%" stopColor="var(--bad)" stopOpacity={0} />
              </radialGradient>
              <radialGradient id="orbit-glow">
                <stop offset="0%" stopColor="var(--hud)" stopOpacity={0.12} />
                <stop offset="100%" stopColor="var(--hud)" stopOpacity={0} />
              </radialGradient>
              <linearGradient id="orbit-beam" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="var(--hud)" stopOpacity={0} />
                <stop offset="100%" stopColor="var(--hud)" stopOpacity={0.3} />
              </linearGradient>
            </defs>

            <circle cx={cxp} cy={cyp} r={R} fill="url(#orbit-glow)" />
            {/* bord du scan et halo de l’Inbox */}
            <circle
              cx={cxp}
              cy={cyp}
              r={R}
              fill="none"
              stroke="var(--hud)"
              strokeWidth={1.2}
              opacity={0.45}
              style={{ filter: 'drop-shadow(0 0 6px var(--hud))' }}
            />
            <circle
              cx={cxp}
              cy={cyp}
              r={rInbox}
              fill="none"
              stroke="var(--hud)"
              strokeWidth={R * 0.07}
              opacity={lit?.key === 'inbox' ? 0.14 : 0.05}
            />
            <circle
              cx={cxp}
              cy={cyp}
              r={rInbox}
              fill="none"
              stroke="var(--hud)"
              strokeWidth={0.7}
              strokeDasharray="2 6"
              opacity={0.5}
              className="orbit-spin"
              style={{ transformOrigin: `${cxp}px ${cyp}px` }}
            />
            {/* graduations de l’horloge (24 h), à l’extérieur */}
            {Array.from({ length: 24 }, (_, h) => {
              const a = (h / 24) * 2 * Math.PI - Math.PI / 2;
              const major = h % 6 === 0;
              const [x1, y1] = pt(a, R + 3);
              const [x2, y2] = pt(a, R + (major ? 10 : 6));
              return (
                <line
                  key={h}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="var(--hud)"
                  strokeWidth={major ? 1.3 : 0.7}
                  opacity={major ? 0.8 : 0.45}
                />
              );
            })}
            {/* maintenant : l’aiguille de l’heure fait le tour du scan en 24 h */}
            {(() => {
              const now = new Date();
              const a =
                ((now.getHours() * 60 + now.getMinutes()) / 1440) * 2 * Math.PI - Math.PI / 2;
              const [x0, y0] = pt(a, rCore + 2);
              const [x1, y1] = pt(a, R + 12);
              return (
                <g>
                  <line
                    x1={x0}
                    y1={y0}
                    x2={x1}
                    y2={y1}
                    stroke="var(--text)"
                    strokeWidth={1}
                    opacity={0.35}
                    strokeDasharray="3 4"
                    className="dash"
                  />
                  <circle cx={x1} cy={y1} r={3} fill="var(--text)" opacity={0.7}>
                    <title>{`Maintenant : ${format(now, 'HH:mm')}`}</title>
                  </circle>
                </g>
              );
            })()}

            {/* orbites des jours, avec leur nom en haut */}
            {Array.from({ length: 7 }, (_, i) => {
              const on =
                lit &&
                ((lit.key === 'today' && i === 0) ||
                  (lit.key === 'done' && i === 0) ||
                  (lit.key === 'tomorrow' && i === 1) ||
                  (lit.key === 'week' && i >= 2));
              const date = d ? dayOf(d, i) : null;
              return (
                <g key={i}>
                  <circle
                    cx={cxp}
                    cy={cyp}
                    r={ringR(i)}
                    fill="none"
                    stroke={i === 0 ? 'var(--hud)' : 'var(--line)'}
                    strokeWidth={on ? 1.6 : i === 0 ? 1.2 : 0.9}
                    opacity={on ? 1 : i === 0 ? 0.75 : 0.85}
                    strokeDasharray={
                      date && fromDateOnly(date).getDay() % 6 === 0 ? '3 4' : undefined
                    }
                    style={{
                      transition: 'opacity .3s',
                      filter: on || i === 0 ? 'drop-shadow(0 0 4px var(--hud))' : undefined,
                    }}
                  />
                  {date && (
                    <text
                      x={cxp + 4}
                      y={cyp - ringR(i) - 3}
                      className="num"
                      fill={i === 0 ? 'var(--hud)' : 'var(--muted)'}
                      fontSize={Math.max(8, 9 * scale)}
                      opacity={0.9}
                    >
                      {i === 0
                        ? 'auj.'
                        : i === 1
                          ? 'dem.'
                          : format(fromDateOnly(date), 'EEE', { locale: fr })}
                    </text>
                  )}
                </g>
              );
            })}

            {/* balayage */}
            <g className="orbit-sweep" style={{ transformOrigin: `${cxp}px ${cyp}px` }}>
              <path
                d={`M${cxp},${cyp} L${pt(-Math.PI / 2 - 0.5, ringR(6))[0]},${pt(-Math.PI / 2 - 0.5, ringR(6))[1]} A${ringR(6)},${ringR(6)} 0 0 1 ${cxp},${cyp - ringR(6)} Z`}
                fill="url(#orbit-beam)"
                opacity={0.5}
              />
            </g>

            {/* traits vers les étiquettes */}
            {!mobile &&
              zones.map((z) => {
                const on = lit?.key === z.key;
                const l = lines[z.key];
                if (!l) return null;
                return (
                  <polyline
                    key={z.key}
                    points={l.points}
                    fill="none"
                    stroke={z.color}
                    strokeWidth={on ? 1.4 : 1}
                    strokeDasharray={on ? '4 4' : undefined}
                    className={cx('pointer-events-none', on && 'dash')}
                    opacity={on ? 1 : lit ? 0.15 : 0.45}
                  />
                );
              })}

            {/* cœur : les retards */}
            <circle cx={cxp} cy={cyp} r={rCore} fill="var(--panel)" />
            <circle cx={cxp} cy={cyp} r={rCore} fill="url(#orbit-core)" />
            <circle
              cx={cxp}
              cy={cyp}
              r={rCore}
              fill="none"
              stroke={d?.overdue.length ? 'var(--bad)' : 'var(--hud)'}
              strokeWidth={lit?.key === 'overdue' ? 1.8 : 1.2}
              opacity={d?.overdue.length ? 0.85 : 0.5}
              style={{
                filter: `drop-shadow(0 0 8px ${d?.overdue.length ? 'var(--bad)' : 'var(--hud)'})`,
              }}
            />
            <circle
              cx={cxp}
              cy={cyp}
              r={rCore * 0.45}
              fill="none"
              stroke="var(--hud)"
              strokeWidth={0.6}
              strokeDasharray="1 4"
              opacity={0.6}
              className="orbit-spin"
              style={{ transformOrigin: `${cxp}px ${cyp}px` }}
            />

            {/* échos */}
            {echoes.map((e) => {
              const o = dim(e);
              const on = (lit && lit.match(e)) || echoPicked === e;
              return (
                <g
                  key={`${e.kind}:${e.task.id}`}
                  opacity={o}
                  style={{ transition: 'opacity .3s', cursor: 'pointer' }}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setPinned((k) => (k === `task:${e.task.id}` ? null : `task:${e.task.id}`));
                  }}
                >
                  <title>{`${e.task.title}${e.task.dueDate ? ` · ${dayShort(e.task.dueDate)}` : ' · sans date'}`}</title>
                  {/* cible de clic plus large que l’écho */}
                  <circle cx={e.x} cy={e.y} r={Math.max(9, e.r + 5)} fill="transparent" />
                  {e.kind === 'overdue' && (
                    <circle
                      cx={e.x}
                      cy={e.y}
                      r={e.r + 3}
                      fill="none"
                      stroke="var(--bad)"
                      strokeWidth={1}
                      className="ping"
                    />
                  )}
                  {e.kind === 'done' ? (
                    <circle
                      cx={e.x}
                      cy={e.y}
                      r={e.r}
                      fill="var(--panel)"
                      stroke={e.color}
                      strokeWidth={1.4}
                    />
                  ) : (
                    <circle
                      cx={e.x}
                      cy={e.y}
                      r={e.r}
                      fill={e.color}
                      stroke={e.kind === 'overdue' ? 'var(--bad)' : 'none'}
                      strokeWidth={1.2}
                      style={{
                        filter: on
                          ? `drop-shadow(0 0 5px ${e.color})`
                          : `drop-shadow(0 0 2px ${e.color})`,
                      }}
                    />
                  )}
                </g>
              );
            })}

            {/* au centre : ce qui reste à faire aujourd’hui */}
            <text
              x={cxp}
              y={cyp - 1}
              textAnchor="middle"
              dominantBaseline="middle"
              className="num glow"
              fill="var(--text)"
              fontSize={Math.max(15, rCore * 0.62)}
              fontWeight={600}
              pointerEvents="none"
            >
              {d ? left : '…'}
            </text>
            <text
              x={cxp}
              y={cyp + rCore * 0.5}
              textAnchor="middle"
              className="label"
              fill="var(--muted)"
              style={{ fontSize: 8.5 }}
              pointerEvents="none"
            >
              à faire
            </text>

            {/* points d’arrivée des traits */}
            {!mobile &&
              zones.map((z) => {
                const on = lit?.key === z.key;
                const l = lines[z.key];
                if (!l) return null;
                return (
                  <g
                    key={z.key}
                    style={{ color: z.color }}
                    opacity={on ? 1 : lit ? 0.15 : 0.6}
                    className="pointer-events-none"
                  >
                    <circle
                      cx={l.dot[0]}
                      cy={l.dot[1]}
                      r={on ? 6 : 4.5}
                      fill="currentColor"
                      className="ping"
                      opacity={0.45}
                    />
                    <circle cx={l.dot[0]} cy={l.dot[1]} r={on ? 3 : 2.2} fill="currentColor" />
                  </g>
                );
              })}
          </svg>
        )}

        {!mobile && (
          <>
            {leftZones.map(tagButton)}
            {rightZones.map(tagButton)}
          </>
        )}

        {!mobile && active && (
          <HudPop
            key={active.key}
            title={active.label}
            color={active.color}
            tone={active.tone}
            icon={active.icon}
            onClose={pinned ? () => setPinned(null) : undefined}
            className="absolute"
            style={popStyle(active)}
          >
            <ZoneBody z={active} d={d} />
          </HudPop>
        )}
        {!mobile && echoPicked && (
          <HudPop
            key={echoPicked.task.id}
            title={echoTitle(echoPicked)}
            color={echoPicked.color}
            tone={
              echoPicked.kind === 'overdue'
                ? 'bad'
                : echoPicked.kind === 'done'
                  ? 'good'
                  : undefined
            }
            word={
              echoPicked.kind === 'overdue'
                ? 'En retard'
                : echoPicked.kind === 'done'
                  ? 'Faite'
                  : undefined
            }
            onClose={() => setPinned(null)}
            className="absolute"
            style={echoPopStyle(echoPicked)}
          >
            <EchoBody e={echoPicked} d={d} />
          </HudPop>
        )}
      </div>

      {mobile && (
        <div className="space-y-2 p-3 pt-0">
          <div className="grid grid-cols-2 gap-2">{zones.map(tagButton)}</div>
          {active && (
            <HudPop
              key={active.key}
              title={active.label}
              color={active.color}
              tone={active.tone}
              icon={active.icon}
              onClose={() => setPinned(null)}
              className="relative w-full max-w-none"
            >
              <ZoneBody z={active} d={d} />
            </HudPop>
          )}
          {echoPicked && (
            <HudPop
              key={echoPicked.task.id}
              title={echoTitle(echoPicked)}
              color={echoPicked.color}
              onClose={() => setPinned(null)}
              className="relative w-full max-w-none"
            >
              <EchoBody e={echoPicked} d={d} />
            </HudPop>
          )}
        </div>
      )}
    </div>
  );
}

const dayOf = (d: ControlData, i: number) => {
  const base = fromDateOnly(d.today);
  base.setDate(base.getDate() + i);
  return format(base, 'yyyy-MM-dd');
};
const echoTitle = (e: Echo) =>
  e.kind === 'overdue'
    ? 'Tâche en retard'
    : e.kind === 'done'
      ? 'Faite aujourd’hui'
      : e.kind === 'inbox'
        ? 'Dans l’Inbox'
        : e.ring === 0
          ? 'Pour aujourd’hui'
          : `Pour ${dayShort(e.task.dueDate!)}`;

/** Méta d’une tâche dans une liste : retard, jour, durée. */
function meta(t: Task, d: ControlData | null) {
  if (!d) return '';
  const parts: string[] = [];
  if (t.dueDate && t.dueDate < d.today) parts.push(`${d.daysLate(t)} j`);
  else if (t.dueDate && t.dueDate !== d.today) parts.push(dayShort(t.dueDate));
  if (t.duration) parts.push(formatDuration(t.duration));
  return parts.join(' · ');
}

function ZoneBody({ z, d }: { z: Zone; d: ControlData | null }) {
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {z.stats.map((s) => (
          <HudStat key={s.label} label={s.label} value={s.value} color={s.color} />
        ))}
      </div>
      {z.note && <p className="mt-2 text-[12px] leading-snug text-muted">{z.note}</p>}
      {z.tasks.length > 0 && (
        <ul className="mt-2.5 space-y-0.5 border-t border-line-soft pt-2 text-[12.5px]">
          {z.tasks.slice(0, 6).map((t) => (
            <li key={t.id}>
              <Link
                to={`/task/${t.id}`}
                className="flex items-center gap-2 rounded px-1 py-0.5 hover:bg-panel-2"
              >
                <span
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ background: tagColor(t) }}
                />
                <span className="min-w-0 truncate text-text/85">{t.title}</span>
                <span
                  className={cx(
                    'num ml-auto shrink-0 text-[11px]',
                    t.dueDate && d && t.dueDate < d.today ? 'text-bad' : 'text-muted',
                  )}
                >
                  {meta(t, d)}
                </span>
              </Link>
            </li>
          ))}
          {z.tasks.length > 6 && (
            <li className="px-1 text-[11px] text-faint">
              et {plural(z.tasks.length - 6, 'autre', 'autres')}…
            </li>
          )}
        </ul>
      )}
      <Link
        to={z.link.to}
        className="label mt-3 inline-block hover:text-hud"
        style={{ color: z.color }}
      >
        {z.link.label} →
      </Link>
    </>
  );
}

function EchoBody({ e, d }: { e: Echo; d: ControlData | null }) {
  const toggle = useToggleTask();
  const t = e.task;
  const done = t.completedAt !== null;
  return (
    <>
      <p className={cx('text-sm font-medium leading-snug', done && 'text-muted line-through')}>
        {t.title}
      </p>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-muted">
        <span className={cx('num', e.kind === 'overdue' && 'text-bad')}>
          {t.dueDate
            ? e.kind === 'overdue' && d
              ? `${dayShort(t.dueDate)} · ${d.daysLate(t)} j de retard`
              : dayShort(t.dueDate)
            : 'sans date'}
        </span>
        {t.duration && <span className="num">{formatDuration(t.duration)}</span>}
        {t.tags.map((tag) => (
          <span key={tag.id} className="inline-flex items-center gap-1">
            <span className="size-1.5 rounded-full" style={{ background: tag.color }} />
            {tag.name}
          </span>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          className={cx('btn !py-1 !text-[12px]', !done && 'btn-primary')}
          onClick={() => toggle.mutate({ id: t.id, completed: !done })}
        >
          {done ? 'Rouvrir' : 'Terminer'}
        </button>
        <Link to={`/task/${t.id}`} className="btn !py-1 !text-[12px]">
          Ouvrir la fiche
        </Link>
      </div>
    </>
  );
}
