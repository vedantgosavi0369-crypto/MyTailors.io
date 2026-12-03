'use client';

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  ReactNode,
} from 'react';
import type { User, Session, AuthError } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isConfigured: boolean;
  signInWithPassword: (email: string, password: string) => Promise<{ error: AuthError | Error | null }>;
  signUpWithPassword: (
    email: string,
    password: string
  ) => Promise<{ error: AuthError | Error | null; user: User | null }>;
  signOut: () => Promise<{ error: AuthError | Error | null }>;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);

  const configured = useMemo(() => isSupabaseConfigured(), []);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    // Fetch initial session
    client.auth
      .getSession()
      .then(({ data: { session: initialSession }, error }) => {
        if (!isMounted) return;
        if (error) {
          console.warn('[trialRoom Auth] Error fetching initial session:', error.message);
        }
        setSession(initialSession);
        setUser(initialSession?.user ?? null);
        setLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.warn('[trialRoom Auth] getSession exception:', err);
        setLoading(false);
      });

    // Subscribe to auth state changes
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, currentSession) => {
      if (!isMounted) return;
      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      setLoading(false);
    });

    return () => {
      isMounted = false;
      subscription?.unsubscribe();
    };
  }, [configured]);

  const signInWithPassword = useCallback(
    async (email: string, password: string) => {
      const client = getSupabaseClient();
      if (!client) {
        return {
          error: new Error(
            'Supabase cloud credentials are not configured. Running in local offline guest mode.'
          ),
        };
      }

      try {
        const { error } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        return { error };
      } catch (err: any) {
        return { error: err || new Error('Authentication request failed') };
      }
    },
    []
  );

  const signUpWithPassword = useCallback(
    async (email: string, password: string) => {
      const client = getSupabaseClient();
      if (!client) {
        return {
          user: null,
          error: new Error(
            'Supabase cloud credentials are not configured. Running in local offline guest mode.'
          ),
        };
      }

      try {
        const { data, error } = await client.auth.signUp({
          email: email.trim(),
          password,
        });
        return { user: data?.user ?? null, error };
      } catch (err: any) {
        return { user: null, error: err || new Error('Registration request failed') };
      }
    },
    []
  );

  const signOut = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) {
      setUser(null);
      setSession(null);
      return { error: null };
    }

    try {
      const { error } = await client.auth.signOut();
      if (!error) {
        setUser(null);
        setSession(null);
      }
      return { error };
    } catch (err: any) {
      return { error: err || new Error('Sign out request failed') };
    }
  }, []);

  const openAuthModal = useCallback(() => setIsAuthModalOpen(true), []);
  const closeAuthModal = useCallback(() => setIsAuthModalOpen(false), []);

  const contextValue = useMemo<AuthContextType>(
    () => ({
      user,
      session,
      loading,
      isConfigured: configured,
      signInWithPassword,
      signUpWithPassword,
      signOut,
      isAuthModalOpen,
      openAuthModal,
      closeAuthModal,
    }),
    [
      user,
      session,
      loading,
      configured,
      signInWithPassword,
      signUpWithPassword,
      signOut,
      isAuthModalOpen,
      openAuthModal,
      closeAuthModal,
    ]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

const DEFAULT_AUTH_CONTEXT: AuthContextType = {
  user: null,
  session: null,
  loading: false,
  isConfigured: false,
  signInWithPassword: async () => ({ user: null, session: null, error: null }),
  signUpWithPassword: async () => ({ user: null, session: null, error: null }),
  signOut: async () => ({ error: null }),
  isAuthModalOpen: false,
  openAuthModal: () => {},
  closeAuthModal: () => {},
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
    return DEFAULT_AUTH_CONTEXT;
  }
  return context;
}
