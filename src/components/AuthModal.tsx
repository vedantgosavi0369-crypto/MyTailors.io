'use client';

import React, { useState } from 'react';
import {
  X,
  Mail,
  Lock,
  LogOut,
  Cloud,
  CloudOff,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Loader2,
  User,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const {
    user,
    isConfigured,
    signInWithPassword,
    signUpWithPassword,
    signOut,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        const { error } = await signInWithPassword(trimmedEmail, password);
        if (error) {
          setErrorMessage(error.message || 'Failed to sign in. Please check your credentials.');
        } else {
          setSuccessMessage('Successfully signed in! Your profiles and fits are synced.');
          setTimeout(() => {
            onClose();
          }, 1200);
        }
      } else {
        const { error, user: newUser } = await signUpWithPassword(trimmedEmail, password);
        if (error) {
          setErrorMessage(error.message || 'Failed to create account. Please try again.');
        } else {
          if (newUser && newUser.identities && newUser.identities.length === 0) {
            setErrorMessage('An account with this email already exists.');
          } else {
            setSuccessMessage('Account created! Please check your email to confirm if required, or sign in.');
            setTimeout(() => {
              setMode('signin');
            }, 1800);
          }
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred.';
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const { error } = await signOut();
      if (error) {
        setErrorMessage(error.message);
      } else {
        setSuccessMessage('Successfully signed out.');
        setTimeout(() => {
          onClose();
        }, 800);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090b]/80 backdrop-blur-md animate-in fade-in duration-150">
      <div
        className="relative w-full max-w-md rounded-3xl border border-[#2a2621] bg-[#121216] p-6 sm:p-8 shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-5 top-5 rounded-full p-1.5 text-[#a8a196] hover:bg-[#1a1a21] hover:text-[#f4efea] transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3.5 mb-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1e1c18] border border-[#c5a880]/40 text-[#c5a880]">
            {isConfigured ? <Cloud className="h-5 w-5" /> : <CloudOff className="h-5 w-5" />}
          </div>
          <div>
            <h3 id="auth-modal-title" className="font-serif text-lg font-normal text-[#f4efea]">
              {user
                ? 'Atelier Account & Sync'
                : mode === 'signin'
                ? 'Sign In to trialRoom'
                : 'Create Atelier Account'}
            </h3>
            <p className="text-xs text-[#a8a196]">
              {isConfigured
                ? 'Cloud Sync connects to PostgreSQL'
                : 'Guest Mode active — all data stored locally'}
            </p>
          </div>
        </div>

        {/* Unconfigured Notice */}
        {!isConfigured && (
          <div className="mb-5 rounded-2xl border border-[#3d3832] bg-[#1c1b18] p-4 text-xs text-[#d4c3b3]">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#c5a880] mt-0.5" />
              <div>
                <p className="font-semibold text-[#f4efea]">Local Guest Atelier Active</p>
                <p className="mt-1 text-[#a8a196] leading-relaxed">
                  Supabase environment variables are optional. All body measurements, size findings, and calibration data work 100% locally in your browser with zero latency.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* User is Authenticated */}
        {user ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#23201c] bg-[#0e0e12] p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1e1c18] border border-[#c5a880]/40 text-[#c5a880] font-bold">
                  {user.email?.charAt(0).toUpperCase() || <User className="h-5 w-5" />}
                </div>
                <div className="overflow-hidden">
                  <p className="text-sm font-medium text-[#f4efea] truncate">
                    {user.email}
                  </p>
                  <p className="text-[11px] text-[#a8a196] truncate">
                    ID: {user.id}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-[#9ec4a7]">
                <CheckCircle2 className="h-4 w-4" />
                <span>Cloud sync connected to PostgreSQL</span>
              </div>
            </div>

            {errorMessage && (
              <div className="rounded-xl bg-[#261414] border border-[#472d2d] p-3 text-xs text-[#e08a8a]">
                {errorMessage}
              </div>
            )}

            {successMessage && (
              <div className="rounded-xl bg-[#14261a] border border-[#2d4734] p-3 text-xs text-[#9ec4a7]">
                {successMessage}
              </div>
            )}

            <button
              onClick={handleSignOut}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-[#2d2924] bg-[#141419] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#d4c3b3] hover:bg-[#1a1a21] transition-colors disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#a8a196]" />
              ) : (
                <LogOut className="h-4 w-4 text-[#a8a196]" />
              )}
              Sign Out
            </button>
          </div>
        ) : (
          /* Sign-in / Sign-up Form */
          <div>
            {/* Tabs */}
            <div className="flex border-b border-[#23201c] mb-5">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMessage(null);
                  setSuccessMessage(null);
                }}
                className={`flex-1 pb-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-colors ${
                  mode === 'signin'
                    ? 'border-[#c5a880] text-[#c5a880]'
                    : 'border-transparent text-[#a8a196] hover:text-[#f4efea]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMessage(null);
                  setSuccessMessage(null);
                }}
                className={`flex-1 pb-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-colors ${
                  mode === 'signup'
                    ? 'border-[#c5a880] text-[#c5a880]'
                    : 'border-transparent text-[#a8a196] hover:text-[#f4efea]'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#c5a880] mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 h-4 w-4 text-[#a8a196]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#2d2924] bg-[#09090b] pl-10 pr-3.5 py-2.5 text-xs text-[#f4efea] placeholder-[#6e685f] focus:border-[#c5a880] focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#c5a880] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 h-4 w-4 text-[#a8a196]" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-[#2d2924] bg-[#09090b] pl-10 pr-3.5 py-2.5 text-xs text-[#f4efea] placeholder-[#6e685f] focus:border-[#c5a880] focus:outline-hidden"
                  />
                </div>
                <p className="mt-1 text-[10px] text-[#a8a196]">Minimum 6 characters</p>
              </div>

              {errorMessage && (
                <div className="flex items-start gap-2 rounded-xl bg-[#261414] border border-[#472d2d] p-3 text-xs text-[#e08a8a]">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div className="flex items-start gap-2 rounded-xl bg-[#14261a] border border-[#2d4734] p-3 text-xs text-[#9ec4a7]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{successMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !isConfigured}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#c5a880] hover:bg-[#d8c09d] text-[#09090b] px-4 py-3 text-xs font-semibold uppercase tracking-wider shadow-md transition-all disabled:opacity-40 disabled:cursor-not-allowed mt-2"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#09090b]" />
                ) : (
                  <Sparkles className="h-4 w-4 text-[#09090b]" />
                )}
                {mode === 'signin' ? 'Sign In to Atelier' : 'Create Atelier Account'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
