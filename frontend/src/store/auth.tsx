import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getAuth } from '../lib/neon';
import { api, setTokenGetter } from '../lib/api';
import { t } from '../i18n';

export type AuthUser = { id: string; email: string; name: string };

type AuthState = {
  /** True until the first session check finishes. */
  checking: boolean;
  user: AuthUser | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (name: string, email: string, password: string) => Promise<string | null>;
  /** Emails a code for setting a new password. */
  sendResetCode: (email: string) => Promise<string | null>;
  /** Sets a new password with the emailed code, then signs in. */
  resetPassword: (email: string, code: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  /** Checks the password, then deletes the account with everything in it. */
  deleteAccount: (password: string) => Promise<string | null>;
};

const Ctx = createContext<AuthState | null>(null);

type Answer = Promise<{ error?: unknown } | null>;
/** The email-code methods of Neon Auth. They exist on the client but not in its default type. */
type EmailOtp = {
  sendVerificationOtp: (body: { email: string; type: 'forget-password' }) => Answer;
  resetPassword: (body: { email: string; otp: string; password: string }) => Answer;
};

/** The message for a failed email-code request. */
function otpMessage(error: unknown, fallback: string): string {
  const e = error as { code?: string; status?: number } | null;
  const code = e?.code?.toUpperCase() ?? '';
  if (code.includes('TOO_MANY') || e?.status === 429) return t('reset.err.tooMany');
  return e?.status || e?.code ? fallback : t('auth.err.network'); // no status: the request never got an answer
}

type SessionData = { user?: { id?: string; email?: string; name?: string }; session?: { token?: string } } | null;

function toUser(data: unknown): AuthUser | null {
  const u = (data as SessionData)?.user;
  if (!u?.id) return null;
  return { id: u.id, email: u.email ?? '', name: u.name ?? '' };
}

function messageOf(error: unknown, fallback: string): string {
  const e = error as { message?: string; status?: number; code?: string } | null;
  if (!e) return fallback;
  if (e.code === 'INVALID_EMAIL_OR_PASSWORD' || e.status === 401) return t('auth.err.wrong');
  if (e.code === 'USER_ALREADY_EXISTS' || e.code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL') {
    return t('auth.err.exists');
  }
  if (e.code === 'PASSWORD_TOO_SHORT') return t('auth.err.tooShort');
  return e.message || fallback;
}

// Every backend call carries the user's short-lived Neon Auth JWT. The auth client caches
// the session and refreshes the token when it expires.
setTokenGetter(async () => {
  try {
    const { auth } = await getAuth();
    const { data } = await auth.getSession();
    return (data as SessionData)?.session?.token ?? null;
  } catch {
    return null;
  }
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);

  const refresh = useCallback(async () => {
    try {
      const { auth } = await getAuth();
      const { data } = await auth.getSession();
      setUser(toUser(data));
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setChecking(false));
  }, [refresh]);

  const signIn: AuthState['signIn'] = useCallback(
    async (email, password) => {
      try {
        const { auth } = await getAuth();
        const { error } = await auth.signIn.email({ email: email.trim(), password });
        if (error) return messageOf(error, t('auth.err.signIn'));
        await refresh();
        return null;
      } catch (e) {
        return messageOf(e, t('auth.err.network'));
      }
    },
    [refresh],
  );

  const signUp: AuthState['signUp'] = useCallback(
    async (name, email, password) => {
      try {
        const { auth } = await getAuth();
        const { error } = await auth.signUp.email({ name: name.trim(), email: email.trim(), password });
        if (error) return messageOf(error, t('auth.err.signUp'));
        await refresh();
        return null;
      } catch (e) {
        return messageOf(e, t('auth.err.network'));
      }
    },
    [refresh],
  );

  const sendResetCode: AuthState['sendResetCode'] = useCallback(async (email) => {
    try {
      const { auth } = await getAuth();
      const otp = (auth as unknown as { emailOtp: EmailOtp }).emailOtp;
      const res = await otp.sendVerificationOtp({ email: email.trim(), type: 'forget-password' });
      return res?.error ? otpMessage(res.error, t('reset.err.send')) : null;
    } catch (e) {
      return otpMessage(e, t('reset.err.send'));
    }
  }, []);

  const resetPassword: AuthState['resetPassword'] = useCallback(
    async (email, code, password) => {
      try {
        const { auth } = await getAuth();
        const otp = (auth as unknown as { emailOtp: EmailOtp }).emailOtp;
        const res = await otp.resetPassword({ email: email.trim(), otp: code.trim(), password });
        if (res?.error) return otpMessage(res.error, t('reset.err.code'));
      } catch (e) {
        return otpMessage(e, t('reset.err.code'));
      }
      return signIn(email, password);
    },
    [signIn],
  );

  const signOut = useCallback(async () => {
    try {
      const { auth } = await getAuth();
      await auth.signOut();
    } finally {
      setUser(null);
    }
  }, []);

  const email = user?.email;
  const deleteAccount: AuthState['deleteAccount'] = useCallback(
    async (password) => {
      if (!email) return t('auth.err.network');
      try {
        // Signing in again checks the password. The user in the app stays the same, so nothing reloads.
        const { auth } = await getAuth();
        const { error } = await auth.signIn.email({ email, password });
        if (error) return messageOf(error, t('auth.err.signIn'));
      } catch (e) {
        return messageOf(e, t('auth.err.network'));
      }
      try {
        await api('/api/account', { method: 'DELETE' });
      } catch {
        return t('account.err.delete');
      }
      await signOut().catch(() => {}); // the session is already gone on the server
      return null;
    },
    [email, signOut],
  );

  const value = useMemo(() => ({ checking, user, signIn, signUp, sendResetCode, resetPassword, signOut, deleteAccount }), [checking, user, signIn, signUp, sendResetCode, resetPassword, signOut, deleteAccount]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
