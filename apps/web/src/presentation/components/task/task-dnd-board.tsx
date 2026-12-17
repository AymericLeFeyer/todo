import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  TouchSensor,
  closestCenter,
  getFirstCollision,
  pointerWithin,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type PointerSensorOptions,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { positionForIndex, type DateOnly, type Task } from '@todo/core';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { TaskItem } from './task-item';

/**
 * Capteur souris/stylet branché sur les événements pointeur, pas sur
 * `mousedown`/`mouseup` : certains navigateurs n’émettent pas le `mouseup` de
 * compatibilité au relâchement (seul `pointerup` arrive), et le `MouseSensor`
 * de dnd-kit restait alors bloqué en plein glisser — on saisissait la tâche
 * sans jamais pouvoir la déposer. Le tactile est écarté ici : il garde son
 * propre capteur à appui long.
 */
class MousePointerSensor extends PointerSensor {
  static override activators = [
    {
      eventName: 'onPointerDown' as const,
      handler: (
        { nativeEvent: event }: ReactPointerEvent,
        { onActivation }: PointerSensorOptions,
      ) => {
        if (event.pointerType === 'touch' || !event.isPrimary || event.button !== 0) return false;
        onActivation?.({ event });
        return true;
      },
    },
  ];
}

export const DAY_DROPPABLE_PREFIX = 'day:';
export const OVERDUE_CONTAINER_ID = 'overdue';

export const dayContainerId = (date: DateOnly) => `${DAY_DROPPABLE_PREFIX}${date}`;

export interface BoardContainer {
  id: string;
  /** Jour que reçoivent les tâches déposées ici ; `null` = zone non déposable (le retard). */
  date: DateOnly | null;
  tasks: Task[];
}

export interface TaskMove {
  id: string;
  dueDate: DateOnly;
  position: number;
}

export interface TaskDndBoardProps {
  containers: BoardContainer[];
  onMove: (move: TaskMove) => void;
  /** Reçoit les listes à afficher — elles bougent en direct pendant le glisser. */
  children: (lists: Record<string, Task[]>) => ReactNode;
}

/**
 * Glisser-déposer de tâches entre plusieurs listes (retard, jours…).
 *
 * Le déplacement se fait sur une copie locale des listes, mise à jour pendant
 * le survol (`onDragOver`) : la tâche change de liste en direct et les autres
 * s’écartent pour lui faire de la place, comme le ferait une liste unique.
 * Au dépôt, on ne calcule qu’une position et on envoie un seul déplacement.
 */
