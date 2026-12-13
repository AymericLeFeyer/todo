// Scan « Pile de la semaine » : un puits à la Tetris. Sept colonnes, d’aujourd’hui à dans six jours ; chaque
// tâche ouverte est un bloc empilé dans la colonne de son échéance, d’autant plus haut que sa durée estimée est
// longue, coloré par son premier tag. Une ligne pointillée marque ta capacité (ce que tu termines d’habitude en
// une journée) : ce qui la dépasse sature la colonne. À gauche, le trop-plein rouge des retards (les plus anciens
// au fond, avec leur âge) ; au-dessus, la file de l’Inbox qui attend d’être lâchée dans un jour ; à droite, le bac
// de ce qui est fait aujourd’hui, éteint. Comme les autres scans de Vibe Design : des étiquettes reliées aux
// zones, survol = la zone s’allume, clic = une fenêtre HUD avec le détail ; un clic sur un bloc ouvre la tâche.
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
  DEFAULT_MINUTES,
  formatMinutes,
  loadTone,
  overdueTone,
  plural,
  stackMinutes,
  taskWeight,
  type ControlData,
} from '@/presentation/components/control/metrics';

type Kind = 'overdue' | 'open' | 'done' | 'inbox';
/** Colonnes du puits : -1 = trop-plein (retards), 0…6 = jours, 7 = bac « Fait », 8 = file de l’Inbox. */
const OVERFLOW = -1;
const DONE = 7;
const QUEUE = 8;

