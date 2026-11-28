import { useId, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from '../components/ThemeToggle';
import Logo from '../components/Logo';
import Button from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';
import { describedBy } from '../components/ui/fieldUtils';

const DEMO = { email: 'demo@bolobill.local', password: 'demo123' };

const tab = (active) =>
  `flex-1 rounded-xs py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
    active ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)]' : 'text-ink-2 hover:text-ink'
  }`;

export default function Login() {
  const { login, register } = useAuth();
  const [params, setParams] = useSearchParams();
  const mode = params.get('mode') === 'signup' ? 'signup' : 'login';
  const isSignup = mode === 'signup';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const emailRef = useRef(null);
  const uid = useId();

  function switchMode(next) {
    setParams(next === 'signup' ? { mode: 'signup' } : {}, { replace: true });
    setError('');
  }

  function useDemo() {
    setEmail(DEMO.email);
    setPassword(DEMO.password);
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isSignup) await register(name.trim(), email.trim(), password);
      else await login(email.trim(), password);
    } catch (err) {
      setError(
        err.status === 401 || err.status === 400
          ? 'That email and password don’t match. Check both and try again.'
          : err.status === 409
            ? 'An account with this email already exists. Log in instead.'
            : err.message || 'Something went wrong. Try again in a moment.'
      );
      emailRef.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-page px-4 py-10">
      <ThemeToggle className="fixed right-4 top-4 z-20" />

      <main id="main" className="mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-sm flex-col justify-center">
        <Link to="/" className="mx-auto rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
          <Logo size="lg" />
        </Link>

        <form onSubmit={handleSubmit} noValidate className="mt-8 rounded-lg border border-line bg-surface p-6">
          <div role="tablist" aria-label="Log in or sign up" className="flex rounded-sm bg-surface-2 p-1">
            <button type="button" role="tab" aria-selected={!isSignup} onClick={() => switchMode('login')} className={tab(!isSignup)}>
              Log In
            </button>
            <button type="button" role="tab" aria-selected={isSignup} onClick={() => switchMode('signup')} className={tab(isSignup)}>
              Sign Up
            </button>
          </div>

          <h1 className="mt-5 text-lg font-semibold text-ink">{isSignup ? 'Create your account' : 'Welcome back'}</h1>

          <div className="mt-4 space-y-4">
            {isSignup && (
              <Field id={`${uid}-name`} label="Name">
                <Input
                  id={`${uid}-name`}
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
            )}

            <Field id={`${uid}-email`} label="Email" error={error}>
              <Input
                ref={emailRef}
                id={`${uid}-email`}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                required
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy(`${uid}-email`, { error })}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>

            <Field id={`${uid}-password`} label="Password">
              <Input
                id={`${uid}-password`}
                name="password"
                type="password"
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                required
                minLength={isSignup ? 6 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
          </div>

          <Button type="submit" loading={busy} className="mt-6 w-full">
            {busy ? (isSignup ? 'Creating account…' : 'Logging in…') : isSignup ? 'Create Account' : 'Log In'}
          </Button>

          {!isSignup && (
            <p className="mt-4 text-center text-xs text-ink-3">
              Just looking?{' '}
              <button type="button" onClick={useDemo} className="font-medium text-accent underline-offset-2 hover:underline">
                Use the demo account
              </button>
            </p>
          )}
        </form>
      </main>
    </div>
  );
}
