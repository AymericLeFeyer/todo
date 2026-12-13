<div align="center">

<img src="apps/web/public/logo.svg" alt="" width="72" />

# Todo

**Les tâches du quotidien, et celles de la chaîne AyLabs.**<br/>
Gestionnaire de tâches auto-hébergé, pensé pour le mobile, avec une API REST filtrable par tags que d’autres applications consomment.

[![CI](https://github.com/AymericLeFeyer/todo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AymericLeFeyer/todo/actions/workflows/ci.yml)
![Node ≥ 22](https://img.shields.io/badge/node-%E2%89%A5%2022-417e38?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-2b4593?logo=typescript&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-5a0fc8?logo=pwa&logoColor=white)
![Auto-hébergé](https://img.shields.io/badge/auto--h%C3%A9berg%C3%A9-SQLite%20%2B%20Docker-2f7a4d?logo=docker&logoColor=white)
[![Vibe Design](https://img.shields.io/badge/Vibe%20Design-1.6.0-0ea5e9)](https://github.com/AymericLeFeyer/vibe-design)

<br/>

<img src=".github/assets/controle.png" alt="Centre de contrôle : la pile de la semaine (retards, jours, Inbox, fait), « En bref » et les trois indices" width="900" />

</div>

## Ce que ça fait

- **PWA mobile-first** installable sur l’écran d’accueil, avec pastille de
  compteur sur l’icône (iOS 16.4+). Interface en
  [Vibe Design](https://github.com/AymericLeFeyer/vibe-design) (thème « salle de
  contrôle », sombre et clair).
- **Centre de contrôle** (accueil `/` dans un navigateur) : la pile de la
  semaine, « En bref » et trois indices, détaillés [plus bas](#le-centre-de-contrôle).
  L’app installée s’ouvre directement sur la liste du jour.
- **Ajout en plein écran** (en fenêtre sur ordinateur) : une seule zone de
  frappe, `Monter la vidéo demain 30min #aylabs` remplit échéance, durée et tags.
- **Agenda vertical infini** avec glisser-déposer d’un jour à l’autre.
- **Tâches répétées** (chaque jour, semaine, mois, année).
- **API REST** filtrable par tags, authentifiée par clé.
- **100 % local** : SQLite, aucun service externe.

## En images

<table>
<tr>
<td width="50%"><img src=".github/assets/scan-hud.png" alt="Clic sur l’étiquette « Retard » du scan : fenêtre HUD avec le nombre de retards, le plus ancien, les jours dus et la liste" /></td>
<td width="50%"><img src=".github/assets/aujourdhui.png" alt="Aujourd’hui : les retards, les tâches du jour avec durée et tags, et celles déjà terminées" /></td>
</tr>
<tr>
<td><img src=".github/assets/indice.png" alt="Carte de l’indice d’ardoise : 100 moins 4 points par jour de retard" /></td>
<td><img src=".github/assets/agenda.png" alt="Agenda : les jours à venir, une tâche se glisse d’un jour à l’autre" /></td>
</tr>
<tr>
<td><img src=".github/assets/inbox.png" alt="Inbox : les tâches sans date à planifier" /></td>
<td><img src=".github/assets/tags.png" alt="Tags : chaque tag avec sa couleur et son nombre de tâches en cours" /></td>
</tr>
<tr>
<td><img src=".github/assets/controle-clair.png" alt="Centre de contrôle en thème clair" /></td>
<td><img src=".github/assets/reglages.png" alt="Réglages : pastille et notifications, clés API, thème" /></td>
</tr>
</table>

<p align="center">
<img src=".github/assets/mobile-controle.png" alt="Centre de contrôle sur téléphone" width="280" />
&nbsp;
<img src=".github/assets/ajout.png" alt="Ajout d’une tâche sur téléphone : la saisie rapide reconnaît « demain », « 30min » et « #aylabs »" width="280" />
</p>

Thème sombre, clair ou celui du système ; sur téléphone, la navigation passe en
bas de l’écran. Les captures sont faites sur des données inventées.

## Le centre de contrôle

### Le scan « Pile de la semaine »

Un puits à la Tetris : une colonne par jour, d’aujourd’hui à dans six jours.
Chaque tâche ouverte y est un bloc empilé dans la colonne de son échéance,
d’autant plus haut que sa durée estimée est longue (15 min, 30 min, 1 h ; une
tâche sans durée pèse 15 min), coloré par son premier tag.

- **Ligne de capacité** (pointillés) : ce que tu termines d’habitude en une
  journée, en minutes, moyenne des 28 jours précédents (arrondie à 5 min).
  Une colonne qui la dépasse est saturée, avec le trop-plein affiché au-dessus
  (`+1 h 20`).
- **Trop-plein des retards**, à gauche : les tâches ouvertes à échéance passée,
  les plus anciennes au fond, chacune avec son âge en jours.
- **File d’attente de l’Inbox**, au-dessus : les tâches sans date, qui
  attendent d’être lâchées dans un jour.
- **Bac « Fait »**, à droite : ce qui a été terminé aujourd’hui, éteint.

Les étiquettes autour du puits (Retard, Aujourd’hui, Demain, Inbox en haut ;
les deux tags les plus présents de la semaine, Semaine et Fait en bas) sont
reliées à leur zone : le survol l’allume, un clic ouvre une fenêtre HUD avec
le détail et un lien vers la page concernée. Un clic sur un bloc ouvre la tâche.

### « En bref »

Une pastille par sujet, avec un état (vert, jaune, rouge) ; un clic ouvre la
zone correspondante du scan (sur téléphone, une fenêtre).

| Pastille        | Ce qu’elle dit                                                          | Passe au jaune / rouge                                                  |
| --------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **Aujourd’hui** | tâches à faire (retards compris), temps estimé, faites, rythme habituel | jaune quand la charge du jour atteint 1,5 × l’habitude (au moins 3)     |
| **Retards**     | nombre de tâches en retard et la plus ancienne                          | jaune dès un retard ; rouge à partir de 3, ou si le plus ancien a > 7 j |
| **Six jours**   | tâches prévues de demain à J+6, et le jour le plus chargé               | jaune si un jour atteint 1,5 × l’habitude (au moins 3)                  |
| **Inbox**       | tâches sans date et l’âge de la plus ancienne                           | jaune au-delà de 15                                                     |
| **Rythme**      | tâches terminées ces 7 jours, comparées aux 7 précédents                | jaune sous la moitié de la semaine précédente                           |

### Les indices

Trois cadrans de 0 à 100 ; un clic sur un cadran ouvre sa carte, qui rappelle
le calcul avec les chiffres du moment.

| Indice                    | Calcul                                                                                                                                                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **À temps** (ponctualité) | part des tâches datées terminées sur les 30 derniers jours qui l’ont été le jour de leur échéance ou avant (chaque occurrence d’une tâche répétée compte)                                                                  |
| **Équilibre**             | charge du jour (à faire aujourd’hui, retards compris, plus déjà fait) comparée à l’habitude, la moyenne de tâches terminées par jour sur les 28 jours précédents : 100 si charge ≤ habitude, sinon 100 × habitude ÷ charge |
| **Ardoise**               | 100 moins 4 points par jour de retard de chaque tâche ouverte (au plus 10 jours comptés par tâche) ; 100 = rien en retard                                                                                                  |

L’habitude ne compte qu’à partir du premier jour où quelque chose a été
terminé, et il faut au moins 3 jours d’historique : avant, l’équilibre et la
ligne de capacité restent vides.

Sous le scan, quatre tuiles de tendance : tâches terminées sur 14 jours (et
jours actifs), tâches prévues sur 7 jours (retards compris), temps estimé du
jour, taille de l’Inbox. Les calculs vivent dans
[`apps/web/src/presentation/components/control/metrics.ts`](apps/web/src/presentation/components/control/metrics.ts).

## Démarrage rapide

```bash
npm install
npm run build -w @todo/core     # les deux apps consomment le domaine compilé
cp .env.example .env            # puis renseigner SESSION_SECRET
npm run dev                     # API sur :3000, PWA sur :5173
```

En développement, `AUTH_DISABLED=true` évite d’avoir à se connecter.

| Commande                             | Effet                              |
| ------------------------------------ | ---------------------------------- |
| `npm run dev`                        | Domaine en watch + API + Vite      |
| `npm test`                           | Tests du domaine et de l’API       |
| `npm run typecheck` / `npm run lint` | Vérifications                      |
| `npm run build`                      | Compile les trois paquets          |
| `npm run vapid -w @todo/api`         | Génère les clés VAPID              |
| `npm run backup -w @todo/api`        | Sauvegarde à chaud (`VACUUM INTO`) |

### Variables d’environnement

Toutes sont décrites dans [`.env.example`](.env.example).

| Variable                                              | Rôle                                                                         | Défaut                                       |
| ----------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------- |
| `PORT` / `HOST`                                       | écoute de l’API                                                              | `3000` / `0.0.0.0`                           |
| `TZ`                                                  | fuseau des dates civiles et du résumé quotidien                              | `Europe/Paris`                               |
| `DATABASE_PATH`                                       | base SQLite                                                                  | `./data/todo.db` (`/data/todo.db` en Docker) |
| `WEB_DIST_PATH`                                       | PWA compilée servie par l’API ; vide en développement (Vite sert le front)   | —                                            |
| `APP_PASSWORD`                                        | mot de passe de l’interface web ; vide = API ouverte au réseau qui l’atteint | —                                            |
| `SESSION_SECRET`                                      | signature du cookie de session, **à changer**                                | —                                            |
| `AUTH_DISABLED`                                       | coupe toute authentification, développement local uniquement                 | `false`                                      |
| `CORS_ORIGINS`                                        | origines autorisées pour les intégrations, séparées par des virgules         | aucune                                       |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`              | notifications et pastille iOS (`npm run vapid -w @todo/api`)                 | —                                            |
| `VAPID_SUBJECT`                                       | contact VAPID                                                                | `mailto:todo@localhost`                      |
| `DAILY_DIGEST_CRON`                                   | heure du résumé quotidien qui rafraîchit la pastille                         | `0 7 * * *`                                  |
| `LOG_LEVEL`                                           | niveau de journalisation                                                     | `info`                                       |
| `TODO_PORT`                                           | port publié par Docker Compose                                               | `3000`                                       |
| `TODO_DOMAIN` / `ACME_EMAIL` / `CLOUDFLARE_API_TOKEN` | profil `tls` (Caddy + Let’s Encrypt en DNS-01)                               | —                                            |

## Déploiement sur le homelab

Chaque push sur `main` publie l’image sur GHCR, en `linux/amd64` et
`linux/arm64` :

```
ghcr.io/aymericlefeyer/todo:latest
ghcr.io/aymericlefeyer/todo:sha-<court>   # version figée d'un commit
```

### Portainer

1. **Rendre le package accessible.** Sur GitHub, `Packages → todo → Package
settings`, passer la visibilité en _public_ — ou, pour le garder privé,
   déclarer `ghcr.io` dans _Portainer → Registries_ avec un jeton
   d’accès personnel ayant la portée `read:packages`.
2. **Stacks → Add stack → Web editor**, coller le contenu de
   [`docker-compose.portainer.yml`](docker-compose.portainer.yml).
3. Renseigner les variables dans **Environment variables** :

   | Variable                                 | Valeur                                     |
   | ---------------------------------------- | ------------------------------------------ |
   | `SESSION_SECRET`                         | **obligatoire**, `openssl rand -base64 32` |
   | `APP_PASSWORD`                           | mot de passe de l’interface web            |
   | `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | `npm run vapid -w @todo/api`               |
   | `TODO_PORT`                              | port publié, `3000` par défaut             |
   | `TZ`                                     | `Europe/Paris`                             |

4. **Deploy the stack.** Cocher _Automatic updates_ (ou brancher un webhook)
   pour récupérer les images suivantes.

### En ligne de commande

```bash
cp .env.example .env
# SESSION_SECRET : openssl rand -base64 32
# APP_PASSWORD   : mot de passe de l'interface web
# VAPID_*        : npm run vapid -w @todo/api
docker compose up -d --build          # construction locale
docker compose -f docker-compose.portainer.yml up -d   # depuis l'image GHCR
```

La base vit dans le volume `todo-data` (`/data/todo.db`). L’API sert aussi la
PWA : une seule origine, donc pas de CORS à gérer côté navigateur.

### HTTPS : indispensable pour l’iPhone

`setAppBadge()`, l’installation sur l’écran d’accueil et le Web Push exigent un
**certificat valide**. Un accès VPN en `http://192.168.x.x:3000` ne suffit pas :
l’app restera utilisable dans Safari, mais sans installation ni pastille.

Trois voies, par ordre de simplicité :

1. **Tailscale Serve** — si le VPN est déjà Tailscale, c’est le plus court
   chemin : certificat `*.ts.net` automatique, rien à configurer.

   ```bash
   tailscale serve --bg --https=443 http://localhost:3000
   ```

2. **Caddy + Let’s Encrypt en DNS-01** — profil `tls` du compose. Le défi DNS
   n’ouvre aucun port entrant ; il faut un domaine et un jeton DNS
   (l’exemple fourni utilise Cloudflare, voir `docker/caddy.Dockerfile` pour
   un autre registrar).

   ```bash
   # .env : TODO_DOMAIN, ACME_EMAIL, CLOUDFLARE_API_TOKEN
   docker compose --profile tls up -d --build
   ```

3. **HTTP simple** — acceptable pour un usage desktop, mais on renonce à la
   pastille et aux notifications sur iOS.

### Installation sur iPhone

1. Ouvrir l’URL HTTPS dans **Safari** (les autres navigateurs iOS ne peuvent
   pas installer de PWA).
2. **Partager** → **Sur l’écran d’accueil**.
3. Lancer l’app depuis l’icône, puis **Réglages → Activer sur cet appareil**
   pour autoriser les notifications.
4. **Envoyer un test** vérifie de bout en bout notification et pastille.

L’écran Réglages affiche l’état réel de chaque prérequis, ce qui évite de
chercher pourquoi la pastille reste absente.

### Ce que la pastille sait faire, et ce qu’elle ne peut pas

iOS **n’autorise pas les notifications invisibles** : chaque push doit afficher
une notification, sinon Safari finit par révoquer l’abonnement. Il n’existe pas
non plus de Background Sync. Conséquences :

- app ouverte, ou ramenée au premier plan : la pastille est **toujours juste**,
  elle suit chaque création, chaque tâche cochée ;
- app fermée : la pastille se rafraîchit au **résumé quotidien**
  (`DAILY_DIGEST_CRON`, 7 h par défaut) et lorsqu’une intégration crée une
  tâche datée d’aujourd’hui.

Une app native comme Todoist met à jour son badge silencieusement ; une PWA ne
le peut pas. C’est la seule différence fonctionnelle.

## API

Authentification par en-tête `X-API-Key` (clés créées dans **Réglages → Clés
API**). L’interface web utilise, elle, un cookie de session.

```bash
KEY=todo_xxx
BASE=https://todo.mondomaine.fr

# Créer une tâche pour AyLabs
curl -X POST $BASE/api/tasks -H "X-API-Key: $KEY" -H 'Content-Type: application/json' \
  -d '{"title":"Monter la vidéo","dueDate":"2026-09-08","duration":60,
       "tags":["aylabs"],"externalId":"aylabs-video-42"}'

# Lire les tâches en cours d'un tag
curl "$BASE/api/tasks?tags=aylabs&status=open" -H "X-API-Key: $KEY"

# Compteur affiché sur la pastille
curl "$BASE/api/stats/today" -H "X-API-Key: $KEY"
```

`recurrence` vaut `daily`, `weekly`, `monthly`, `yearly` ou `null`, et exige une
`dueDate` : terminer une occurrence en crée une nouvelle à l’échéance suivante
(la rouvrir supprime celle qui venait d’être engendrée).

`externalId` rend la création **idempotente** : rejouer le même appel renvoie la
tâche existante avec un `200` au lieu d’un `201`, sans créer de doublon.

| Méthode                | Route                                          | Rôle                                                                                                                          |
| ---------------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `GET`                  | `/api/tasks`                                   | Liste filtrable : `tags`, `tagsMode=all\|any`, `status`, `from`, `to`, `noDate`, `search`, `completedFrom`, `limit`, `offset` |
| `POST`                 | `/api/tasks`                                   | Création (`title`, `dueDate`, `duration`, `recurrence`, `tags`, `notes`, `externalId`)                                        |
| `GET`/`PATCH`/`DELETE` | `/api/tasks/:id`                               | Détail, mise à jour partielle, suppression                                                                                    |
| `POST`                 | `/api/tasks/:id/complete` · `/uncomplete`      | Bascule de statut ; terminer une tâche répétée engendre l’occurrence suivante                                                 |
| `POST`                 | `/api/tasks/reorder`                           | Déplacements en lot (glisser-déposer)                                                                                         |
| `GET`/`POST`           | `/api/tags` · `PATCH`/`DELETE` `/api/tags/:id` | Gestion des tags                                                                                                              |
| `GET`                  | `/api/stats/today`                             | `{ overdue, today, badge }`                                                                                                   |
| `GET`                  | `/api/health`                                  | Sonde de disponibilité                                                                                                        |

Les tags sont résolus par slug (`Montage Vidéo` → `montage-video`) et **créés à
la volée** s’ils n’existent pas : une intégration n’a pas à les déclarer.

## Architecture

Monorepo npm en Domain-Driven Design ; le détail vit dans [CLAUDE.md](CLAUDE.md).

```
packages/core   @todo/core — domaine pur partagé (entités, positions, parseur)
apps/api        Fastify + SQLite : API REST, Web Push, résumé quotidien
apps/web        React + Vite + Tailwind + Vibe Design : la PWA
```

Le domaine est partagé, pas dupliqué : le calcul des positions du
glisser-déposer et l’analyse de la saisie rapide tournent à l’identique dans le
navigateur et sur le serveur.

## Sauvegarde

```bash
docker compose exec todo node -e "require('better-sqlite3')('/data/todo.db',{readonly:true}).prepare('VACUUM INTO ?').run('/data/backup.db')"
docker compose cp todo:/data/backup.db ./todo-backup.db
```

En local : `npm run backup -w @todo/api`.
