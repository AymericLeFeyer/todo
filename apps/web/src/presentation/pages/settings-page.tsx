import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, Check, Copy, LogOut, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useTodayStats } from '@/application/task/task-queries';
import { isBadgeSupported, isStandalone } from '@/infrastructure/pwa/badge';
import {
  getSubscription,
  isPushSupported,
  subscribeToPush,
  unsubscribeFromPush,
} from '@/infrastructure/pwa/push';
import { systemApi } from '@/infrastructure/system/system-api';
import { Notice, Panel, ThemePicker, type Tone } from 'vibe-design';
import { authKeys } from '@/presentation/components/layout/auth-gate';
import { Page } from '@/presentation/components/layout/page';

export function SettingsPage() {
  return (
    <Page kicker="Réglages" title="Réglages">
      <div className="space-y-4 pb-8">
        <NotificationsSection />
        <ApiKeysSection />
        <DisplaySection />
      </div>
    </Page>
  );
}

/**
 * Tout ce qui conditionne la pastille de l’icône est regroupé ici, avec les
 * contraintes iOS expliquées : sans PWA installée ni autorisation accordée,
 * `setAppBadge()` reste sans effet, et c’est la première source de confusion.
 */
function NotificationsSection() {
  const client = useQueryClient();
  const { data: stats } = useTodayStats();

  const { data: server } = useQuery({
    queryKey: ['push', 'vapid'],
    queryFn: () => systemApi.vapidPublicKey(),
  });

  const { data: subscription } = useQuery({
    queryKey: ['push', 'subscription'],
    queryFn: () => getSubscription(),
  });

  const enable = useMutation({
    mutationFn: () => subscribeToPush(),
    onSuccess: (status) => {
      void client.invalidateQueries({ queryKey: ['push'] });
      if (status === 'granted') toast.success('Notifications activées');
      else if (status === 'denied')
        toast.error('Autorisation refusée dans les réglages du système');
      else if (status === 'server-disabled') toast.error('Clés VAPID absentes côté serveur');
      else if (status === 'unsupported') toast.error('Ce navigateur ne gère pas les notifications');
    },
    onError: () => toast.error('Activation impossible'),
  });

  const disable = useMutation({
    mutationFn: () => unsubscribeFromPush(),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['push'] });
      toast.success('Notifications désactivées');
    },
  });

  const test = useMutation({
    mutationFn: () => systemApi.sendTestPush(),
    onSuccess: (result) =>
      result.sent > 0
        ? toast.success(`Envoyé à ${result.sent} appareil${result.sent > 1 ? 's' : ''}`)
        : toast.error('Aucun appareil abonné'),
  });

  const standalone = isStandalone();
  const supported = isPushSupported();

  return (
    <Panel title="Notifications et pastille" accent="var(--hud)">
      <div className="space-y-3">
        <Row
          label="Pastille de l’icône"
          tone={!isBadgeSupported() ? 'off' : !standalone ? 'warn' : 'good'}
          value={
            !isBadgeSupported()
              ? 'Non gérée par ce navigateur'
              : !standalone
                ? 'Nécessite l’ajout à l’écran d’accueil'
                : `${stats?.badge ?? 0} tâche${(stats?.badge ?? 0) > 1 ? 's' : ''} affichée${(stats?.badge ?? 0) > 1 ? 's' : ''}`
          }
        />

        {!standalone && (
          <Notice>
            Sur iPhone : bouton <strong>Partager</strong> puis{' '}
            <strong>Sur l’écran d’accueil</strong>. La pastille et les notifications ne fonctionnent
            que depuis l’app ainsi installée, et uniquement en HTTPS.
          </Notice>
        )}

        <Row
          label="Notifications push"
          tone={!supported || server?.enabled === false ? 'off' : subscription ? 'good' : 'warn'}
          value={
            !supported
              ? 'Non gérées'
              : server?.enabled === false
                ? 'Désactivées côté serveur'
                : subscription
                  ? 'Cet appareil est abonné'
                  : 'Cet appareil n’est pas abonné'
          }
        />

        <div className="flex flex-wrap gap-2">
          {subscription ? (
            <button
              type="button"
              className="btn"
              onClick={() => disable.mutate()}
              disabled={disable.isPending}
            >
              <BellOff className="size-4" />
              Désactiver
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => enable.mutate()}
              disabled={!supported || enable.isPending || server?.enabled === false}
            >
              <Bell className="size-4" />
              Activer sur cet appareil
            </button>
          )}

          <button
            type="button"
            className="btn"
            onClick={() => test.mutate()}
            disabled={test.isPending}
          >
            Envoyer un test
          </button>
        </div>

        <p className="text-xs leading-relaxed text-muted">
          iOS n’autorise pas les notifications invisibles : la pastille se met à jour app fermée au
          moment du résumé quotidien envoyé par le serveur, et instantanément dès que l’app est
          ouverte.
        </p>
      </div>
    </Panel>
  );
}

