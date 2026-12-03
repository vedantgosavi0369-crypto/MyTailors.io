'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '@/components/Header';
import { ProductInput } from '@/components/ProductInput';
import { RecommendationCard } from '@/components/RecommendationCard';
import { OutfitSearch } from '@/components/OutfitSearch';
import { ProfileModal } from '@/components/ProfileModal';
import { MeasurementGuideModal } from '@/components/MeasurementGuideModal';
import { ManualChartModal } from '@/components/ManualChartModal';
import { FeedbackModal } from '@/components/FeedbackModal';
import { HistoryDrawer } from '@/components/HistoryDrawer';
import { VoiceChatModal } from '@/components/VoiceChatModal';
import {
  FitFeedback,
  FitPreference,
  GarmentProduct,
  MatchResult,
  SearchHistoryItem,
  Unit,
  UserProfile,
} from '@/types';
import {
  getActiveProfileId,
  getSearchHistory,
  getStoredProfiles,
  getStoredUnit,
  saveProfiles,
  setActiveProfileId,
  setStoredUnit,
  addSearchHistory,
  clearSearchHistory,
  addStoredFeedback,
  deleteLocalData,
  exportLocalData,
} from '@/lib/storage';
import { getSupabaseClient } from '@/lib/supabase';
import { matchSize } from '@/lib/matching-engine';
import { DEMO_GARMENT_PRODUCTS } from '@/lib/constants';
import { isOutfitSearchEnabled } from '@/lib/feature-flags';
import {
  AlertCircle,
  RefreshCw,
  Mic,
  ArrowRight,
  Gem,
  Globe2,
  Leaf,
  Layers,
  Search,
} from 'lucide-react';

