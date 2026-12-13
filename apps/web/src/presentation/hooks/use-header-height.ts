import { useEffect } from 'react';

/**
 * Publie la hauteur réelle de l’en-tête du cadre (barre du haut de Vibe Design,
 * téléphone seulement) dans `--app-header-height`.
 *
 * Les en-têtes de jour de l’agenda se collent juste en dessous : une valeur
 * codée en dur se décalerait dès que l’encoche de l’iPhone entre en jeu. Sur
 * ordinateur l’en-tête est masqué, sa hauteur vaut 0 et les jours se collent
 * en haut de la fenêtre.
 */
export function useHeaderHeight(): void {
  useEffect(() => {
    const header = document.querySelector('main')?.previousElementSibling;
    if (!(header instanceof HTMLElement) || header.tagName !== 'HEADER') return;

    const root = document.documentElement;
    const publish = () =>
      root.style.setProperty('--app-header-height', `${header.getBoundingClientRect().height}px`);

    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(header);
    window.addEventListener('resize', publish);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', publish);
    };
  }, []);
}
