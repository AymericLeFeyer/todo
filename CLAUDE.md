# CLAUDE.md — Todo

Dernière mise à jour : 2026-12-17

Gestionnaire de tâches auto-hébergé (homelab, accès VPN). PWA mobile-first +
API REST filtrable par tags consommée par AyLabs.

## Stack

- Monorepo **npm workspaces** (pas de pnpm sur la machine), Node 24, TypeScript 6 strict
- `packages/core` — domaine pur partagé, Zod 4
- `apps/api` — Fastify 5, better-sqlite3 13, web-push, node-cron
- `apps/web` — React 19, Vite 8, Tailwind 4, **Vibe Design 1.6.0** (design system
  commun des apps, paquet `vibe-design` installé depuis la release GitHub ; a
  remplacé shadcn/ui à la demande de l'utilisateur — ne pas réintroduire de
  second design system), react-router 7, TanStack Query 5, dnd-kit
- Identité : thème « salle de contrôle » de Vibe Design (cyan `--hud`, sombre et
  clair). Couleurs de données : celles des tags (palette du domaine). Le rouge
  (`--bad`) reste réservé au retard et aux actions destructives. Icône
  `public/logo.svg` (case cochée cyan + lignes, fond `#05080d` ; le tableau de
  bord Glance pointe sur `/logo.svg`), PNG générés par
  `apps/web/scripts/generate-icons.mjs` (fond plein, sans coin transparent :
  chaque plateforme applique son propre masque)
- Tests : Vitest 5 (`--project core`, `--project api`)
- CI : GitHub Actions (lint, format, typecheck, tests) puis publication de
  l'image sur `ghcr.io/aymericlefeyer/todo` en amd64 + arm64 à chaque push sur
  `main` ; une pull request construit l'image sans la publier

## Structure

```
packages/core/src/
├── domain/task/{entities,services}   Task, DateOnly, TaskDuration, TaskRecurrence, positions, quick-parse, agenda
├── domain/tag/entities               Tag, slugifyTag, palette
├── domain/shared                     uuidv7, DomainError/NotFoundError/ValidationError
└── contracts/                        schémas Zod partagés API ↔ clients

apps/api/src/
├── domain/                repositories.ts (interfaces), notifications.ts (port PushSender)
├── application/           use cases (task/, tag/, push/) + task/recurrence-scheduler.ts
├── infrastructure/        db/ (connexion + migrations), repositories/, push/, scheduler/
├── presentation/          routes/, plugins/ (auth, error-handler)
├── container.ts           composition root
└── app.ts / main.ts       buildApp(container) — app.ts est réutilisé par les tests

apps/web/src/
├── application/           hooks TanStack Query (task-queries, tag-queries, use-badge-sync)
├── infrastructure/        http/client.ts, task/, tag/, system/, pwa/ (sw, badge, push, register)
└── presentation/          components/{kit,task,layout}, pages/, hooks/, styles/index.css, embed.ts
                           kit = briques propres (Chip, FloatingPop, Modal, Calendar) au style Vibe Design
                           layout = cadre complet (layout.tsx) et cadre du mode intégré (embed-layout.tsx)
```

**Le domaine vit dans `packages/core`** et sert aux deux apps : le calcul de
position du glisser-déposer et le parseur de saisie rapide tournent à
l'identique côté client et côté serveur.

## Domaine `task`

`Task` : `id`, `title`, `notes`, `dueDate` (`YYYY-MM-DD` ou `null` = Inbox),
`duration` (15 | 30 | 60 | `null`), `position` (réel), `completedAt`,
`recurrence` (`daily` | `weekly` | `monthly` | `yearly` | `null`),
`recurrenceParentId`, `source` (`app` | `api`), `externalId`, `tags[]`,
`createdAt`, `updatedAt`.

Services clés :

