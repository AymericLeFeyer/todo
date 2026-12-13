import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { HudPop } from 'vibe-design';

/**
 * Fenêtre HUD ancrée à un bouton (calendrier, choix des tags). Rendue dans
 * `body` en position fixe : les rangées de puces défilent à l’horizontale et
 * rogneraient une fenêtre posée à l’intérieur. Elle s’ouvre du côté où il y a
 * le plus de place (au-dessus sur l’écran d’ajout, dont les puces sont en
 * bas), et se referme au clic ailleurs ou sur Échap.
 */
export function FloatingPop({
  anchor,
  open,
  onClose,
  title,
  width = 288,
  children,
}: {
  anchor: RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  title: string;
  width?: number;
  children: ReactNode;
}) {
  const pop = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' });
  const close = useRef(onClose);
  useLayoutEffect(() => {
    close.current = onClose;
  });

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const a = anchor.current?.getBoundingClientRect();
      if (!a) return;
      const vw = window.innerWidth;
      const vh = window.visualViewport?.height ?? window.innerHeight;
      const w = Math.min(width, vw - 16);
      const left = Math.max(8, Math.min(a.left, vw - w - 8));
      const above = a.top > vh - a.bottom;
      setStyle(
        above
          ? { left, width: w, bottom: window.innerHeight - a.top + 6, maxHeight: a.top - 16 }
          : { left, width: w, top: a.bottom + 6, maxHeight: vh - a.bottom - 16 },
      );
    };
    place();
    window.addEventListener('resize', place);
    window.visualViewport?.addEventListener('resize', place);
    return () => {
      window.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('resize', place);
    };
  }, [open, anchor, width]);

  useEffect(() => {
    if (!open) return;
    const click = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!target.isConnected) return;
      if (pop.current?.contains(target) || anchor.current?.contains(target)) return;
      close.current();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close.current();
      }
    };
    document.addEventListener('click', click);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('click', click);
      document.removeEventListener('keydown', key, true);
    };
  }, [open, anchor]);

  if (!open) return null;
  return createPortal(
    <div ref={pop} className="fixed z-[70] flex flex-col" style={style}>
      <HudPop title={title} onClose={onClose} className="w-full overflow-y-auto">
        {children}
      </HudPop>
    </div>,
    document.body,
  );
}