/** Clés utilisées par les intégrations (AyLabs) pour lire et écrire des tâches. */
function ApiKeysSection() {
  const client = useQueryClient();
  const [name, setName] = useState('');
  const [freshKey, setFreshKey] = useState<string | null>(null);

  const { data: keys } = useQuery({
    queryKey: ['api-keys'],
    queryFn: () => systemApi.listApiKeys(),
  });

  const create = useMutation({
    mutationFn: (value: string) => systemApi.createApiKey(value),
    onSuccess: (record) => {
      setFreshKey(record.key);
      setName('');
      void client.invalidateQueries({ queryKey: ['api-keys'] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => systemApi.deleteApiKey(id),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['api-keys'] }),
  });

  return (
    <Panel title="Clés API" accent="var(--hud)">
      <div className="space-y-3">
        <p className="text-sm text-muted">
          À envoyer dans l’en-tête{' '}
          <code className="num rounded bg-panel-2 px-1 text-text">X-API-Key</code> pour lire ou
          écrire des tâches depuis une autre application (AyLabs).
        </p>

        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim()) create.mutate(name.trim());
          }}
        >
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nom de l’intégration"
            aria-label="Nom de l’intégration"
            className="min-w-0 flex-1"
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!name.trim() || create.isPending}
          >
            Créer
          </button>
        </form>

        {freshKey && (
          <div className="space-y-2 rounded-lg border border-hud/40 bg-hud/8 p-3">
            <p className="text-sm font-medium">Copiez cette clé, elle ne sera plus affichée.</p>
            <div className="flex items-center gap-2">
              <code className="num min-w-0 flex-1 truncate rounded bg-bg px-2 py-1.5 text-xs">
                {freshKey}
              </code>
              <button
                type="button"
                className="btn !px-2"
                aria-label="Copier la clé"
                onClick={() => {
                  void navigator.clipboard.writeText(freshKey);
                  toast.success('Clé copiée');
                }}
              >
                <Copy className="size-4" />
              </button>
              <button
                type="button"
                className="btn !px-2"
                aria-label="J’ai copié la clé"
                onClick={() => setFreshKey(null)}
              >
                <Check className="size-4" />
              </button>
            </div>
          </div>
        )}

        <ul className="space-y-1.5">
          {keys?.map((key) => (
            <li
              key={key.id}
              className="flex items-center gap-3 rounded-lg border border-line-soft bg-panel-2/60 px-3 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{key.name}</p>
                <p className="num text-xs text-muted">
                  {key.lastUsedAt
                    ? `Dernier appel le ${new Date(key.lastUsedAt).toLocaleDateString('fr-FR')}`
                    : 'Jamais utilisée'}
                </p>
              </div>
              <button
                type="button"
                className="rounded-md p-2 text-muted transition hover:bg-bad/10 hover:text-bad"
                aria-label={`Supprimer la clé ${key.name}`}
                onClick={() => remove.mutate(key.id)}
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
          {keys?.length === 0 && <li className="text-sm text-muted">Aucune clé</li>}
        </ul>
      </div>
    </Panel>
  );
}

/** Affichage (thème) et session. */
function DisplaySection() {
  const client = useQueryClient();
  const { data: auth } = useQuery({
    queryKey: authKeys.status,
    queryFn: () => systemApi.authStatus(),
    staleTime: Infinity,
  });
  const logout = useMutation({
    mutationFn: () => systemApi.logout(),
    onSuccess: async () => {
      client.clear();
      await client.invalidateQueries({ queryKey: authKeys.status });
    },
  });

  return (
    <Panel title="Affichage" accent="var(--hud)">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm">Thème</span>
        <span className="ml-auto">
          <ThemePicker />
        </span>
      </div>
      {auth?.authRequired && (
        <div className="mt-4 border-t border-line-soft pt-3">
          <button
            type="button"
            className="btn"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            <LogOut className="size-4" />
            Se déconnecter
          </button>
        </div>
      )}
    </Panel>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone: Tone }) {
  const dot: Record<Tone, string> = {
    good: 'bg-good',
    warn: 'bg-warn',
    bad: 'bg-bad',
    off: 'bg-faint',
    info: 'bg-hud',
  };
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-lg border border-line-soft bg-panel-2/60 px-3 py-2.5 text-sm">
      <span className={`size-1.5 shrink-0 rounded-full ${dot[tone]}`} aria-hidden />
      <span>{label}</span>
      <span className="ml-auto text-right text-muted">{value}</span>
    </div>
  );
}