export default function Home() {
  const outfitSearchEnabled = isOutfitSearchEnabled();
  const [activeTab, setActiveTab] = useState<'fitting' | 'outfits'>('fitting');
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [activeProfileId, setActiveId] = useState<string>('');
  const [unit, setUnit] = useState<Unit>('cm');
  const [history, setHistory] = useState<SearchHistoryItem[]>([]);

  const [currentProduct, setCurrentProduct] = useState<GarmentProduct | null>(null);
  const [currentResult, setCurrentResult] = useState<MatchResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Modals state
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<UserProfile | null>(null);
  const [isManualChartOpen, setIsManualChartOpen] = useState(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);

  // Initialize from client storage
  useEffect(() => {
    const loadedProfiles = getStoredProfiles();
    setProfiles(loadedProfiles);

    const activeId = getActiveProfileId();
    setActiveId(activeId);

    setUnit(getStoredUnit());
    setHistory(getSearchHistory());

    // Pre-calculate initial match with demo product
    const defaultProfile = loadedProfiles.find((p) => p.id === activeId) || loadedProfiles[0];
    if (defaultProfile) {
      const initialProduct = DEMO_GARMENT_PRODUCTS[0]; // Zara Linen Shirt
      setCurrentProduct(initialProduct);
      const res = matchSize(defaultProfile, initialProduct);
      setCurrentResult(res);
    }
  }, []);

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) || profiles[0] || null;

  // Re-run matching if active profile changes
  useEffect(() => {
    if (currentProduct && activeProfile) {
      const res = matchSize(activeProfile, currentProduct);
      setCurrentResult(res);
    }
  }, [activeProfileId, profiles]);

  const handleSelectProfile = (id: string) => {
    setActiveId(id);
    setActiveProfileId(id);
  };

  const handleSaveProfile = (savedProfile: UserProfile) => {
    const exists = profiles.some((p) => p.id === savedProfile.id);
    let updated: UserProfile[];

    if (exists) {
      updated = profiles.map((p) => (p.id === savedProfile.id ? savedProfile : p));
    } else {
      updated = [...profiles, savedProfile];
    }

    setProfiles(updated);
    saveProfiles(updated);
    setActiveId(savedProfile.id);
    setActiveProfileId(savedProfile.id);
  };

  const handleDeleteProfile = (id: string) => {
    if (profiles.length <= 1) {
      alert('You must have at least one profile.');
      return;
    }
    const updated = profiles.filter((p) => p.id !== id);
    setProfiles(updated);
    saveProfiles(updated);
    setActiveId(updated[0].id);
    setActiveProfileId(updated[0].id);
  };

  const handleUpdateProfileMeasurements = (
    newMeasurements: Partial<UserProfile['measurements']>
  ) => {
    if (!activeProfile) return;
    const updatedProfile: UserProfile = {
      ...activeProfile,
      measurements: {
        ...activeProfile.measurements,
        ...newMeasurements,
      },
    };
    handleSaveProfile(updatedProfile);
  };

  const handleSetFitPreference = (fit: 'slim' | 'regular' | 'loose') => {
    if (!activeProfile) return;
    const updatedProfile: UserProfile = {
      ...activeProfile,
      defaultFitPreference: fit,
    };
    handleSaveProfile(updatedProfile);
  };

  const handleToggleUnit = () => {
    const newUnit: Unit = unit === 'cm' ? 'in' : 'cm';
    setUnit(newUnit);
    setStoredUnit(newUnit);
  };

  // URL parsing flow
  const handleAnalyzeUrl = async (url: string, overrideFit?: FitPreference) => {
    if (!activeProfile) return;
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/parse-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });

      const data = await res.json();
      if (!data.success || !data.product) {
        throw new Error(data.error || 'Could not parse garment data from this link');
      }

      const product: GarmentProduct = data.product;
      setCurrentProduct(product);

      const matchRes = matchSize(activeProfile, product, overrideFit);
      setCurrentResult(matchRes);

      // Save to search history
      const historyItem: SearchHistoryItem = {
        id: `search-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        product,
        result: matchRes,
        profileId: activeProfile.id,
        profileName: activeProfile.name,
        timestamp: new Date().toISOString(),
      };
      addSearchHistory(historyItem);
      setHistory(getSearchHistory());

      // Smooth scroll to recommendation
      const recElem = document.getElementById('recommendation-section');
      if (recElem) {
        recElem.scrollIntoView({ behavior: 'smooth' });
      }
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : 'Failed to extract measurements from the provided product URL.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  // Demo garment selection
  const handleSelectDemo = (garment: GarmentProduct, overrideFit?: FitPreference) => {
    if (!activeProfile) return;
    setError(null);
    setCurrentProduct(garment);

    const matchRes = matchSize(activeProfile, garment, overrideFit);
    setCurrentResult(matchRes);

    const historyItem: SearchHistoryItem = {
      id: `search-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      product: garment,
      result: matchRes,
      profileId: activeProfile.id,
      profileName: activeProfile.name,
      timestamp: new Date().toISOString(),
    };
    addSearchHistory(historyItem);
    setHistory(getSearchHistory());

    const recElem = document.getElementById('recommendation-section');
    if (recElem) {
      recElem.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Manual garment submission
  const handleManualGarment = (garment: GarmentProduct) => {
    if (!activeProfile) return;
    setError(null);
    setCurrentProduct(garment);

    const matchRes = matchSize(activeProfile, garment);
    setCurrentResult(matchRes);

    const historyItem: SearchHistoryItem = {
      id: `search-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      product: garment,
      result: matchRes,
      profileId: activeProfile.id,
      profileName: activeProfile.name,
      timestamp: new Date().toISOString(),
    };
    addSearchHistory(historyItem);
    setHistory(getSearchHistory());

    const recElem = document.getElementById('recommendation-section');
    if (recElem) {
      recElem.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // History recall
  const handleSelectHistoryItem = (item: SearchHistoryItem) => {
    setCurrentProduct(item.product);
    setCurrentResult(item.result);
    const recElem = document.getElementById('recommendation-section');
    if (recElem) {
      recElem.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Garment selection from outfit search aggregator
  const handleGarmentFromOutfitSearch = (garment: GarmentProduct) => {
    if (!activeProfile) return;
    setError(null);
    setCurrentProduct(garment);

    const matchRes = matchSize(activeProfile, garment);
    setCurrentResult(matchRes);

    const historyItem: SearchHistoryItem = {
      id: `search-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      product: garment,
      result: matchRes,
      profileId: activeProfile.id,
      profileName: activeProfile.name,
      timestamp: new Date().toISOString(),
    };
    addSearchHistory(historyItem);
    setHistory(getSearchHistory());

    // Switch to fitting tab and scroll to recommendation
    setActiveTab('fitting');
    setTimeout(() => {
      const recElem = document.getElementById('recommendation-section');
      if (recElem) {
        recElem.scrollIntoView({ behavior: 'smooth' });
      }
    }, 100);
  };

  // Feedback submission
  const handleSubmitFeedback = async (feedback: FitFeedback) => {
    try {
      addStoredFeedback(feedback);
      if (currentProduct && activeProfile) {
        const res = matchSize(activeProfile, currentProduct);
        setCurrentResult(res);
      }
      await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(feedback),
      });
    } catch (err) {
      console.error('Failed to submit feedback to server:', err);
    }
  };

  const handleExportData = () => {
    const blob = new Blob([JSON.stringify(exportLocalData(), null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `mytailors-data-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const handleDeleteData = async () => {
    if (!window.confirm('Delete all saved profiles, history, and feedback? This cannot be undone.')) return;
    deleteLocalData();
    const client = getSupabaseClient();
    if (client) await client.rpc('delete_my_data');
    window.location.reload();
  };

  // Navigation Tab Change with smooth scroll
  const handleSelectTab = (tab: 'fitting' | 'outfits') => {
    setActiveTab(tab);
    setTimeout(() => {
      const targetId = tab === 'fitting' ? 'atelier-salon' : 'outfit-search-section';
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }, 50);
  };

  if (!activeProfile) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#09090b]">
        <RefreshCw className="h-6 w-6 animate-spin text-[#c5a880]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-[#f4efea] antialiased selection:bg-[#c5a880]/30 selection:text-[#f4efea]">
      {/* Top Header */}
      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        profiles={profiles}
        activeProfile={activeProfile}
        onSelectProfile={handleSelectProfile}
        onOpenNewProfile={() => {
          setEditingProfile(null);
          setIsProfileModalOpen(true);
        }}
        onEditActiveProfile={() => {
          setEditingProfile(activeProfile);
          setIsProfileModalOpen(true);
        }}
        onOpenGuide={() => setIsGuideOpen(true)}
        onOpenHistory={() => setIsHistoryOpen(true)}
        historyCount={history.length}
        unit={unit}
        onToggleUnit={handleToggleUnit}
        onOpenVoiceAssistant={() => setIsVoiceModalOpen(true)}
      />

      {/* Editorial Hero Section */}
      <section className="relative overflow-hidden border-b border-[#23201c] bg-[#0c0c0f]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#c5a880]/15 via-transparent to-transparent" />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Hero Column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex items-center gap-2.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#c5a880]" />
                <span className="text-[10px] tracking-[0.3em] uppercase font-semibold text-[#c5a880]">
                  New Collection • Tailored Precision
                </span>
              </div>

              <h1 className="font-serif text-4xl sm:text-6xl lg:text-7xl font-normal tracking-tight text-[#f4efea] leading-[1.08]">
                TIMELESS <br />
                <span className="italic font-normal text-[#d4c3b3]">BY NATURE</span>
              </h1>

              <p className="max-w-xl text-sm sm:text-base text-[#a8a196] leading-relaxed font-normal">
                Bespoke sizing intelligence crafted for the modern wardrobe. Match your true body measurements against published garment blueprints across 500+ global ateliers.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
             {outfitSearchEnabled && <button
                  type="button"
                  onClick={() => handleSelectTab('fitting')}
                  className={`flex items-center gap-2.5 rounded-full px-8 py-3.5 text-xs font-semibold uppercase tracking-[0.15em] transition-all shadow-xl ${
                    activeTab === 'fitting'
                      ? 'bg-[#c5a880] text-[#09090b] hover:bg-[#d8c09d]'
                      : 'border border-[#2d2924] bg-[#141419] text-[#e2d5c7] hover:border-[#c5a880]'
                  }`}
                >
                  <Layers className="h-4 w-4" />
                  <span>Evaluate Fit</span>
                  <ArrowRight className="h-4 w-4" />
             </button>}

                {outfitSearchEnabled && <button
                  type="button"
                  onClick={() => handleSelectTab('outfits')}
                  className={`flex items-center gap-2 rounded-full px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.15em] transition-all ${
                    activeTab === 'outfits'
                      ? 'bg-[#c5a880] text-[#09090b] hover:bg-[#d8c09d] shadow-xl'
                      : 'border border-[#c5a880]/50 bg-[#141419] text-[#e2d5c7] hover:border-[#c5a880] hover:bg-[#1a1a21]'
                  }`}
                >
                  <Search className="h-4 w-4 text-[#c5a880]" />
                  <span>Search Outfits</span>
                </button>}

             {outfitSearchEnabled && <button
                  type="button"
                  onClick={() => setIsVoiceModalOpen(true)}
                  className="flex items-center gap-2 rounded-full border border-[#2d2924] bg-[#0e0e12] px-6 py-3.5 text-xs font-medium uppercase tracking-[0.15em] text-[#a8a196] hover:border-[#c5a880]/40 hover:text-[#f4efea] hover:bg-[#141419] transition-all"
                >
                  <Mic className="h-4 w-4 text-[#c5a880]" />
                  <span>Voice Assistant</span>
             </button>}
              </div>
            </div>

            {/* Right Hero Image Card */}
            <div className="lg:col-span-5 relative">
              <div className="relative aspect-4/5 w-full overflow-hidden rounded-3xl border border-[#2d2924] bg-[#121216] shadow-2xl">
                <img
                  src="https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=80"
                  alt="Editorial Tailored Fit"
                  className="h-full w-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-transparent to-transparent opacity-80" />
                <div className="absolute bottom-6 left-6 right-6 p-4 rounded-2xl bg-[#09090b]/80 backdrop-blur-md border border-[#2d2924]">
                  <p className="text-[10px] tracking-[0.2em] uppercase font-bold text-[#c5a880]">
                    Atelier Profile Active
                  </p>
                  <p className="font-serif text-lg text-[#f4efea] mt-0.5">
                    {activeProfile.name}
                  </p>
                  <p className="text-[11px] text-[#a8a196] mt-0.5">
                    {activeProfile.measurements.chest}cm Chest • {activeProfile.measurements.waist}cm Waist • {activeProfile.defaultFitPreference} Cut
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Pillars Bar */}
        <div className="border-t border-[#23201c] bg-[#09090b]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center sm:text-left">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-3">
                <Gem className="h-4 w-4 text-[#c5a880] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f4efea]">
                    Premium Accuracy
                  </h2>
                  <p className="text-[10px] text-[#a8a196] mt-0.5">Sub-millimeter ease calculations</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-3">
                <Leaf className="h-4 w-4 text-[#c5a880] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f4efea]">
                    Zero Return Waste
                  </h2>
                  <p className="text-[10px] text-[#a8a196] mt-0.5">Built to eliminate size mismatches</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-3">
                <Globe2 className="h-4 w-4 text-[#c5a880] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f4efea]">
                    Universal Atelier
                  </h2>
                  <p className="text-[10px] text-[#a8a196] mt-0.5">Instant size chart parsing across brands</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-3">
                <Layers className="h-4 w-4 text-[#c5a880] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f4efea]">
                    Brand Calibration
                  </h2>
                  <p className="text-[10px] text-[#a8a196] mt-0.5">Learns dynamic ease offsets</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Global Interactive Navigation Tab Switcher */}
      <div className="sticky top-20 z-30 border-b border-[#23201c] bg-[#09090b]/95 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {outfitSearchEnabled && <button
              type="button"
              onClick={() => handleSelectTab('fitting')}
              className={`flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-[0.15em] transition-all ${
                activeTab === 'fitting'
                  ? 'bg-[#c5a880] text-[#09090b] shadow-lg'
                  : 'border border-[#2d2924] bg-[#141419] text-[#a8a196] hover:text-[#f4efea] hover:border-[#c5a880]/40'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Fit Atelier</span>
            </button>}

            {outfitSearchEnabled && <button
              type="button"
              onClick={() => handleSelectTab('outfits')}
              className={`flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-[0.15em] transition-all ${
                activeTab === 'outfits'
                  ? 'bg-[#c5a880] text-[#09090b] shadow-lg'
                  : 'border border-[#2d2924] bg-[#141419] text-[#a8a196] hover:text-[#f4efea] hover:border-[#c5a880]/40'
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
            </button>}
          </div>

          <div className="hidden sm:flex items-center gap-2 text-[11px] text-[#a8a196]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c5a880]" />
            <span>
              {activeTab === 'fitting'
                ? 'Precision ease matching & calibration active'
                : 'Aggregating across 10+ luxury & high-street retailers'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Experience Container */}
      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-16">
        {/* Error notification if parsing fails */}
        {error && (
          <div className="rounded-2xl border border-[#472d2d] bg-[#261414]/80 p-5 animate-in fade-in">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-[#e08a8a] mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#e08a8a]">
                    Atelier Extraction Notice
                  </h3>
                  <p className="mt-1 text-xs text-[#d4c3b3]">
                    {error}
                  </p>
                  <button
                    onClick={() => setIsManualChartOpen(true)}
                    className="mt-2 text-xs font-medium text-[#c5a880] underline hover:text-[#e2d5c7]"
                  >
                    Enter size measurements manually instead →
                  </button>
                </div>
              </div>
              <button
                onClick={() => setError(null)}
                className="text-xs font-medium text-[#a8a196] hover:text-[#f4efea]"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Tab 1: Fit Atelier Experience */}
        {activeTab === 'fitting' && (
          <div className="space-y-16 animate-in fade-in duration-300">
            {/* The Atelier Fit Salon (URL Input & Demo Catalog) */}
            <ProductInput
              onAnalyzeUrl={handleAnalyzeUrl}
              onSelectDemoGarment={handleSelectDemo}
              onOpenManualEntry={() => setIsManualChartOpen(true)}
              isLoading={isLoading}
              activeProfile={activeProfile}
            />

            {/* Dynamic Recommendation Result */}
            <div id="recommendation-section">
              {currentResult && currentProduct && (
                <RecommendationCard
                  result={currentResult}
                  product={currentProduct}
                  profile={activeProfile}
                  unit={unit}
                  onOpenFeedback={() => setIsFeedbackModalOpen(true)}
                />
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Dedicated Outfit Search Aggregator */}
        {outfitSearchEnabled && activeTab === 'outfits' && (
          <OutfitSearch
            activeProfile={activeProfile}
            onSelectGarmentForFitting={handleGarmentFromOutfitSearch}
          />
        )}

        {/* Editorial Philosophy Section */}
        <section className="relative overflow-hidden rounded-3xl border border-[#23201c] bg-[#121216] p-8 sm:p-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 relative aspect-4/3 w-full overflow-hidden rounded-2xl bg-[#09090b] border border-[#23201c]">
              <img
                src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80"
                alt="Our Philosophy"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#09090b]/80 via-transparent to-transparent" />
            </div>

            <div className="lg:col-span-6 space-y-4">
              <span className="text-[10px] tracking-[0.25em] uppercase font-bold text-[#c5a880]">
                Our Philosophy
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#f4efea] font-normal leading-tight">
                More Than Just Sizing. <br />
                <span className="italic font-normal text-[#d4c3b3]">A True Bespoke Experience.</span>
              </h2>
              <p className="text-sm text-[#a8a196] leading-relaxed font-normal">
                Off-the-rack sizing charts vary wildly across brands—a Medium in Paris is rarely a Medium in Tokyo or New York. trialRoom.ai bridges the gap between digital retail and classical bespoke tailoring by comparing your real body geometry directly against finished garment blueprints.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setIsGuideOpen(true)}
                  className="inline-flex items-center gap-2 rounded-full border border-[#c5a880]/50 bg-[#1a1a21] px-6 py-2.5 text-xs font-medium uppercase tracking-[0.15em] text-[#e2d5c7] hover:border-[#c5a880] hover:bg-[#23232c] transition-all"
                >
                  <span>Explore Measurement Guide</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#c5a880]" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Editorial Footer */}
      <footer className="border-t border-[#23201c] bg-[#0c0c0f] py-12 px-4 sm:px-6 lg:px-8 mt-20">
        <div className="mx-auto max-w-7xl flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-2xl tracking-[0.08em] text-[#f4efea]">
                MyTailors
              </span>
              <span className="text-[10px] tracking-[0.2em] uppercase font-semibold text-[#c5a880]">
                Perfect Fit
              </span>
            </div>
            <p className="text-xs text-[#a8a196] mt-1">
              Precision Garment Fit & Sizing Engine • All rights reserved.
            </p>
          </div>

          <div className="flex items-center gap-6 text-xs text-[#a8a196]">
            <button
              onClick={() => handleSelectTab('fitting')}
              className="hover:text-[#f4efea] transition-colors"
            >
              Fit Studio
            </button>
            {outfitSearchEnabled && <button
              onClick={() => handleSelectTab('outfits')}
              className="hover:text-[#f4efea] transition-colors"
            >
              Outfit Search
            </button>}
            <button
              onClick={() => setIsGuideOpen(true)}
              className="hover:text-[#f4efea] transition-colors"
            >
              Fit Guide
            </button>
            <button
              onClick={() => setIsManualChartOpen(true)}
              className="hover:text-[#f4efea] transition-colors"
            >
              Manual Entry
            </button>
            <button
              onClick={() => setIsVoiceModalOpen(true)}
              className="hover:text-[#f4efea] transition-colors"
            >
              Voice Fitting
            </button>
            <button onClick={handleExportData} className="hover:text-[#f4efea] transition-colors">
              Export Data
            </button>
            <button onClick={handleDeleteData} className="hover:text-[#e08a8a] transition-colors">
              Delete My Data
            </button>
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <MeasurementGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />

      <ProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        onSaveProfile={handleSaveProfile}
        onDeleteProfile={handleDeleteProfile}
        editingProfile={editingProfile}
        unit={unit}
      />

      <ManualChartModal
        isOpen={isManualChartOpen}
        onClose={() => setIsManualChartOpen(false)}
        onSubmitManualGarment={handleManualGarment}
        unit={unit}
      />

      <FeedbackModal
        isOpen={isFeedbackModalOpen}
        onClose={() => setIsFeedbackModalOpen(false)}
        result={currentResult}
        product={currentProduct}
        profile={activeProfile}
        onSubmitFeedback={handleSubmitFeedback}
      />

      <HistoryDrawer
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        history={history}
        onSelectHistoryItem={handleSelectHistoryItem}
        onClearHistory={() => {
          clearSearchHistory();
          setHistory([]);
        }}
        unit={unit}
      />

      {/* Voice Fit Assistant Modal */}
      <VoiceChatModal
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        activeProfile={activeProfile}
        onUpdateProfileMeasurements={handleUpdateProfileMeasurements}
        currentProduct={currentProduct}
        currentResult={currentResult}
        unit={unit}
        onSetFitPreference={handleSetFitPreference}
      />

      {/* Floating Voice Assistant Action Button */}
      <button
        type="button"
        onClick={() => setIsVoiceModalOpen(true)}
        className="fixed bottom-6 right-6 z-30 flex items-center gap-2.5 rounded-full bg-[#c5a880] px-4 py-3.5 text-[#09090b] shadow-2xl hover:bg-[#d8c09d] hover:scale-105 active:scale-95 focus:outline-hidden focus:ring-2 focus:ring-[#c5a880] focus:ring-offset-2 focus:ring-offset-[#09090b] transition-all duration-200 group"
        aria-label="Open Voice Fit Assistant"
        title="Open Voice Fit Assistant"
      >
        <div className="relative flex items-center justify-center">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#09090b] opacity-20 group-hover:opacity-40" />
          <Mic className="relative h-5 w-5 text-[#09090b]" />
        </div>
        <span className="text-xs font-semibold tracking-wide">Voice Assistant</span>
      </button>
    </div>
  );
}
