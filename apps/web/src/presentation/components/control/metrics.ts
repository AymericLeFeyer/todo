import {
  addDays,
  byPosition,
  diffInDays,
  estimatedMinutes,
  toDateOnly,
  type DateOnly,
  type Task,
} from '@todo/core';
import type { HudTone } from 'vibe-design';

/** Fenêtre d’historique lue pour les indices (jours, aujourd’hui compris). */
export const HISTORY_DAYS = 30;
/** Jours d’avant aujourd’hui qui font « l’habitude » de complétion. */
export const HABIT_DAYS = 28;
/** Points perdus par jour de retard d’une tâche, et plafond de jours comptés par tâche. */
export const DEBT_POINTS = 4;
export const DEBT_CAP_DAYS = 10;
/** Poids d’une tâche sans durée estimée dans la pile de la semaine (minutes). */
export const DEFAULT_MINUTES = 15;

/** Poids d’une tâche dans la pile : sa durée estimée, ou DEFAULT_MINUTES sans durée. */
export const taskWeight = (task: Task) => task.duration ?? DEFAULT_MINUTES;
export const stackMinutes = (tasks: readonly Task[]) =>
  tasks.reduce((n, t) => n + taskWeight(t), 0);

/** Jour (local) où une tâche a été terminée. */
export const completedDay = (task: Task): DateOnly | null =>
  task.completedAt ? toDateOnly(new Date(task.completedAt)) : null;

export interface ControlData {
  today: DateOnly;
  /** Ouvertes, échéance passée : la plus ancienne d’abord. */
  overdue: Task[];
  /** `week[0]` = aujourd’hui, `week[6]` = dans six jours (ouvertes). */
  week: Task[][];
  inbox: Task[];
  /** Terminées aujourd’hui (le bilan du jour). */
  doneToday: Task[];
  /** Complétions par jour, du plus ancien à aujourd’hui (HISTORY_DAYS jours). */
  history: { date: DateOnly; count: number }[];
  /** Complétions moyennes par jour sur les HABIT_DAYS jours d’avant ; null sans historique. */
  habit: number | null;
  /** Même habitude en minutes (poids de la pile) : la capacité d’une journée ; null sans historique. */
  habitMinutes: number | null;
  /** Charge du jour : à faire aujourd’hui (retards compris) + déjà fait. */
  load: number;
  minutesToday: number;
  /** Ponctualité : tâches datées terminées sur la fenêtre, et celles faites à temps. */
  punctual: { onTime: number; dated: number };
  /** Jours avec au moins une complétion sur les 14 derniers. */
  activeDays14: number;
  /** Jours de retard comptés (plafonnés par tâche) et score d’ardoise. */
  debtDays: number;
  daysLate: (task: Task) => number;
  /** Âge d’une tâche en jours (depuis sa création). */
  ageDays: (task: Task) => number;
}

export function buildControl(open: Task[], done: Task[], todayDate: DateOnly): ControlData {
  const daysLate = (task: Task) =>
    task.dueDate && task.dueDate < todayDate ? diffInDays(task.dueDate, todayDate) : 0;

  const overdue = open
    .filter((t) => t.dueDate !== null && t.dueDate < todayDate)
    .sort((a, b) =>
      a.dueDate! < b.dueDate! ? -1 : a.dueDate! > b.dueDate! ? 1 : byPosition(a, b),
    );
  const week = Array.from({ length: 7 }, (_, i) =>
    open.filter((t) => t.dueDate === addDays(todayDate, i)).sort(byPosition),
  );
  const inbox = open
    .filter((t) => t.dueDate === null)
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));

  const byDay = new Map<DateOnly, number>();
  const minutesByDay = new Map<DateOnly, number>();
  for (const task of done) {
    const day = completedDay(task);
    if (!day) continue;
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
    minutesByDay.set(day, (minutesByDay.get(day) ?? 0) + taskWeight(task));
  }
  const history = Array.from({ length: HISTORY_DAYS }, (_, i) => {
    const date = addDays(todayDate, i - HISTORY_DAYS + 1);
    return { date, count: byDay.get(date) ?? 0 };
  });
  const doneToday = done.filter((t) => completedDay(t) === todayDate);

  // L’habitude ne compte qu’à partir du premier jour où quelque chose a été terminé :
  // une instance neuve n’a pas 28 jours de zéros derrière elle.
  const past = history.slice(-HABIT_DAYS - 1, -1);
  const firstActive = past.findIndex((d) => d.count > 0);
  const habitDays = firstActive < 0 ? [] : past.slice(firstActive);
  const habit =
    habitDays.length >= 3 ? habitDays.reduce((n, d) => n + d.count, 0) / habitDays.length : null;
  const habitMinutes =
    habitDays.length >= 3
      ? habitDays.reduce((n, d) => n + (minutesByDay.get(d.date) ?? 0), 0) / habitDays.length
      : null;

  let onTime = 0;
  let dated = 0;
  for (const task of done) {
    const day = completedDay(task);
    if (!task.dueDate || !day) continue;
    dated += 1;
    if (day <= task.dueDate) onTime += 1;
  }

  const todayOpen = [...overdue, ...(week[0] ?? [])];
  return {
    today: todayDate,
    overdue,
    week,
    inbox,
    doneToday,
    history,
    habit,
    habitMinutes,
    load: todayOpen.length + doneToday.length,
    minutesToday: estimatedMinutes(todayOpen),
    punctual: { onTime, dated },
    activeDays14: history.slice(-14).filter((d) => d.count > 0).length,
    debtDays: overdue.reduce((n, t) => n + Math.min(daysLate(t), DEBT_CAP_DAYS), 0),
    daysLate,
    ageDays: (task) => Math.max(0, diffInDays(toDateOnly(new Date(task.createdAt)), todayDate)),
  };
}

/** Indices de 0 à 100. */
export const punctualityScore = (d: ControlData) =>
  d.punctual.dated ? Math.round((d.punctual.onTime / d.punctual.dated) * 100) : null;
export const balanceScore = (d: ControlData) =>
  d.habit === null ? null : d.load <= d.habit ? 100 : Math.round((100 * d.habit) / d.load);
export const slateScore = (d: ControlData) => Math.max(0, 100 - d.debtDays * DEBT_POINTS);

/** État des retards : rien = vert, un ou deux récents = jaune, sinon rouge. */
export function overdueTone(d: ControlData): HudTone {
  if (!d.overdue.length) return 'good';
  const oldest = d.daysLate(d.overdue[0]!);
  return d.overdue.length >= 3 || oldest > 7 ? 'bad' : 'warn';
}

/** Charge du jour par rapport à l’habitude : 1,5 × l’habitude ou plus = à surveiller. */
export function loadTone(d: ControlData): HudTone {
  const left = d.overdue.length + (d.week[0]?.length ?? 0);
  if (d.load === 0) return 'good';
  if (left === 0) return 'good';
  if (d.habit !== null && d.load >= Math.max(3, d.habit * 1.5)) return 'warn';
  return 'ok';
}

/** « 1 h 30 », « 45 min ». */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}

export const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;
