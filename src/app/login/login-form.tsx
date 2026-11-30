'use client';

import { useActionState } from 'react';
import { loginAction, type LoginState } from './actions';

export function LoginForm() {
  const [state, formAction, pending] = useActionState<LoginState | null, FormData>(loginAction, null);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="username" className="block text-xs text-muted mb-1">
          Username
        </label>
        <input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          required
          className="w-full h-11 px-3 rounded-md border border-line-strong bg-surface text-ink text-sm"
        />
      </div>
      <div>
        <label htmlFor="password" className="block text-xs text-muted mb-1">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="w-full h-11 px-3 rounded-md border border-line-strong bg-surface text-ink text-sm"
        />
      </div>

      {state?.error && (
        <p role="alert" className="text-sm text-danger-ink bg-danger-bg border border-danger-line rounded-md px-3 py-2">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full h-11 rounded-md bg-accent hover:bg-accent-hover text-white text-sm font-medium disabled:opacity-60"
      >
        {pending ? 'Memproses…' : 'Masuk'}
      </button>
    </form>
  );
}
