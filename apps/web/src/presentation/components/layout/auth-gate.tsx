import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogIn } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { ApiError } from '@/infrastructure/http/client';
import { systemApi } from '@/infrastructure/system/system-api';
import { ScanBackdrop } from 'vibe-design';

export const authKeys = { status: ['auth', 'status'] as const };

/**
 * Affiche l’écran de saisie du mot de passe tant que la session n’est pas
 * ouverte. Quand aucun `APP_PASSWORD` n’est configuré côté serveur, cet écran
 * ne s’affiche jamais : l’instance est alors en mode réseau de confiance.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { data: status, isPending } = useQuery({
    queryKey: authKeys.status,
    queryFn: () => systemApi.authStatus(),
    retry: false,
    staleTime: Infinity,
  });

  if (isPending) {
    return <div className="min-h-dvh" />;
  }

  if (status?.authRequired && !status.authenticated) return <LoginScreen />;

  return <>{children}</>;
}

function LoginScreen() {
  const client = useQueryClient();
  const [password, setPassword] = useState('');

  const login = useMutation({
    mutationFn: (value: string) => systemApi.login(value),
    onSuccess: () => void client.invalidateQueries({ queryKey: authKeys.status }),
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (password.length > 0) login.mutate(password);
  };

  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <form
        onSubmit={handleSubmit}
        className="panel relative grid w-full max-w-sm gap-5 overflow-hidden p-7"
      >
        <ScanBackdrop />
        <div className="relative flex items-center gap-3">
          <img src="/logo.svg" alt="" className="size-10" />
          <div>
            <h1 className="font-display text-2xl font-semibold uppercase leading-none tracking-tight glow">
              Todo
            </h1>
            <p className="label mt-1 !text-[9px]">tâches du quotidien</p>
          </div>
        </div>
        <p className="relative text-sm text-muted">
          Cette instance est protégée par un mot de passe.
        </p>

        <label className="relative grid gap-1.5">
          <span className="label !text-[9.5px]">Mot de passe</span>
          <input
            type="password"
            autoFocus
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={!!login.error}
            aria-describedby={login.error ? 'login-error' : undefined}
          />
        </label>

        {login.error && (
          <p id="login-error" role="alert" className="relative -mt-2 text-sm text-bad">
            {login.error instanceof ApiError ? login.error.message : 'Connexion impossible'}
          </p>
        )}

        <button
          type="submit"
          className="btn btn-primary relative w-full !py-2.5"
          disabled={login.isPending}
        >
          <LogIn className="size-4" />
          {login.isPending ? 'Connexion…' : 'Se connecter'}
        </button>
      </form>
    </main>
  );
}
