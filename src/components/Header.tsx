'use client';

import React, { useState } from 'react';
import {
  User,
  Plus,
  History,
  BookOpen,
  ChevronDown,
  Check,
  Mic,
  Cloud,
  LogIn,
  Search,
  Layers,
} from 'lucide-react';
import { Unit, UserProfile } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { AuthModal } from '@/components/AuthModal';
import { isOutfitSearchEnabled } from '@/lib/feature-flags';

interface HeaderProps {
  activeTab?: 'fitting' | 'outfits';
  onSelectTab?: (tab: 'fitting' | 'outfits') => void;
  profiles: UserProfile[];
  activeProfile: UserProfile;
  onSelectProfile: (id: string) => void;
  onOpenNewProfile: () => void;
  onEditActiveProfile: () => void;
  onOpenGuide: () => void;
  onOpenHistory: () => void;
  historyCount: number;
  unit: Unit;
  onToggleUnit: () => void;
  onOpenVoiceAssistant?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab = 'fitting',
  onSelectTab,
  profiles,
  activeProfile,
  onSelectProfile,
  onOpenNewProfile,
  onEditActiveProfile,
  onOpenGuide,
  onOpenHistory,
  historyCount,
  unit,
  onToggleUnit,
  onOpenVoiceAssistant,
}) => {
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const { user } = useAuth();
  const outfitSearchEnabled = isOutfitSearchEnabled();

  return (
    <>
      {/* Top Editorial Ribbon */}
      <div className="w-full bg-[#0e0e12] border-b border-[#23201c] py-1.5 px-4 text-center">
        <p className="text-[10px] tracking-[0.25em] uppercase font-medium text-[#c5a880]">
          Bespoke Precision Fit Atelier • Deterministic Ease Calibration Active
        </p>
      </div>

      <header className="sticky top-0 z-40 w-full border-b border-[#23201c] bg-[#09090b]/90 backdrop-blur-xl transition-colors">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Brand Identity */}
          <div className="flex items-center gap-4">
            <div className="flex flex-col">
              <div className="flex items-baseline gap-2.5">
                <span className="font-serif text-2xl sm:text-3xl font-normal tracking-[0.08em] text-[#f4efea]">
                  VÉLORÉ
                </span>
                <span className="text-[10px] tracking-[0.2em] uppercase font-medium text-[#c5a880] px-2 py-0.5 rounded-full border border-[#c5a880]/30 bg-[#c5a880]/10">
                  trialRoom.ai
                </span>
              </div>
              <p className="text-[10px] tracking-[0.18em] uppercase text-[#a8a196] hidden sm:block mt-0.5">
                Haute Couture & Ready-to-Wear Sizing Engine
              </p>
            </div>
          </div>

          {/* Primary App Navigation Tabs */}
          <nav aria-label="Main Navigation" className="hidden md:flex items-center gap-1 rounded-full border border-[#2d2924] bg-[#141419]/90 p-1 backdrop-blur-md shadow-inner">
            {outfitSearchEnabled && <button
              type="button"
              onClick={() => onSelectTab?.('fitting')}
              className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium tracking-wide transition-all ${
                activeTab === 'fitting'
                  ? 'bg-[#c5a880] text-[#09090b] font-semibold shadow-md'
                  : 'text-[#d4c3b3] hover:text-[#f4efea] hover:bg-[#1a1a21]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Fit Atelier</span>
            </button>}
            <button
              type="button"
              onClick={() => onSelectTab?.('outfits')}
              className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium tracking-wide transition-all ${
                activeTab === 'outfits'
                  ? 'bg-[#c5a880] text-[#09090b] font-semibold shadow-md'
                  : 'text-[#d4c3b3] hover:text-[#f4efea] hover:bg-[#1a1a21]'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              <span>Outfit Search</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[9px] font-bold tracking-wider uppercase ${
                  activeTab === 'outfits'
                    ? 'bg-[#09090b]/20 text-[#09090b]'
                    : 'bg-[#c5a880]/20 text-[#c5a880]'
                }`}
              >
                Multi-Site
              </span>
            </button>
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Metric/Imperial Unit Switcher */}
            <button
              onClick={onToggleUnit}
              title={`Switch to ${unit === 'cm' ? 'Inches' : 'Centimeters'}`}
              className="flex items-center rounded-full border border-[#2d2924] bg-[#141419] px-3 py-1.5 text-[11px] font-medium text-[#d4c3b3] hover:border-[#c5a880]/40 hover:bg-[#1a1a21] transition-all"
            >
              <span
                className={
                  unit === 'cm'
                    ? 'font-bold text-[#c5a880]'
                    : 'text-[#6e685f]'
                }
              >
                CM
              </span>
              <span className="mx-1.5 text-[#3d3832]">|</span>
              <span
                className={
                  unit === 'in'
                    ? 'font-bold text-[#c5a880]'
                    : 'text-[#6e685f]'
                }
              >
                IN
              </span>
            </button>

            {/* Voice Assistant Button */}
            {onOpenVoiceAssistant && (
              <button
                type="button"
                onClick={onOpenVoiceAssistant}
                aria-label="Open Voice Fit Assistant"
                title="Open Voice Fit Assistant"
                className="flex items-center gap-2 rounded-full border border-[#c5a880]/40 bg-[#c5a880]/10 px-3.5 py-1.5 text-[11px] font-medium tracking-wide text-[#e2d5c7] hover:bg-[#c5a880]/20 hover:border-[#c5a880]/60 transition-all shadow-sm"
              >
                <Mic className="h-3.5 w-3.5 text-[#c5a880] animate-pulse" />
                <span>Voice Assistant</span>
              </button>
            )}

            {/* Size & Measurement Guide */}
            <button
              type="button"
              onClick={onOpenGuide}
              className="flex items-center gap-1.5 rounded-full border border-[#2d2924] bg-[#141419] px-3.5 py-1.5 text-[11px] font-medium text-[#d4c3b3] hover:border-[#c5a880]/40 hover:text-[#f4efea] transition-all"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#c5a880]" />
              <span className="hidden sm:inline">Fit Guide</span>
            </button>

            {/* Search History / Dossier */}
            <button
              onClick={onOpenHistory}
              className="relative flex items-center gap-1.5 rounded-full border border-[#2d2924] bg-[#141419] px-3.5 py-1.5 text-[11px] font-medium text-[#d4c3b3] hover:border-[#c5a880]/40 hover:text-[#f4efea] transition-all"
            >
              <History className="h-3.5 w-3.5 text-[#a8a196]" />
              <span className="hidden sm:inline">Dossier</span>
              {historyCount > 0 && (
                <span className="ml-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#c5a880] px-1 text-[10px] font-bold text-[#09090b]">
                  {historyCount}
                </span>
              )}
            </button>

            {/* Supabase Cloud Sync / Auth */}
            <button
              onClick={() => setAuthModalOpen(true)}
              title={
                user
                  ? `Signed in as ${user.email} (Cloud Synced)`
                  : 'Sign in to sync size profiles and calibration data'
              }
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-all ${
                user
                  ? 'border-[#2d4734] bg-[#14261a]/60 text-[#9ec4a7] hover:bg-[#1a3424]'
                  : 'border-[#2d2924] bg-[#141419] text-[#a8a196] hover:text-[#d4c3b3] hover:border-[#c5a880]/40'
              }`}
            >
              {user ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-[#9ec4a7]" />
                  <span className="hidden lg:inline text-[10px] font-semibold">Synced</span>
                </>
              ) : (
                <>
                  <LogIn className="h-3.5 w-3.5 text-[#c5a880]" />
                  <span className="hidden lg:inline">Sign In</span>
                </>
              )}
            </button>

            {/* Profile Selector Dropdown */}
            <div className="relative">
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center gap-2 rounded-full border border-[#2d2924] bg-[#141419] py-1.5 pl-2 pr-3.5 hover:border-[#c5a880]/50 transition-all shadow-sm"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#231f1a] border border-[#c5a880]/40 text-[#c5a880] text-xs font-semibold">
                  {activeProfile?.name?.charAt(0) || 'U'}
                </div>
                <div className="text-left hidden md:block">
                  <p className="text-xs font-medium leading-none text-[#f4efea]">
                    {activeProfile?.name || 'Profile'}
                  </p>
                  <p className="text-[10px] text-[#a8a196] capitalize mt-0.5">
                    {activeProfile?.defaultFitPreference || 'regular'} cut
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[#a8a196]" />
              </button>

              {profileDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setProfileDropdownOpen(false)}
                  />
                  <div className="absolute right-0 mt-3 z-50 w-72 rounded-2xl border border-[#2d2924] bg-[#121216] p-3 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-2 py-1.5 border-b border-[#23201c]">
                      <p className="text-[10px] font-semibold text-[#a8a196] uppercase tracking-[0.2em]">
                        Select Tailored Profile ({profiles.length})
                      </p>
                    </div>

                    <div className="my-2 max-h-60 overflow-y-auto space-y-1">
                      {profiles.map((p) => {
                        const isActive = p.id === activeProfile?.id;
                        return (
                          <div
                            key={p.id}
                            onClick={() => {
                              onSelectProfile(p.id);
                              setProfileDropdownOpen(false);
                            }}
                            className={`flex items-center justify-between rounded-xl px-3 py-2.5 cursor-pointer transition-all ${
                              isActive
                                ? 'bg-[#c5a880]/15 text-[#f4efea] border border-[#c5a880]/30'
                                : 'hover:bg-[#1a1a21] text-[#d4c3b3]'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#221f1a] border border-[#c5a880]/30 text-[11px] font-bold text-[#c5a880]">
                                {p.name.charAt(0)}
                              </div>
                              <div>
                                <p className="text-xs font-medium text-[#f4efea]">{p.name}</p>
                                <p className="text-[10px] text-[#a8a196] capitalize">
                                  {p.measurements.chest}cm chest • {p.measurements.waist}cm waist
                                </p>
                              </div>
                            </div>
                            {isActive && <Check className="h-4 w-4 text-[#c5a880]" />}
                          </div>
                        );
                      })}
                    </div>

                    <div className="border-t border-[#23201c] pt-2 space-y-1">
                      <button
                        onClick={() => {
                          setProfileDropdownOpen(false);
                          onEditActiveProfile();
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#d4c3b3] hover:bg-[#1a1a21] hover:text-[#f4efea] transition-colors"
                      >
                        <User className="h-3.5 w-3.5 text-[#c5a880]" />
                        Edit Active Measurements
                      </button>
                      <button
                        onClick={() => {
                          setProfileDropdownOpen(false);
                          onOpenNewProfile();
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#c5a880] hover:bg-[#c5a880]/10 transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add New Body Profile
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Navigation Tabs Bar */}
        <div className="flex md:hidden items-center justify-center border-t border-[#23201c] py-2 px-3 bg-[#09090b]/95">
          <nav aria-label="Mobile Navigation" className="flex items-center gap-1 rounded-full border border-[#2d2924] bg-[#141419]/90 p-1">
            <button
              type="button"
              onClick={() => onSelectTab?.('fitting')}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tracking-wide transition-all ${
                activeTab === 'fitting'
                  ? 'bg-[#c5a880] text-[#09090b] font-semibold shadow-md'
                  : 'text-[#d4c3b3] hover:text-[#f4efea]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Fit Atelier</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectTab?.('outfits')}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tracking-wide transition-all ${
                activeTab === 'outfits'
                  ? 'bg-[#c5a880] text-[#09090b] font-semibold shadow-md'
                  : 'text-[#d4c3b3] hover:text-[#f4efea]'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              <span>Outfit Search</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[8px] font-bold tracking-wider uppercase ${
                  activeTab === 'outfits'
                    ? 'bg-[#09090b]/20 text-[#09090b]'
                    : 'bg-[#c5a880]/20 text-[#c5a880]'
                }`}
              >
                Multi-Site
              </span>
            </button>
          </nav>
        </div>
      </header>

      {/* Auth Modal */}
      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </>
  );
};