export function TaskDndBoard({ containers, onMove, children }: TaskDndBoardProps) {
  const [draft, setDraft] = useState<Record<string, Task[]> | null>(null);
  const [active, setActive] = useState<Task | null>(null);
  const origin = useRef<{ containerId: string; index: number } | null>(null);

  const sensors = useSensors(
    // Souris : démarrage sur un léger déplacement, sans délai — un délai
    // partagé avec le tactile annulerait un glisser rapide dès que le
    // curseur dépasse la tolérance avant la fin du délai.
    useSensor(MousePointerSensor, { activationConstraint: { distance: 4 } }),
    // Tactile : appui long avant de saisir, sans quoi le moindre défilement
    // au pouce arracherait une tâche au lieu de faire défiler la liste.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const base = useMemo(
    () => Object.fromEntries(containers.map((c) => [c.id, c.tasks])) as Record<string, Task[]>,
    [containers],
  );
  const dateOf = useMemo(() => new Map(containers.map((c) => [c.id, c.date])), [containers]);
  const lists = draft ?? base;

  // Après un dépôt, le brouillon (déjà dans l’ordre final) reste affiché
  // jusqu’à ce que le cache reflète le déplacement ; le filet de sécurité
  // évite qu’il ne reste collé si rien ne change.
  const settling = useRef(false);
  const signature = useMemo(
    () =>
      containers
        .map((c) => c.tasks.map((t) => `${t.id}:${t.dueDate}:${t.position}`).join(','))
        .join('|'),
    [containers],
  );
  useEffect(() => {
    if (!settling.current) return;
    settling.current = false;
    setDraft(null);
  }, [signature]);

  const findContainer = (source: Record<string, Task[]>, id: UniqueIdentifier) => {
    if (id in source) return String(id);
    return Object.keys(source).find((key) => source[key]?.some((task) => task.id === id));
  };

  /**
   * Collision en deux temps : le pointeur décide du conteneur visé, puis la
   * tâche la plus proche de son centre à l’intérieur donne l’index. Sans cela,
   * le centre d’une longue journée battait celui de ses propres tâches.
   */
  const collisionDetection = useCallback<CollisionDetection>(
    (args) => {
      const pointerHits = pointerWithin(args);
      const hits = pointerHits.length > 0 ? pointerHits : rectIntersection(args);
      let overId = getFirstCollision(hits, 'id');

      if (overId !== null && overId !== undefined) {
        const items = lists[String(overId)];
        if (items && items.length > 0) {
          const inner = closestCenter({
            ...args,
            droppableContainers: args.droppableContainers.filter((container) =>
              items.some((task) => task.id === container.id),
            ),
          });
          overId = inner[0]?.id ?? overId;
        }
        return [{ id: overId }];
      }
      return [];
    },
    [lists],
  );

  const handleDragStart = (event: DragStartEvent) => {
    const containerId = findContainer(base, event.active.id);
    if (!containerId) return;
    const index = base[containerId]?.findIndex((task) => task.id === event.active.id) ?? -1;
    origin.current = { containerId, index };
    setDraft(base);
    setActive(base[containerId]?.[index] ?? null);
  };

  const handleDragOver = ({ active: dragged, over }: DragOverEvent) => {
    if (!over) return;

    setDraft((previous) => {
      if (!previous) return previous;
      const from = findContainer(previous, dragged.id);
      const to = findContainer(previous, over.id);
      // Le retard se vide au glisser mais ne reçoit rien : il n’a pas de date.
      if (!from || !to || from === to || !dateOf.get(to)) return previous;

      const fromItems = previous[from] ?? [];
      const toItems = previous[to] ?? [];
      const moved = fromItems.find((task) => task.id === dragged.id);
      if (!moved) return previous;

      let index = toItems.length;
      if (!(over.id in previous)) {
        const overIndex = toItems.findIndex((task) => task.id === over.id);
        const translated = dragged.rect.current.translated;
        const below = translated !== null && translated.top > over.rect.top + over.rect.height / 2;
        index = overIndex + (below ? 1 : 0);
      }

      return {
        ...previous,
        [from]: fromItems.filter((task) => task.id !== dragged.id),
        [to]: [...toItems.slice(0, index), moved, ...toItems.slice(index)],
      };
    });
  };

  const finish = () => {
    setActive(null);
    origin.current = null;
  };

  const handleDragEnd = ({ active: dragged, over }: DragEndEvent) => {
    const start = origin.current;
    const current = draft;
    const task = active;
    // Le brouillon reste affiché jusqu’à la fin de la requête : la liste
    // serveur n’est mise à jour qu’après un aller-retour, et rendre la main
    // plus tôt ferait sauter la tâche à son ancienne place un instant.
    finish();

    if (!start || !current || !task || !over) return setDraft(null);

    const containerId = findContainer(current, dragged.id);
    const date = containerId ? dateOf.get(containerId) : null;
    if (!containerId || !date) return setDraft(null);

    let list = current[containerId] ?? [];
    const from = list.findIndex((item) => item.id === dragged.id);
    const to = list.findIndex((item) => item.id === over.id);
    if (to !== -1 && to !== from) list = arrayMove(list, from, to);

    const index = list.findIndex((item) => item.id === dragged.id);
    if (containerId === start.containerId && index === start.index) return setDraft(null);

    // On affiche l’ordre final tout de suite : sans cela la tâche revenait à
    // sa place d’origine le temps que le cache soit à jour.
    setDraft({ ...current, [containerId]: list });
    settling.current = true;
    onMove({ id: task.id, dueDate: date, position: positionForIndex(list, index, task.id) });
    setTimeout(() => {
      settling.current = false;
      setDraft(null);
    }, 1500);
  };

  const handleDragCancel = () => {
    finish();
    setDraft(null);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      // Les listes changent pendant le glisser (la tâche quitte sa journée, le
      // bouton « Ajouter » d’un jour vide disparaît) : tout ce qui suit se
      // décale. Mesurées une seule fois au départ, les zones de dépôt restaient
      // à leur ancienne place et la tâche atterrissait un ou deux jours trop loin.
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      // Défilement automatique limité aux 10 % du bord et plus doux : avec le
      // seuil par défaut (20 %), survoler le bas de l’écran emportait la page
      // et la tâche se déposait plusieurs jours plus loin que visé.
      autoScroll={{ threshold: { x: 0, y: 0.1 }, acceleration: 6 }}
      modifiers={[restrictToVerticalAxis]}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      {children(lists)}
      <DragOverlay dropAnimation={null}>
        {active && (
          <TaskItem
            task={active}
            onToggle={() => {}}
            className="cursor-grabbing !border-hud/60 !bg-overlay shadow-[0_12px_32px_-12px_var(--shadow),0_0_18px_-6px_var(--hud)]"
          />
        )}
      </DragOverlay>
    </DndContext>
  );
}

/** Zone déposable simple, pour les listes qui ne sont pas des jours de l’agenda. */
export function DropContainer({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children: ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`${className ?? ''} min-h-11 rounded-lg transition-colors ${
        isOver ? 'bg-hud/8 ring-1 ring-hud/40' : ''
      }`}
    >
      {children}
    </div>
  );
}
