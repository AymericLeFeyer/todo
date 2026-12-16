/**
 * Mode intégré : Todo ouvert dans une iframe (Creator Studio, tableau de bord).
 *
 * L'app hôte a déjà son propre cadre (menu, en-tête, barre du bas sur
 * téléphone) : y empiler celui de Todo donnait deux navigations l'une sur
 * l'autre, inutilisables sur téléphone. En mode intégré, il ne reste
 * qu'« Aujourd'hui » et l'« Agenda », sans barre latérale ni réglages.
 *
 * Détecté tout seul (la page n'est pas la fenêtre de plus haut niveau), sans
 * rien à changer côté hôte. `?embed=1` le force, `?embed=0` l'annule ; le
 * choix tient le temps de l'onglet, la navigation interne perdant la requête.
 */
const KEY = 'todo-embed';

function detect(): boolean {
  if (typeof window === 'undefined') return false;
  const param = new URLSearchParams(window.location.search).get('embed');
  try {
    if (param === '1' || param === '0') sessionStorage.setItem(KEY, param);
    const stored = sessionStorage.getItem(KEY);
    if (stored !== null) return stored === '1';
  } catch {
    // Stockage refusé (cookies tiers bloqués dans l'iframe) : on se fie au cadre.
    if (param === '1' || param === '0') return param === '1';
  }
  try {
    return window.self !== window.top;
  } catch {
    // Accès à `top` refusé : c'est justement une iframe d'une autre origine.
    return true;
  }
}

/** Calculé une fois au chargement : le mode ne change pas en cours de route. */
export const isEmbedded = detect();
