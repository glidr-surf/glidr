import { type FormEvent, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

const TURNSTILE_SITE_KEY: string | undefined = import.meta.env.VITE_TURNSTILE_SITE_KEY;
const VERIFY_TIMEOUT_MS = 15_000;

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (token: string) => void;
          'error-callback'?: () => void;
          'expired-callback'?: () => void;
          appearance?: 'always' | 'execute' | 'interaction-only';
          theme?: 'light' | 'dark' | 'auto';
        }
      ) => string;
      reset: (id?: string) => void;
    };
  }
}

type Signup =
  | { status: 'filling'; token: string | null; failed: boolean }
  | { status: 'verifying'; email: string }
  | { status: 'sending'; email: string; token: string }
  | { status: 'done' };

const UNVERIFIED = { status: 'filling', token: TURNSTILE_SITE_KEY ? null : '' } as const;
const FAILED: Signup = { ...UNVERIFIED, failed: true };

export default function WaitlistForm() {
  const [signup, setSignup] = useState<Signup>({ ...UNVERIFIED, failed: false });
  const widgetBox = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string>(undefined);
  const busy = signup.status === 'verifying' || signup.status === 'sending';

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    const loseToken = () =>
      setSignup((now) => {
        if (now.status === 'filling') return { ...now, ...UNVERIFIED };
        return now.status === 'verifying' ? FAILED : now;
      });
    const poll = setInterval(() => {
      if (!window.turnstile || !widgetBox.current) return;
      clearInterval(poll);
      widgetId.current = window.turnstile.render(widgetBox.current, {
        sitekey: TURNSTILE_SITE_KEY,
        appearance: 'interaction-only',
        callback: (token) =>
          setSignup((now) => {
            if (now.status === 'filling') return { ...now, token };
            return now.status === 'verifying' ? { status: 'sending', email: now.email, token } : now;
          }),
        'error-callback': loseToken,
        'expired-callback': loseToken,
      });
    }, 200);
    return () => clearInterval(poll);
  }, []);

  useEffect(() => {
    if (signup.status === 'verifying') {
      const giveUp = setTimeout(() => setSignup(FAILED), VERIFY_TIMEOUT_MS);
      return () => clearTimeout(giveUp);
    }
    if (signup.status === 'sending') {
      const { email, token } = signup;
      supabase.invoke('waitlist-signup', { email, token }).then(
        () => setSignup({ status: 'done' }),
        () => {
          setSignup(FAILED);
          if (widgetId.current) window.turnstile?.reset(widgetId.current);
        },
      );
    }
  }, [signup]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (signup.status !== 'filling') return;
    const email = String(new FormData(e.currentTarget).get('email')).trim();
    const { token } = signup;
    setSignup(token === null ? { status: 'verifying', email } : { status: 'sending', email, token });
  }

  return (
    <div className="max-w-[440px]">
      <div className="font-mono text-label uppercase text-bg/80 mb-md">
        Sign up for alpha testing
      </div>

      {signup.status === 'done' ? (
        <p className="font-mono text-body-s font-medium text-bg leading-relaxed">
          You're in. Check your inbox for your TestFlight invite.
        </p>
      ) : (
        <>
          <form onSubmit={handleSubmit} className="flex gap-sm">
            <input type="text" name="_gotcha" className="hidden" tabIndex={-1} autoComplete="off" />
            <input
              type="email"
              name="email"
              required
              placeholder="Your email"
              className="flex-1 min-w-0 h-[56px] px-lg border-[2.5px] border-border bg-bg font-body text-body-m text-text outline-none placeholder:text-text-mid focus:border-yellow"
            />
            <button
              type="submit"
              disabled={busy}
              className="font-display text-body-l tracking-[2px] px-xl h-[56px] bg-yellow text-text border-[2.5px] border-border cursor-pointer disabled:opacity-50 hover:bg-bg transition-colors duration-200"
            >
              {busy ? '...' : 'JOIN'}
            </button>
          </form>
          <div ref={widgetBox} className="empty:hidden mt-md" />
          {signup.status === 'filling' && signup.failed && (
            <p className="font-mono text-micro mt-md text-bg font-bold">
              Something went wrong. Try again.
            </p>
          )}
        </>
      )}
    </div>
  );
}