| Fonction                                  | Rôle                                                          |
| ----------------------------------------- | ------------------------------------------------------------- |
| `positionBetween(before, after)`          | Rang fractionnaire d'une insertion                            |
| `positionForIndex(tasks, index, movedId)` | Position d'un dépôt ; exclut la tâche déplacée                |
| `nextPosition(tasks)`                     | Ajout en fin de journée (+1024)                               |
| `needsRebalance` / `rebalance`            | Réindexation quand l'écart passe sous `1e-6`                  |
| `quickParse(input, now)`                  | `{ title, dueDate, duration, recurrence, tagNames, matches }` |
| `buildAgenda(tasks, from, to, now)`       | `{ overdue, days[] }`, jours vides conservés                  |
| `todayList(tasks, now)`                   | Retards puis tâches du jour                                   |
| `nextOccurrence(date, rec, notBefore?)`   | Échéance suivante ; `notBefore` rattrape le retard            |
| `isCompletedOn(task, date)`               | Terminée ce jour-là (fuseau local du lecteur)                 |

### Répétition

`recurrence` transforme la complétion en cycle : terminer une occurrence en
**crée une nouvelle** (`recurrenceParentId` = l'occurrence terminée) plutôt que
de reporter la même ligne — la tâche cochée reste dans le bilan du jour et
l'agenda porte déjà la suivante. Rouvrir l'occurrence supprime celle qu'elle a
engendrée, si elle est toujours ouverte.

Règles :

- Une répétition **exige une échéance** : sans `dueDate`, rien n'est engendré.
  L'UI masque la rangée de puces tant qu'aucune date n'est posée, et retirer la
  date remet `recurrence` à `null`.
- `nextOccurrence` plafonne au jour courant (`notBefore`) : une quotidienne
  oubliée depuis une semaine repart demain, pas six jours en arrière.
- Les mois se rabattent sur le dernier jour (31 janvier → 28 février).
- `quickParse` reconnaît « chaque jour / semaine / mois / année », « tous les
  mois », « tous les mardis » (qui pose aussi l'échéance).

## Use cases API

| Use case                                                            | Signature                                      | Notes                                                           |
| ------------------------------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------- |
| `CreateTask`                                                        | `execute(input, source)` → `{ task, created }` | `created: false` si `externalId` déjà connu                     |
| `UpdateTask`                                                        | `execute(id, input)` → `Task`                  | Un changement de `dueDate` repositionne en fin de journée cible |
| `SetTaskCompletion`                                                 | `execute(id, completed, now?)` → `Task`        | Délègue la répétition à `RecurrenceScheduler`                   |
| `DeleteTask`                                                        | `execute(id)`                                  | `NotFoundError` si absente                                      |
| `ListTasks`                                                         | `execute(query)` → `Task[]`                    |                                                                 |
| `MoveTasks`                                                         | `execute({ moves })` → `Task[]`                | Applique puis réindexe les journées trop serrées                |
| `GetTodayStats`                                                     | `execute(now)` → `{ overdue, today, badge }`   | `badge = overdue + today`                                       |
| `RecurrenceScheduler.onCompleted` / `onReopened`                    | `(task, now?)`                                 | Crée / retire l'occurrence suivante d'une tâche répétée         |
| `ListTags` / `CreateTag` / `UpdateTag` / `DeleteTag`                |                                                | `ListTags` ajoute `openTasks`                                   |
| `PushNotifier.sendDailyDigest` / `notifyExternalTask` / `broadcast` | → nombre d'envois                              | Purge les abonnements expirés (404/410)                         |

## Endpoints

| Méthode                | Route                                                                                                               | Notes                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `GET`                  | `/api/tasks?tags=&tagsMode=all\|any&status=open\|done\|all&from=&to=&noDate=&search=&completedFrom=&limit=&offset=` | `tags` en CSV ; `completedFrom` = ISO, filtre sur `completed_at` |
| `POST`                 | `/api/tasks`                                                                                                        | `201` créée, `200` si `externalId` déjà connu                    |
| `GET`/`PATCH`/`DELETE` | `/api/tasks/:id`                                                                                                    | `DELETE` → `204`                                                 |
| `POST`                 | `/api/tasks/:id/complete` · `/uncomplete`                                                                           |                                                                  |
| `POST`                 | `/api/tasks/reorder`                                                                                                | `{ moves: [{ id, dueDate, position }] }`                         |
| `GET`/`POST`           | `/api/tags`, `PATCH`/`DELETE` `/api/tags/:id`                                                                       |                                                                  |
| `GET`                  | `/api/stats/today`                                                                                                  | Source de la pastille                                            |
| `GET`/`POST`/`DELETE`  | `/api/push/vapid-public-key`, `/api/push/subscription`                                                              |                                                                  |
| `POST`                 | `/api/push/test`                                                                                                    | Diffuse une notification de test                                 |
| `GET`/`POST`           | `/api/auth/status`, `/api/auth/login`, `/api/auth/logout`                                                           |                                                                  |
| `GET`/`POST`/`DELETE`  | `/api/api-keys`, `/api/api-keys/:id`                                                                                | La clé en clair n'est renvoyée qu'à la création                  |
| `GET`                  | `/api/health`                                                                                                       | Public                                                           |

Routes publiques (sans authentification) : `/api/health`, `/api/auth/login`,
`/api/auth/status`.

## Routes web

| Route                   | Page                                                                        |
| ----------------------- | --------------------------------------------------------------------------- |
| `/`                     | Redirige vers `/today` (le centre de contrôle a été retiré)                 |
| `/today`                | Retards + tâches du jour, puis « Terminées aujourd'hui » (reprise possible) |
| `/upcoming`             | Agenda vertical infini, glisser-déposer                                     |
| `/inbox`                | Tâches sans échéance                                                        |
| `/tags` · `/tags/:slug` | Liste des tags, tâches d'un tag                                             |
| `/new?date=&tag=`       | Ajout plein écran                                                           |
| `/task/:id`             | Fiche d'une tâche                                                           |
| `/settings`             | Notifications, pastille, clés API                                           |

## Hooks

| Hook                                                  | Fichier                                   | Rôle                                                                       |
| ----------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------- |
| `useTasks(query, enabled)`                            | `application/task/task-queries.ts`        | Liste filtrée                                                              |
| `useTask(id)` / `useTodayStats()`                     | idem                                      | Détail / compteur pastille                                                 |
| `useCreateTask` / `useUpdateTask`                     | idem                                      | Invalident `['tasks']`                                                     |
| `useToggleTask` / `useDeleteTask` / `useReorderTasks` | idem                                      | **Mutations optimistes** avec restauration sur erreur                      |
| `useTags` / `useCreateTag` / `useDeleteTag`           | `application/tag/tag-queries.ts`          |                                                                            |
| `useBadgeSync` / `BadgeSync`                          | `application/push/use-badge-sync.ts`      | Pose `setAppBadge` à chaque changement                                     |
| `useInfiniteDays()`                                   | `presentation/hooks/use-infinite-days.ts` | Fenêtre de jours étendue par IntersectionObserver                          |
| `useHeaderHeight()`                                   | `presentation/hooks/use-header-height.ts` | Hauteur de l'en-tête de Vibe Design (téléphone) dans `--app-header-height` |
| `useOpenNewTask()` / `useAutoFocus(ref)`              | `presentation/hooks/use-new-task.ts`      | Ouvre `/new` clavier levé, puis rend le focus au champ                     |

## Patterns et conventions

- **Aucun `fetch` dans un composant** : tout passe par `infrastructure/http/client.ts`
  et un client par domaine (`taskApi`, `tagApi`, `systemApi`).
- **Positions fractionnaires** : déplacer une tâche ne réécrit qu'une ligne.
  Le client calcule la position avec le code du domaine, le serveur entérine et
  réindexe si nécessaire.
- **Migrations embarquées en TypeScript** (`infrastructure/db/migrations.ts`) :
  un seul artefact dans l'image, aucun chemin relatif à résoudre à l'exécution.
  Une migration publiée ne se modifie jamais, on en ajoute une.
- **Zod aux frontières** : les schémas de `packages/core/src/contracts` valident
  les entrées de l'API et typent les appels du client.
- **Erreurs** : lever `NotFoundError` / `ValidationError` ; le gestionnaire
  d'erreurs les traduit en `{ error, message }` avec le bon code HTTP.
- **Dates** : jamais de `Date` en base ni dans les échanges — uniquement
  `YYYY-MM-DD` local, via les helpers de `due-date.ts`.

## Points d'attention

- **HTTPS obligatoire pour l'iPhone.** `setAppBadge()`, l'installation PWA et
  le Web Push exigent un certificat valide : en `http://192.168.x.x`, rien de
  tout cela ne fonctionne. Voir la section HTTPS du README.
- **Pas de push silencieux sur iOS.** Le service worker _doit_ appeler
  `showNotification()` à chaque push, sinon Safari révoque l'abonnement. La
  pastille ne peut donc pas se rafraîchir discrètement app fermée : elle suit le
  résumé quotidien (`DAILY_DIGEST_CRON`) et les écritures de l'API.
- **`APP_PASSWORD` vide = API ouverte** à qui peut l'atteindre sur le réseau.
  Voulu pour un homelab derrière VPN, dangereux dès que le service est exposé.
  Un avertissement est journalisé au démarrage.
- **Zones sûres iOS** : tout ce qui se colle à un bord doit composer avec
  `env(safe-area-inset-*)` — l'en-tête (`safe-top`), la barre d'onglets, et les
  notifications (`VibeToaster`, au-dessus de la barre du bas ; ancien décalage par `offset` / `mobileOffset`
  de sonner. Sans cela, les messages disparaissent sous l'heure de l'iPhone.
- **Thème clair/sombre** : géré par Vibe Design. Le plugin Vite
  `vibeDesign({ app: 'todo' })` pose `data-theme` sur `<html>` avant le premier
  rendu (`/vibe-theme.js`, plus les balises theme-color / color-scheme) ; choix
  système par défaut, bascule dans l'en-tête, la barre latérale et Réglages
  (clé `todo-theme`). Le `theme_color` du manifest reste `#05080d`.
- **Pas de centre de contrôle** : il a existé (scan, indices) et a été retiré à
  la demande de l'utilisateur, jugé inutile. L'accueil est « Aujourd'hui » ; ne
  pas le réintroduire. Le bouton « + » flottant (et la touche `n` sur
  ordinateur) est présent sur toutes les pages du cadre.
- **Mode intégré** (`presentation/embed.ts`) : ouvert dans une iframe (Creator
  Studio, page « applications externes »), Todo le détecte seul
  (`window.self !== window.top`) et n'affiche que « Aujourd'hui » et l'« Agenda »
  dans `EmbedLayout` : ni barre latérale, ni en-tête, ni barre du bas, ni
  réglages, fond sans grille (`html[data-embed]`). `?embed=1` / `?embed=0` le
  forcent, mémorisé en `sessionStorage`. Sans ce mode, les deux cadres
  (studio + Todo) s'empilaient et l'app était inutilisable sur téléphone. Le
  studio retire de son côté le liseré autour de l'iframe Todo.
- **Notifications (toasts)** : `VibeToaster` (en bas, au-dessus de la barre du
  bas sur téléphone).
- **Barre de statut iOS toujours illisible en clair sans bandeau dédié** :
  `black-translucent` (nécessaire pour l'en-tête edge-to-edge) fixe les icônes
  de la barre de statut en blanc quel que soit le thème de l'app. `AppShell`
  (`layout.tsx`) pose donc un bandeau `bg-black/40` haut de `env(safe-area-inset-top)`,
  toujours sombre indépendamment du thème — sans lui, l'heure et la batterie
  deviennent invisibles sur fond clair.
- **Clavier virtuel** : iOS ne redimensionne pas la fenêtre à son ouverture, si
  bien que `100dvh` et `sticky bottom-0` visent toujours le bas de l'écran
  physique. `useKeyboardInset` lit `visualViewport` et publie
  `--keyboard-inset` ; l'écran d'ajout s'en sert pour remonter ses puces.
- **Clavier iOS à l'ouverture de `/new`** : Safari n'ouvre le clavier que pour
  un `focus()` déclenché dans le geste de l'utilisateur, et `autoFocus` au
  montage arrive trop tard (curseur posé, pas de clavier). `useOpenNewTask`
  focalise donc un champ leurre pendant le tap, `useAutoFocus` lui reprend la
  main au montage — dans cet ordre, sinon le `blur` intermédiaire referme le
  clavier. Toute entrée vers `/new` doit être un bouton passant par ce hook,
  jamais un `<Link>`.
- **« Enregistrer » ≠ « Terminer »** sur la fiche d'une tâche : le bouton
  principal ferme la fiche en enregistrant titre et notes, la complétion est
  une action distincte en bas d'écran. Les confondre donnait l'impression que
  modifier une tâche la faisait disparaître.
- **Glisser-déposer, capteurs séparés souris/tactile** : `TaskDndBoard` utilise
  un `MousePointerSensor` (`distance: 4`, sans délai) et un `TouchSensor`
  (`delay: 200, tolerance: 6`) plutôt qu'un seul `PointerSensor` partagé. Un
  délai commun aux deux annule un glisser rapide à la souris dès que le
  curseur dépasse la tolérance avant la fin du délai — c'était la cause du
  « drag & drop qui ne marche pas » au clavier/souris. Sur tactile, ce délai
  reste nécessaire : sans lui, le moindre défilement au pouce arracherait une
  tâche. Ne pas fusionner les deux capteurs.
- **Souris sur les événements pointeur, pas `mouseup`** : `MousePointerSensor`
  (dans `task-dnd-board.tsx`) est un `PointerSensor` qui ignore le tactile.
  Avec le `MouseSensor` de dnd-kit, certains navigateurs n'émettaient pas le
  `mouseup` de compatibilité au relâchement (seul `pointerup` arrivait) : on
  saisissait la tâche sans jamais pouvoir la déposer. Le défilement
  automatique est limité à 10 % du bord (`autoScroll`), sinon survoler le bas
  de l'écran emportait la page plusieurs jours plus loin.
- **Poignée de glisser-déposer** : `SortableTaskItem` affiche une icône
  `GripVertical` (décorative, sans écouteurs propres) pour signaler que toute
  la ligne se glisse ; elle est estompée par défaut et pleine au survol
  (souris) ou pendant le glisser (tactile, où il n'y a pas de survol).
- **Zones de dépôt remesurées en continu** (`MeasuringStrategy.Always` dans
  `TaskDndBoard`) : la tâche quitte sa liste pendant le glisser et le bouton
  « Ajouter » d'un jour vide apparaît ou disparaît, donc tout ce qui suit se
  décale. Mesurées une seule fois au départ, les zones restaient à leur ancienne
  place et la tâche atterrissait un ou deux jours trop loin. Les lignes portent
  aussi `select-none` et `-webkit-touch-callout: none`, sans quoi l'appui long
  d'iOS sélectionne le texte avant que le glisser ne démarre.
- **Pas de virtualisation dans l'agenda**, volontairement : elle casserait le
  dépôt inter-sections pour un gain nul à cette volumétrie.
- **Le heredoc bash convertit `\uXXXX`.** Pour écrire une séquence unicode
  échappée dans un fichier (regex de normalisation des accents), passer par
  `Write` ou construire la chaîne autrement.
- **`DELETE` sans corps** : Fastify rejette en `400` toute requête portant
  `Content-Type: application/json` avec un corps vide
  (`FST_ERR_CTP_EMPTY_JSON_BODY`). Une intégration qui envoie le header par
  défaut sur `DELETE /api/tasks/:id` tombera dessus ; le client web ne pose
  l'en-tête que lorsqu'il y a effectivement un corps.
- **better-sqlite3** est natif et sans binaire précompilé pour l'ABI de
  l'image : node-gyp compile, donc `python3 make g++` sont installés dans les
  étapes d'installation du Dockerfile (jamais dans l'image finale).
- **Build multi-architecture** : les étapes de compilation TypeScript tournent
  sur `$BUILDPLATFORM` (JavaScript portable, pleine vitesse) et seule
  l'installation des dépendances de production est émulée pour l'arm64. Fusionner
  ces étapes ferait passer un build ARM de quelques minutes à une demi-heure.
- **Deux fichiers compose** : `docker-compose.yml` construit localement,
  `docker-compose.portainer.yml` tire l'image GHCR (Portainer n'a pas le dépôt
  et ne peut rien construire).
- **Vibe Design est livré en sources TypeScript** : `apps/web/tsconfig.json`
  désactive `noUncheckedIndexedAccess` (le paquet n'est pas écrit pour cette
  option). Le paquet importe `react-router` : la PWA l'utilise directement (plus
  de `react-router-dom`).
- **`@todo/core` doit être compilé** (`npm run build -w @todo/core`) avant le
  typecheck de l'API ; la PWA, elle, pointe sur les sources via un alias Vite.
