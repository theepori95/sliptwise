import { useCallback, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { DEMO_USER } from '../data/demoSeed';
import { upsertUserProfile } from '../data/firestoreGroupRepository';
import type { UserProfile } from '../domain/types';
import { getFirebaseAuth, isFirebaseConfigured, testConnection } from '../lib/firebase';

export type AuthMode = 'signed_out' | 'firebase' | 'demo';

const DEMO_SESSION_KEY = 'splitwise_club_demo_session';

function mapFirebaseUser(user: User): UserProfile {
  return {
    uid: user.uid,
    displayName: user.displayName?.trim() || user.email?.split('@')[0] || 'Roommate',
    email: user.email ?? '',
  };
}

function humanizeAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Sign in.';
    case 'auth/weak-password':
      return 'Choose a password with at least 6 characters.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Use Google Sign-In or open the app directly.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing.';
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by the browser. Allow pop-ups for this site or open the app directly.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
  }
}

export function useAuthCubit() {
  const [authReady, setAuthReady] = useState(false);
  const [mode, setMode] = useState<AuthMode>('signed_out');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autoStartDemo = params.get('autostart') === '1';

    if (autoStartDemo) {
      setMode('demo');
      setUser(DEMO_USER);
      setAuthReady(true);
      try {
        window.localStorage.setItem(DEMO_SESSION_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      return;
    }

    const auth = getFirebaseAuth();
    if (!isFirebaseConfigured || !auth) {
      const hasDemoSession = (() => {
        try {
          return window.localStorage.getItem(DEMO_SESSION_KEY) === '1';
        } catch {
          return false;
        }
      })();
      if (hasDemoSession) {
        setMode('demo');
        setUser(DEMO_USER);
      }
      setAuthReady(true);
      return;
    }

    testConnection().catch(() => {});

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const profile = mapFirebaseUser(fbUser);
        setUser(profile);
        setMode('firebase');
        setError(null);
        upsertUserProfile(profile).catch(() => {});
      } else {
        const hasDemoSession = (() => {
          try {
            return window.localStorage.getItem(DEMO_SESSION_KEY) === '1';
          } catch {
            return false;
          }
        })();
        if (hasDemoSession) {
          setUser(DEMO_USER);
          setMode('demo');
        } else {
          setUser(null);
          setMode('signed_out');
        }
      }
      setAuthReady(true);
    });

    return () => unsub();
  }, []);

  const enterDemoMode = useCallback(() => {
    setError(null);
    setUser(DEMO_USER);
    setMode('demo');
    try {
      window.localStorage.setItem(DEMO_SESSION_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setError('Firebase is not configured. Open the app directly to track trip expenses.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const profile = mapFirebaseUser(result.user);
      try {
        window.localStorage.removeItem(DEMO_SESSION_KEY);
      } catch {
        // Ignore storage errors
      }
      setUser(profile);
      setMode('firebase');
      await upsertUserProfile(profile);
    } catch (err) {
      setError(humanizeAuthError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setError('Firebase is not configured.');
      return;
    }
    if (!email.trim() || !password) {
      setError('Enter both email and password.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await signInWithEmailAndPassword(auth, email.trim(), password);
      const profile = mapFirebaseUser(result.user);
      try {
        window.localStorage.removeItem(DEMO_SESSION_KEY);
      } catch {
        // Ignore storage errors
      }
      setUser(profile);
      setMode('firebase');
      await upsertUserProfile(profile);
    } catch (err) {
      setError(humanizeAuthError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const signUpWithEmail = useCallback(async (name: string, email: string, password: string) => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setError('Firebase is not configured.');
      return;
    }
    if (!name.trim()) {
      setError('Enter your display name.');
      return;
    }
    if (!email.trim() || password.length < 6) {
      setError('Enter a valid email and a password with at least 6 characters.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(result.user, { displayName: name.trim() });
      const profile: UserProfile = {
        uid: result.user.uid,
        displayName: name.trim(),
        email: result.user.email ?? email.trim(),
      };
      try {
        window.localStorage.removeItem(DEMO_SESSION_KEY);
      } catch {
        // Ignore storage errors
      }
      setUser(profile);
      setMode('firebase');
      await upsertUserProfile(profile);
    } catch (err) {
      setError(humanizeAuthError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    try {
      window.localStorage.removeItem(DEMO_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    if (mode === 'firebase') {
      const auth = getFirebaseAuth();
      if (auth) {
        await firebaseSignOut(auth);
      }
    }
    setUser(null);
    setMode('signed_out');
  }, [mode]);

  const clearError = useCallback(() => setError(null), []);

  return {
    authReady,
    mode,
    user,
    loading,
    error,
    clearError,
    enterDemoMode,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signOut,
  };
}