interface Block {
  task: Task;
  kind: Kind;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

interface Zone {
  key: string;
  row: 'top' | 'bottom';
  label: string;
  icon: LucideIcon;
  color: string;
  tone: HudTone;
  value: string;
  sub?: string;
  match: (b: Block) => boolean;
  /** colonnes qui s’allument avec la zone */
  cols: number[];
  /** colonne visée par le trait */
  anchor: number;
  tasks: Task[];
  stats: { label: string; value: ReactNode; color?: string }[];
  note?: ReactNode;
  link: { to: string; label: string };
}

const tagColor = (task: Task) => task.tags[0]?.color ?? 'var(--hud)';
const dayShort = (date: string) => format(fromDateOnly(date), 'EEE d', { locale: fr });
const isWeekend = (date: string) => fromDateOnly(date).getDay() % 6 === 0;
/** Arrondi aux 5 minutes, pour afficher une capacité sans fausse précision. */
const round5 = (m: number) => Math.max(5, Math.round(m / 5) * 5);
/** Coupe un texte à la largeur disponible (police monospace ou proche). */
const fit = (text: string, px: number, fs: number) => {
  const n = Math.floor(px / (fs * 0.56));
  if (n < 2) return '';
  return text.length > n ? `${text.slice(0, n - 1).trimEnd()}…` : text;
};

const TAG_H = 66;
const TOP_Y = 38;
const POP_W = 300;

export function StackScan({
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

  // ── géométrie ──
  const W = size.w;
  const H = mobile ? Math.round(Math.min(420, Math.max(340, W * 1.02))) : size.h;
  const pad = mobile ? 10 : 18;
  const queueTop = mobile ? 36 : TOP_Y + TAG_H + 16;
  const queueH = mobile ? 28 : 38;
  const queueBottom = queueTop + queueH;
  const wellTop = queueBottom + (mobile ? 18 : 22);
  const labelsH = mobile ? 26 : 32;
  const bottomY = H - pad - TAG_H; // rangée d’étiquettes du bas (ordinateur)
  const floorY = mobile ? H - labelsH - 8 : bottomY - 18 - labelsH;
  const wellH = Math.max(80, floorY - wellTop);
  const colGap = mobile ? 3 : 6;
  const sep = mobile ? 7 : 16;
  const cw = Math.max(10, (W - 2 * pad - 6 * colGap - 2 * sep) / 9);
  const colX = (c: number) =>
    c === OVERFLOW
      ? pad
      : c === DONE
        ? pad + cw + sep + 7 * cw + 6 * colGap + sep
        : pad + cw + sep + c * (cw + colGap);
  const colMid = (c: number) => colX(c) + cw / 2;

  // échelle verticale commune (minutes → pixels), la capacité toujours visible
  const cap = d && d.habitMinutes ? round5(d.habitMinutes) : null;
  const dayTotals = useMemo(() => (d ? d.week.map(stackMinutes) : []), [d]);
  const scaleMax = useMemo(() => {
    if (!d) return 120;
    let m = Math.max(120, ...dayTotals, stackMinutes(d.doneToday), cap ? cap * 1.5 : 0);
    if (cap) m = Math.min(m, cap * 3);
    return m;
  }, [d, dayTotals, cap]);
  const k = wellH / scaleMax;
  const minH = mobile ? 7 : 9;
  const gap = mobile ? 1.5 : 2;
  const capY = cap ? floorY - cap * k : null;

  const { blocks, hidden, queueMore, queueX0 } = useMemo(() => {
    const blocks: Block[] = [];
    const hidden: Record<number, number> = {};
    if (!d || !W) return { blocks, hidden, queueMore: 0, queueX0: 0 };
    const stack = (list: Task[], col: number, kind: Kind) => {
      let cursor = floorY;
      for (const task of list) {
        const h = Math.max(minH, taskWeight(task) * k);
        const y = cursor - h + gap / 2;
        if (y < wellTop - 0.5) {
          hidden[col] = (hidden[col] ?? 0) + 1;
          continue;
        }
        blocks.push({ task, kind, col, x: colX(col), y, w: cw, h: h - gap, color: tagColor(task) });
        cursor -= h;
      }
    };
    stack(d.overdue, OVERFLOW, 'overdue');
    d.week.forEach((list, i) => stack(list, i, 'open'));
    stack(d.doneToday, DONE, 'done');

    // la file de l’Inbox : à droite des traits qui descendent vers les premières colonnes
    const qw = mobile ? Math.min(cw * 0.85, 30) : Math.min(cw * 0.62, 38);
    const qgap = mobile ? 3 : 5;
    const x0 = mobile ? colX(0) : Math.max(colX(3), W * 0.5);
    const room = Math.max(1, Math.floor((W - pad - x0 + qgap) / (qw + qgap)));
    const shown = d.inbox.length > room ? room - 1 : d.inbox.length;
    d.inbox.slice(0, shown).forEach((task, j) => {
      const h = Math.min(queueH, Math.max(minH, taskWeight(task) * k));
      blocks.push({
        task,
        kind: 'inbox',
        col: QUEUE,
        x: x0 + j * (qw + qgap),
        y: queueBottom - h,
        w: qw,
        h,
        color: tagColor(task),
      });
    });
    return { blocks, hidden, queueMore: d.inbox.length - shown, queueX0: x0 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, W, H, k]);

  // ── zones ──
  const zones = useMemo<Zone[]>(() => {
    if (!d) return [];
    const todayOpen = d.week[0] ?? [];
    const tomorrow = d.week[1] ?? [];
    const later = d.week.slice(2).flat();
    const busiest = d.week
      .map((list, i) => ({ i, m: stackMinutes(list), n: list.length }))
      .slice(2)
      .sort((a, b) => b.m - a.m)[0];
    const saturated = cap ? dayTotals.filter((m) => m > cap).length : 0;
    const oldest = d.overdue[0];
    const capText = cap ? formatMinutes(cap) : null;
    const out: Zone[] = [
      {
        key: 'overdue',
        row: 'top',
        label: 'Retard',
        icon: AlarmClock,
        color: 'var(--bad)',
        tone: overdueTone(d),
        value: String(d.overdue.length),
        sub: oldest ? `le plus ancien : ${d.daysLate(oldest)} j` : 'aucun',
        match: (b) => b.kind === 'overdue',
        cols: [OVERFLOW],
        anchor: OVERFLOW,
        tasks: d.overdue,
        stats: [
          { label: 'Tâches', value: d.overdue.length, color: 'var(--bad)' },
          { label: 'Plus ancien', value: oldest ? `${d.daysLate(oldest)} j` : '—' },
          { label: 'Jours dus', value: d.debtDays },
        ],
        note: d.overdue.length
          ? 'La colonne de trop-plein : les plus anciens au fond, chacun avec son âge. Glisse-les sur un jour depuis Aujourd’hui ou l’Agenda.'
          : 'Rien en retard : le trop-plein est vide.',
        link: { to: '/today', label: 'reprendre les retards' },
      },
      {
        key: 'today',
        row: 'top',
        label: 'Aujourd’hui',
        icon: Sun,
        color: 'var(--hud)',
        tone: loadTone(d),
        value: String(todayOpen.length + d.overdue.length),
        sub: capText
          ? `${formatMinutes(dayTotals[0] ?? 0)} sur ${capText}`
          : `${formatMinutes(dayTotals[0] ?? 0)} dans la pile`,
        match: (b) => b.col === 0,
        cols: [0],
        anchor: 0,
        tasks: todayOpen,
        stats: [
          { label: 'Du jour', value: todayOpen.length, color: 'var(--hud)' },
          { label: 'Faites', value: d.doneToday.length },
          { label: 'Pile', value: formatMinutes(dayTotals[0] ?? 0) },
        ],
        note:
          d.habit !== null && capText ? (
            <>
              Ta capacité (la ligne pointillée) : <b className="num text-text">{capText}</b> et{' '}
              <b className="num text-text">{d.habit.toFixed(1).replace('.', ',')}</b> tâche(s)
              terminée(s) par jour en moyenne. Charge du jour, retards et faites compris :{' '}
              <b className="num text-text">{d.load}</b>.
            </>
          ) : (
            'Pas encore assez d’historique pour connaître ton rythme habituel : pas de ligne de capacité.'
          ),
        link: { to: '/today', label: 'liste du jour' },
      },
      {
        key: 'tomorrow',
        row: 'top',
        label: 'Demain',
        icon: CalendarDays,
        color: 'var(--hud)',
        tone: cap && (dayTotals[1] ?? 0) > cap ? 'warn' : tomorrow.length ? 'ok' : 'good',
        value: String(tomorrow.length),
        sub: tomorrow.length ? `${formatMinutes(dayTotals[1] ?? 0)} dans la pile` : 'libre',
        match: (b) => b.col === 1,
        cols: [1],
        anchor: 1,
        tasks: tomorrow,
        stats: [
          { label: 'Tâches', value: tomorrow.length, color: 'var(--hud)' },
          { label: 'Pile', value: formatMinutes(dayTotals[1] ?? 0) },
          { label: 'Jour', value: dayShort(dayOf(d, 1)) },
        ],
        link: { to: '/upcoming', label: 'agenda' },
      },
      {
        key: 'inbox',
        row: 'top',
        label: 'Inbox',
        icon: Inbox,
        color: 'var(--hud)',
        tone: d.inbox.length > 15 ? 'warn' : d.inbox.length ? 'ok' : 'good',
        value: String(d.inbox.length),
        sub: d.inbox[0] ? `la plus ancienne : ${d.ageDays(d.inbox[0])} j` : 'vide',
        match: (b) => b.kind === 'inbox',
        cols: [QUEUE],
        anchor: QUEUE,
        tasks: d.inbox,
        stats: [
          { label: 'Sans date', value: d.inbox.length, color: 'var(--hud)' },
          { label: 'Plus ancienne', value: d.inbox[0] ? `${d.ageDays(d.inbox[0])} j` : '—' },
          { label: 'Pile', value: formatMinutes(stackMinutes(d.inbox)) },
        ],
        note: 'La file d’attente au-dessus du puits : la plus ancienne est la prochaine pièce à lâcher dans un jour.',
        link: { to: '/inbox', label: 'planifier l’Inbox' },
      },
      {
        key: 'week',
        row: 'bottom',
        label: 'Semaine',
        icon: CalendarRange,
        color: 'var(--hud)',
        tone: saturated ? 'warn' : 'ok',
        value: String(later.length),
        sub:
          busiest && busiest.n
            ? `pic ${dayShort(dayOf(d, busiest.i))} (${formatMinutes(busiest.m)})`
            : 'rien de prévu',
        match: (b) => b.col >= 2 && b.col <= 6,
        cols: [2, 3, 4, 5, 6],
        anchor: busiest && busiest.n ? busiest.i : 4,
        tasks: later,
        stats: [
          { label: 'J+2 à J+6', value: later.length, color: 'var(--hud)' },
          {
            label: 'Saturés',
            value: cap ? `${saturated} j` : '—',
            color: saturated ? 'var(--warn)' : undefined,
          },
          {
            label: 'Jour chargé',
            value: busiest && busiest.n ? dayShort(dayOf(d, busiest.i)) : '—',
          },
        ],
        note: `Une colonne par jour, le week-end hachuré. Chaque bloc a la hauteur de sa durée (${DEFAULT_MINUTES} min sans durée) ; ce qui dépasse la ligne de capacité sature la journée.`,
        link: { to: '/upcoming', label: 'agenda' },
      },
      {
        key: 'done',
        row: 'bottom',
        label: 'Fait',
        icon: CheckCheck,
        color: 'var(--c-done)',
        tone: d.doneToday.length ? 'good' : 'ok',
        value: String(d.doneToday.length),
        sub: `${d.history.slice(-7).reduce((n, x) => n + x.count, 0)} sur 7 jours`,
        match: (b) => b.kind === 'done',
        cols: [DONE],
        anchor: DONE,
        tasks: d.doneToday,
        stats: [
          { label: 'Aujourd’hui', value: d.doneToday.length, color: 'var(--c-done)' },
          { label: '7 jours', value: d.history.slice(-7).reduce((n, x) => n + x.count, 0) },
          {
            label: 'Habitude / j',
            value: d.habit === null ? '—' : d.habit.toFixed(1).replace('.', ','),
          },
        ],
        note: 'Le bac de droite : ce qui est déjà coché aujourd’hui, éteint.',
        link: { to: '/today', label: 'bilan du jour' },
      },
    ];

    // les deux tags les plus présents (retards et semaine)
    const pool = [...d.overdue, ...d.week.flat()];
    const counts = new Map<string, { tag: Tag; n: number }>();
    for (const t of pool) {
      for (const tag of t.tags)
        counts.set(tag.slug, { tag, n: (counts.get(tag.slug)?.n ?? 0) + 1 });
    }
    const known = (slug: string) => tags.find((t) => t.slug === slug);
    for (const { tag, n } of [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 2)) {
      const list = pool.filter((t) => t.tags.some((x) => x.slug === tag.slug));
      const has = (t: Task) => t.tags.some((x) => x.slug === tag.slug);
      const perCol = [OVERFLOW, 0, 1, 2, 3, 4, 5, 6].map((c) => ({
        c,
        m: stackMinutes((c === OVERFLOW ? d.overdue : (d.week[c] ?? [])).filter(has)),
      }));
      const color = known(tag.slug)?.color ?? tag.color;
      out.push({
        key: `tag:${tag.slug}`,
        row: 'bottom',
        label: tag.name,
        icon: Hash,
        color,
        tone: list.some((t) => t.dueDate! < d.today) ? 'warn' : 'ok',
        value: String(n),
        sub: `${formatMinutes(stackMinutes(list))} sur 7 j`,
        match: (b) => b.kind !== 'done' && b.kind !== 'inbox' && has(b.task),
        cols: perCol.filter((x) => x.m > 0).map((x) => x.c),
        anchor: [...perCol].sort((a, b) => b.m - a.m)[0]!.c,
        tasks: list,
        stats: [
          { label: 'Sur 7 jours', value: n, color },
          { label: 'En retard', value: list.filter((t) => t.dueDate! < d.today).length },
          { label: 'En cours', value: known(tag.slug)?.openTasks ?? '—' },
        ],
        note: 'Un des tags les plus présents cette semaine : ses blocs s’allument dans le puits.',
        link: { to: `/tags/${tag.slug}`, label: `tâches #${tag.name}` },
      });
    }
    return out;
  }, [d, tags, dayTotals, cap]);

  // ── survol, sélection au clic, et ouverture depuis l’extérieur (« En bref ») ──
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
  const picked = activeKey?.startsWith('task:')
    ? (blocks.find((b) => `task:${b.task.id}` === activeKey) ?? null)
    : null;

  // ── étiquettes (ordinateur) : une rangée en haut, une en bas, rangées dans l’ordre des colonnes visées ──
  const anchorX = (c: number) =>
    c === QUEUE ? queueX0 + Math.min(60, Math.max(0, W - pad - queueX0) / 2) : colMid(c);
  const anchorY = (z: Zone) => {
    if (z.row === 'bottom') return floorY + labelsH + 2;
    if (z.anchor === QUEUE) return queueTop - 3;
    return wellTop - 4;
  };
  const layout = useMemo(() => {
    const place = (row: 'top' | 'bottom') => {
      const list = zones
        .filter((z) => z.row === row)
        .sort((a, b) => anchorX(a.anchor) - anchorX(b.anchor));
      const tw = Math.min(170, (W - 2 * pad - 3 * 10) / 4);
      const step = list.length > 1 ? (W - 2 * pad - tw) / (list.length - 1) : 0;
      return list.map((z, j) => ({
        z,
        x: list.length > 1 ? pad + j * step : (W - tw) / 2,
        y: row === 'top' ? TOP_Y : bottomY,
        w: tw,
      }));
    };
    return [...place('top'), ...place('bottom')];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zones, W, H, queueX0]);
  const lineOf = (p: (typeof layout)[number]) => {
    const tc = p.x + p.w / 2;
    const ax = anchorX(p.z.anchor);
    const ay = anchorY(p.z);
    const y0 = p.z.row === 'top' ? p.y + TAG_H : p.y;
    const y1 = y0 + (p.z.row === 'top' ? 7 : -6);
    return { points: `${tc},${y0} ${tc},${y1} ${ax},${ay}`, dot: [ax, ay] as [number, number] };
  };

  const dim = (b: Block) => {
    if (picked) return picked === b ? 1 : 0.2;
    if (!lit) return b.kind === 'done' ? 0.75 : 0.95;
    return lit.match(b) ? 1 : 0.14;
  };
  const colOn = (c: number) => !!lit && lit.cols.includes(c);

  const popStyle = (z: Zone): CSSProperties => {
    const p = layout.find((x) => x.z.key === z.key);
    if (mobile || !p) return {};
    const left = Math.max(8, Math.min(p.x, W - POP_W - 8));
    return z.row === 'top'
      ? { left, width: POP_W, top: TOP_Y + TAG_H + 6 }
      : { left, width: POP_W, bottom: H - bottomY + 6 };
  };
  const blockPopStyle = (b: Block): CSSProperties => {
    if (mobile) return {};
    const right = b.x + b.w + 10;
    const left = right + POP_W < W - 8 ? right : Math.max(8, b.x - POP_W - 10);
    const top = Math.max(8, Math.min(b.y - 20, H - 230));
    return { left, width: POP_W, top };
  };

  const tagButton = (z: Zone, place?: { x: number; y: number; w: number }) => {
    const on = lit?.key === z.key;
    return (
      <button
        key={z.key}
        type="button"
        aria-expanded={activeKey === z.key}
        onMouseEnter={() => setHover(z.key)}
        onMouseLeave={() => setHover(null)}
        onFocus={() => setHover(z.key)}
        onBlur={() => setHover(null)}
        onClick={() => setPinned((key) => (key === z.key ? null : z.key))}
        className={cx(
          'hud-tag rounded-md px-2.5 py-1.5 text-left transition-opacity duration-300',
          active && active.key !== z.key && 'opacity-25',
          place ? 'absolute z-10' : 'w-full',
        )}
        style={{
          ...(place ? { left: place.x, top: place.y, width: place.w, height: TAG_H } : {}),
          ['--c' as string]: z.color,
        }}
        data-on={on}
      >
        <div className="flex items-center gap-1.5">
          <z.icon size={12} style={{ color: z.color }} className="shrink-0" />
          <span
            className="label truncate !text-[9px] !tracking-[0.12em]"
            style={{ color: z.color }}
          >
            {z.label}
          </span>
          <span className="ml-auto">
            <StatusDot tone={z.tone} size={6} />
          </span>
        </div>
        <div className="num truncate text-[17px] font-semibold leading-tight">{z.value}</div>
        {z.sub && <div className="truncate text-[10.5px] text-muted">{z.sub}</div>}
      </button>
    );
  };

  const fs = mobile ? 7.5 : 9.5;
  const todayLeft = d ? d.overdue.length + (d.week[0]?.length ?? 0) : 0;
  const capLabel = cap
    ? `capacité ≈ ${formatMinutes(cap)} / j`
    : 'capacité inconnue : historique trop court';
  const nextPiece = blocks.find((b) => b.kind === 'inbox') ?? null;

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
        <ScanBackdrop label="Pile de la semaine" />
        <div
          className={cx(
            'num pointer-events-none absolute right-4 top-3 z-10 text-[10px] tracking-wide',
            cap ? 'text-hud/80' : 'text-faint',
          )}
        >
          {mobile ? (cap ? `cap. ${formatMinutes(cap)}/j` : '') : capLabel}
        </div>

        {W > 0 && d && (
          <svg
            className="absolute inset-0 h-full w-full overflow-visible"
            role="img"
            aria-label={`${todayLeft} tâche(s) à faire aujourd’hui dont ${d.overdue.length} en retard, ${d.week.slice(1).flat().length} dans les six jours, ${d.inbox.length} sans date, ${d.doneToday.length} faite(s) aujourd’hui`}
          >
            <defs>
              <pattern
                id="stack-hatch"
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line x1="0" y1="0" x2="0" y2="6" stroke="var(--line)" strokeWidth="1" />
              </pattern>
              <linearGradient id="stack-overflow" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="var(--bad)" stopOpacity={0.22} />
                <stop offset="100%" stopColor="var(--bad)" stopOpacity={0.02} />
              </linearGradient>
            </defs>

            {/* ── colonnes du puits ── */}
            {[OVERFLOW, 0, 1, 2, 3, 4, 5, 6, DONE].map((c) => {
              const x = colX(c);
              const date = c >= 0 && c <= 6 ? dayOf(d, c) : null;
              const weekend = date ? isWeekend(date) : false;
              const on = colOn(c);
              const total = date ? (dayTotals[c] ?? 0) : 0;
              const sat = !!cap && !!date && total > cap;
              const stroke =
                c === OVERFLOW
                  ? 'var(--bad)'
                  : c === DONE
                    ? 'var(--c-done)'
                    : sat
                      ? 'var(--warn)'
                      : c === 0
                        ? 'var(--hud)'
                        : 'var(--line)';
              return (
                <g key={c}>
                  <rect
                    x={x}
                    y={wellTop}
                    width={cw}
                    height={floorY - wellTop}
                    rx={3}
                    fill={c === OVERFLOW ? 'url(#stack-overflow)' : 'var(--panel-2)'}
                    fillOpacity={c === OVERFLOW ? 1 : 0.35}
                  />
                  {weekend && (
                    <rect
                      x={x}
                      y={wellTop}
                      width={cw}
                      height={floorY - wellTop}
                      rx={3}
                      fill="url(#stack-hatch)"
                      opacity={0.55}
                    />
                  )}
                  <rect
                    x={x}
                    y={wellTop}
                    width={cw}
                    height={floorY - wellTop}
                    rx={3}
                    fill="none"
                    stroke={on ? (lit?.color ?? stroke) : stroke}
                    strokeWidth={on ? 1.5 : 1}
                    strokeDasharray={weekend || c === DONE ? '3 3' : undefined}
                    opacity={on ? 1 : c === OVERFLOW || c === 0 || sat ? 0.6 : 0.8}
                    style={{
                      transition: 'opacity .3s',
                      filter: on ? `drop-shadow(0 0 5px ${lit?.color ?? stroke})` : undefined,
                    }}
                  />
                  {/* débordement : la part de la pile au-dessus de la capacité */}
                  {sat && capY !== null && (
                    <rect
                      x={x + 1}
                      y={Math.max(wellTop, floorY - total * k)}
                      width={cw - 2}
                      height={Math.max(0, capY - Math.max(wellTop, floorY - total * k))}
                      fill="var(--warn)"
                      opacity={0.1}
                    />
                  )}
                  {/* libellés sous le plancher */}
                  <ColLabel
                    x={x + cw / 2}
                    y={floorY + (mobile ? 11 : 13)}
                    mobile={mobile}
                    c={c}
                    date={date}
                    d={d}
                    total={total}
                    sat={sat}
                    weekend={weekend}
                  />
                  {/* ce qui ne tient plus dans le puits */}
                  {hidden[c] ? (
                    <text
                      x={x + cw / 2}
                      y={wellTop - 4}
                      textAnchor="middle"
                      className="num"
                      fontSize={fs}
                      fill={c === OVERFLOW || sat ? 'var(--bad)' : 'var(--muted)'}
                    >
                      +{hidden[c]} ▴
                    </text>
                  ) : sat && !mobile ? (
                    <text
                      x={x + cw / 2}
                      y={Math.max(wellTop + 9, floorY - total * k - 5)}
                      textAnchor="middle"
                      className="num"
                      fontSize={9}
                      fill="var(--warn)"
                    >
                      +{formatMinutes(Math.round(total - cap!))}
                    </text>
                  ) : null}
                </g>
              );
            })}

            {/* plancher */}
            <line
              x1={pad - 4}
              y1={floorY + 1.5}
              x2={W - pad + 4}
              y2={floorY + 1.5}
              stroke="var(--hud)"
              strokeWidth={1.2}
              opacity={0.6}
              style={{ filter: 'drop-shadow(0 0 4px var(--hud))' }}
            />

            {/* file de l’Inbox : un rail, la prochaine pièce, et sa chute vers le puits */}
            <g opacity={lit && lit.key !== 'inbox' && !picked ? 0.35 : 1}>
              <text
                x={mobile ? pad : W - pad}
                y={mobile ? queueBottom - 2 : queueBottom + 14}
                textAnchor={mobile ? 'start' : 'end'}
                className="label"
                style={{ fontSize: mobile ? 8 : 9 }}
                fill="var(--hud)"
              >
                {mobile ? 'inbox' : 'file d’attente inbox'}
              </text>
              <line
                x1={queueX0 - 4}
                y1={queueBottom + 2.5}
                x2={W - pad}
                y2={queueBottom + 2.5}
                stroke="var(--hud)"
                strokeWidth={1}
                strokeDasharray="2 4"
                opacity={colOn(QUEUE) ? 0.9 : 0.45}
              />
              {!d.inbox.length && (
                <text
                  x={queueX0}
                  y={queueBottom - 4}
                  className="num"
                  fontSize={fs}
                  fill="var(--faint)"
                >
                  vide
                </text>
              )}
              {queueMore > 0 && (
                <text
                  x={W - pad}
                  y={queueBottom - 4}
                  textAnchor="end"
                  className="num"
                  fontSize={fs}
                  fill="var(--muted)"
                >
                  +{queueMore}
                </text>
              )}
              {nextPiece && (
                <line
                  x1={nextPiece.x + nextPiece.w / 2}
                  y1={queueBottom + 5}
                  x2={nextPiece.x + nextPiece.w / 2}
                  y2={wellTop - (mobile ? 3 : 12)}
                  stroke="var(--hud)"
                  strokeWidth={1}
                  strokeDasharray="2 3"
                  className="dash"
                  opacity={0.55}
                />
              )}
            </g>

            {/* ligne de capacité */}
            {capY !== null && capY > wellTop && (
              <g className="pointer-events-none">
                <line
                  x1={colX(0) - 4}
                  y1={capY}
                  x2={colX(6) + cw + 4}
                  y2={capY}
                  stroke="var(--hud)"
                  strokeWidth={1.2}
                  strokeDasharray="6 4"
                  opacity={0.85}
                  style={{ filter: 'drop-shadow(0 0 3px var(--hud))' }}
                />
                {!mobile && (
                  <text
                    x={colX(6) + cw + 6}
                    y={capY + 3}
                    className="num"
                    fontSize={8.5}
                    fill="var(--hud)"
                  >
                    cap.
                  </text>
                )}
              </g>
            )}

            {/* traits vers les étiquettes */}
            {!mobile &&
              layout.map((p) => {
                const on = lit?.key === p.z.key;
                const l = lineOf(p);
                return (
                  <polyline
                    key={p.z.key}
                    points={l.points}
                    fill="none"
                    stroke={p.z.color}
                    strokeWidth={on ? 1.4 : 1}
                    strokeDasharray={on ? '4 4' : undefined}
                    className={cx('pointer-events-none', on && 'dash')}
                    opacity={on ? 1 : lit ? 0.15 : 0.45}
                  />
                );
              })}

            {/* blocs */}
            {blocks.map((b) => {
              const o = dim(b);
              const on = (lit && lit.match(b)) || picked === b;
              const label = blockLabel(b, d, mobile, fs);
              return (
                <g
                  key={`${b.kind}:${b.task.id}`}
                  opacity={o}
                  className={cx(b === nextPiece && 'stack-next')}
                  style={{ transition: 'opacity .3s', cursor: 'pointer' }}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setPinned((key) => (key === `task:${b.task.id}` ? null : `task:${b.task.id}`));
                  }}
                >
                  <title>{`${b.task.title}${b.task.dueDate ? ` · ${dayShort(b.task.dueDate)}` : ' · sans date'}${b.task.duration ? ` · ${formatDuration(b.task.duration)}` : ''}`}</title>
                  <rect
                    x={b.x + 1}
                    y={b.y}
                    width={b.w - 2}
                    height={b.h}
                    rx={2}
                    fill={b.kind === 'done' ? 'transparent' : b.color}
                    fillOpacity={b.kind === 'done' ? 0 : on ? 0.42 : 0.28}
                    stroke={b.kind === 'overdue' ? 'var(--bad)' : b.color}
                    strokeWidth={b.kind === 'done' ? 1 : 1.1}
                    strokeDasharray={b.kind === 'done' ? '3 2' : undefined}
                    strokeOpacity={b.kind === 'done' ? 0.75 : 0.95}
                    style={{
                      filter: on ? `drop-shadow(0 0 5px ${b.color})` : undefined,
                    }}
                  />
                  {b.kind !== 'done' && (
                    <rect x={b.x + 1} y={b.y} width={2.5} height={b.h} rx={1} fill={b.color} />
                  )}
                  {label && (
                    <text
                      x={b.kind === 'overdue' ? b.x + b.w / 2 + 1 : b.x + 6.5}
                      y={b.y + b.h / 2 + 0.5}
                      textAnchor={b.kind === 'overdue' ? 'middle' : 'start'}
                      dominantBaseline="middle"
                      className={b.kind === 'overdue' ? 'num' : undefined}
                      fontSize={fs}
                      fill={
                        b.kind === 'done'
                          ? 'var(--muted)'
                          : b.kind === 'overdue'
                            ? 'var(--text)'
                            : 'var(--text)'
                      }
                      opacity={b.kind === 'done' ? 0.8 : 0.9}
                      pointerEvents="none"
                    >
                      {label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* points d’arrivée des traits */}
            {!mobile &&
              layout.map((p) => {
                const on = lit?.key === p.z.key;
                const { dot } = lineOf(p);
                return (
                  <g
                    key={p.z.key}
                    style={{ color: p.z.color }}
                    opacity={on ? 1 : lit ? 0.15 : 0.6}
                    className="pointer-events-none"
                  >
                    <circle
                      cx={dot[0]}
                      cy={dot[1]}
                      r={on ? 6 : 4.5}
                      fill="currentColor"
                      className="ping"
                      opacity={0.45}
                    />
                    <circle cx={dot[0]} cy={dot[1]} r={on ? 3 : 2.2} fill="currentColor" />
                  </g>
                );
              })}
          </svg>
        )}

        {!mobile && layout.map((p) => tagButton(p.z, p))}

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
        {!mobile && picked && (
          <HudPop
            key={picked.task.id}
            title={blockTitle(picked)}
            color={picked.color}
            tone={picked.kind === 'overdue' ? 'bad' : picked.kind === 'done' ? 'good' : undefined}
            word={
              picked.kind === 'overdue' ? 'En retard' : picked.kind === 'done' ? 'Faite' : undefined
            }
            onClose={() => setPinned(null)}
            className="absolute"
            style={blockPopStyle(picked)}
          >
            <BlockBody b={picked} d={d} />
          </HudPop>
        )}
      </div>

      {mobile && (
        <div className="space-y-2 p-3 pt-0">
          <div className="grid grid-cols-2 gap-2">{zones.map((z) => tagButton(z))}</div>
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
          {picked && (
            <HudPop
              key={picked.task.id}
              title={blockTitle(picked)}
              color={picked.color}
              tone={picked.kind === 'overdue' ? 'bad' : picked.kind === 'done' ? 'good' : undefined}
              word={
                picked.kind === 'overdue'
                  ? 'En retard'
                  : picked.kind === 'done'
                    ? 'Faite'
                    : undefined
              }
              onClose={() => setPinned(null)}
              className="relative w-full max-w-none"
            >
              <BlockBody b={picked} d={d} />
            </HudPop>
          )}
        </div>
      )}
    </div>
  );
}

/** Libellé d’une colonne, sous le plancher : le jour, puis la charge (ou le nombre). */
function ColLabel({
  x,
  y,
  mobile,
  c,
  date,
  d,
  total,
  sat,
  weekend,
}: {
  x: number;
  y: number;
  mobile: boolean;
  c: number;
  date: string | null;
  d: ControlData;
  total: number;
  sat: boolean;
  weekend: boolean;
}) {
  const fs = mobile ? 8.5 : 10;
  let top: string;
  let bottom: string;
  let color: string;
  if (c === OVERFLOW) {
    top = mobile ? 'ret.' : 'retard';
    bottom = String(d.overdue.length);
    color = 'var(--bad)';
  } else if (c === DONE) {
    top = 'fait';
    bottom = String(d.doneToday.length);
    color = 'var(--c-done)';
  } else {
    const name =
      c === 0 ? 'auj.' : c === 1 ? 'dem.' : format(fromDateOnly(date!), 'EEE', { locale: fr });
    top = mobile ? name : c <= 1 ? name : `${name} ${format(fromDateOnly(date!), 'd')}`;
    bottom = mobile ? format(fromDateOnly(date!), 'd') : total ? formatMinutes(total) : '—';
    color = c === 0 ? 'var(--hud)' : weekend ? 'var(--faint)' : 'var(--muted)';
  }
  return (
    <g pointerEvents="none">
      <text x={x} y={y} textAnchor="middle" className="num" fontSize={fs} fill={color}>
        {top}
      </text>
      <text
        x={x}
        y={y + fs + 3}
        textAnchor="middle"
        className="num"
        fontSize={fs - 0.5}
        fill={sat ? 'var(--warn)' : 'var(--faint)'}
      >
        {bottom}
      </text>
    </g>
  );
}

const dayOf = (d: ControlData, i: number) => {
  const base = fromDateOnly(d.today);
  base.setDate(base.getDate() + i);
  return format(base, 'yyyy-MM-dd');
};

/** Texte d’un bloc : l’âge pour un retard, sinon le titre s’il a la place. */
function blockLabel(b: Block, d: ControlData, mobile: boolean, fs: number): string {
  if (b.h < fs + 3) return '';
  if (b.kind === 'overdue') return mobile ? `${d.daysLate(b.task)}j` : `${d.daysLate(b.task)} j`;
  if (mobile || b.w < 34) return '';
  return fit(b.task.title, b.w - 10, fs);
}

const blockTitle = (b: Block) =>
  b.kind === 'overdue'
    ? 'Tâche en retard'
    : b.kind === 'done'
      ? 'Faite aujourd’hui'
      : b.kind === 'inbox'
        ? 'Dans l’Inbox'
        : b.col === 0
          ? 'Pour aujourd’hui'
          : `Pour ${dayShort(b.task.dueDate!)}`;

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

function BlockBody({ b, d }: { b: Block; d: ControlData | null }) {
  const toggle = useToggleTask();
  const t = b.task;
  const done = t.completedAt !== null;
  return (
    <>
      <p className={cx('text-sm font-medium leading-snug', done && 'text-muted line-through')}>
        {t.title}
      </p>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-muted">
        <span className={cx('num', b.kind === 'overdue' && 'text-bad')}>
          {t.dueDate
            ? b.kind === 'overdue' && d
              ? `${dayShort(t.dueDate)} · ${d.daysLate(t)} j de retard`
              : dayShort(t.dueDate)
            : 'sans date'}
        </span>
        <span className="num">
          {t.duration ? formatDuration(t.duration) : `sans durée (${DEFAULT_MINUTES} min)`}
        </span>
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
