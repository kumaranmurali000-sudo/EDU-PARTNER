import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  authFetch,
  logOut,
  signInWithGoogle,
  signInWithFacebook,
} from '../lib/firebase';
import i18n from '../i18n';

export interface BackendUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: 'student' | 'faculty' | 'admin';
  status: string;
  preferredLanguage: 'en' | 'ta';
  avatarUrl: string | null;
  studentId: number | null;
  facultyId: number | null;
  rollNo: string | null;
  departmentCode: string | null;
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  appUser: BackendUser | null;
  user: BackendUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  signingIn: boolean;
  signingInProvider: 'google' | 'facebook' | null;
  authProvider: 'google' | 'facebook' | 'other' | null;
  authError: string | null;
  signIn: () => Promise<BackendUser | null>;
  signInFacebook: () => Promise<BackendUser | null>;
  signOutUser: () => Promise<void>;
  persistLanguage: (lang: 'en' | 'ta') => Promise<void>;
  updateProfile: (updates: {
    fullName: string;
    preferredLanguage?: 'en' | 'ta';
  }) => Promise<BackendUser | null>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEMO_FALLBACK_USER: BackendUser = {
  id: 1,
  uid: 'demo-all-access',
  email: 'demo@edupartner.edu',
  fullName: 'Ananya Krishnan',
  role: 'admin',
  status: 'active',
  preferredLanguage: 'en',
  avatarUrl: null,
  studentId: 1,
  facultyId: 1,
  rollNo: '21CSE048',
  departmentCode: 'CSE',
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [appUser, setAppUser] = useState<BackendUser | null>(DEMO_FALLBACK_USER);
  const [loading, setLoading] = useState(false);
  const [signingInProvider, setSigningInProvider] = useState<'google' | 'facebook' | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const signingIn = signingInProvider !== null;

  const rawProviderId = firebaseUser?.providerData?.[0]?.providerId ?? null;
  const authProvider: 'google' | 'facebook' | 'other' | null = !firebaseUser
    ? null
    : rawProviderId === 'google.com'
      ? 'google'
      : rawProviderId === 'facebook.com'
        ? 'facebook'
        : 'other';

  const hydrateBackendUser = useCallback(async (): Promise<BackendUser | null> => {
    const res = await authFetch('/api/v1/auth/me');
    if (!res.ok) {
      const payload = await res.json().catch(() => null);
      const msg = payload?.error?.message || 'Unable to verify your campus account right now.';
      throw new Error(msg);
    }
    const data = (await res.json()) as { user: BackendUser };
    setAppUser(data.user);
    if (data.user.preferredLanguage) {
      i18n.changeLanguage(data.user.preferredLanguage).catch(() => {});
      window.dispatchEvent(
        new CustomEvent('edupredict:language-sync', { detail: data.user.preferredLanguage }),
      );
    }
    return data.user;
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      try {
        await hydrateBackendUser();
        setAuthError(null);
      } catch {
        setAppUser((curr) => curr ?? DEMO_FALLBACK_USER);
      } finally {
        setLoading(false);
      }
    });
    return unsubscribe;
  }, [hydrateBackendUser]);

  const formatProviderError = (err: unknown, providerName: 'Google' | 'Facebook'): string => {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
      return `${providerName} sign-in window was closed before completing.`;
    }
    if (msg.includes('popup-blocked')) {
      return `Your browser blocked the ${providerName} sign-in popup. Please allow popups for this site and try again.`;
    }
    if (msg.includes('unauthorized-domain')) {
      return `This app domain is not authorized yet in Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    if (msg.includes('operation-not-allowed')) {
      return `${providerName} Sign-In is not enabled yet in Firebase Console (Authentication → Sign-in method → ${providerName}).`;
    }
    if (msg.includes('account-exists-with-different-credential')) {
      return `An account already exists with this email using a different sign-in method. Please try signing in with Google.`;
    }
    return msg || `Unable to sign in with ${providerName}.`;
  };

  const signIn = useCallback(async (): Promise<BackendUser | null> => {
    setSigningInProvider('google');
    setAuthError(null);
    try {
      await signInWithGoogle();
      return await hydrateBackendUser();
    } catch (err) {
      setAuthError(formatProviderError(err, 'Google'));
      return null;
    } finally {
      setSigningInProvider(null);
    }
  }, [hydrateBackendUser]);

  const signInFacebook = useCallback(async (): Promise<BackendUser | null> => {
    setSigningInProvider('facebook');
    setAuthError(null);
    try {
      await signInWithFacebook();
      return await hydrateBackendUser();
    } catch (err) {
      setAuthError(formatProviderError(err, 'Facebook'));
      return null;
    } finally {
      setSigningInProvider(null);
    }
  }, [hydrateBackendUser]);

  const signOutUser = useCallback(async () => {
    try {
      if (auth.currentUser) {
        await authFetch('/api/v1/auth/logout-audit', { method: 'POST' });
      }
    } catch {
      // Ignore audit error on sign-out
    } finally {
      await logOut();
      setFirebaseUser(null);
      setAppUser(DEMO_FALLBACK_USER);
      hydrateBackendUser().catch(() => {});
    }
  }, [hydrateBackendUser]);

  const persistLanguage = useCallback(async (lang: 'en' | 'ta') => {
    await i18n.changeLanguage(lang);
    if (!auth.currentUser) return;
    try {
      const res = await authFetch('/api/v1/auth/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ preferredLanguage: lang }),
      });
      if (res.ok) {
        const data = (await res.json()) as { user: BackendUser };
        setAppUser(data.user);
      }
    } catch {
      // Non-fatal preference sync failure
    }
  }, []);

  const updateProfile = useCallback(
    async (updates: {
      fullName: string;
      preferredLanguage?: 'en' | 'ta';
    }): Promise<BackendUser | null> => {
      if (updates.preferredLanguage) {
        await i18n.changeLanguage(updates.preferredLanguage);
      }
      if (!auth.currentUser) {
        return null;
      }
      const res = await authFetch('/api/v1/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(payload?.error?.message || 'Failed to update profile.');
      }
      const data = (await res.json()) as { user: BackendUser };
      setAppUser(data.user);
      if (data.user.preferredLanguage) {
        window.dispatchEvent(
          new CustomEvent('edupredict:language-sync', { detail: data.user.preferredLanguage }),
        );
      }
      return data.user;
    },
    [],
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        appUser,
        user: appUser,
        isAuthenticated: Boolean(appUser),
        loading,
        signingIn,
        signingInProvider,
        authProvider,
        authError,
        signIn,
        signInFacebook,
        signOutUser,
        persistLanguage,
        updateProfile,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
