import type { ComponentProps } from 'react';
import { cx } from 'vibe-design';

export interface ChipProps extends ComponentProps<'button'> {
  active?: boolean;
  /** Couleur d’accent appliquée quand la puce est active (tags colorés). */
  accent?: string | undefined;
}

/**
 * Puce de sélection rapide. C’est la brique de l’écran d’ajout : trois
 * rangées de puces remplacent trois sélecteurs, et se manipulent d’un pouce.
 * Active : filet et texte cyan (ou couleur du tag), comme une étiquette HUD allumée.
 */
export function Chip({ className, active = false, accent, style, ...props }: ChipProps) {
  return (
    <button
      type="button"
      data-active={active}
      className={cx(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px]',
        'transition active:scale-[0.97] [&_svg]:size-4',
        active
          ? 'border-hud/60 bg-hud/12 font-medium text-hud'
          : 'border-line bg-panel-2/60 text-muted hover:border-hud/40 hover:text-text',
        className,
      )}
      style={
        active && accent
          ? {
              borderColor: accent,
              color: accent,
              backgroundColor: `color-mix(in srgb, ${accent} 14%, transparent)`,
              ...style,
            }
          : style
      }
      {...props}
    />
  );
}

/** Rangée de puces défilable à l’horizontale, sans barre de défilement. */
export function ChipRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {children}
    </div>
  );
}
