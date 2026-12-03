'use client';

import React, { useState } from 'react';
import {
  Link2,
  TableProperties,
  ArrowRight,
  CheckCircle,
} from 'lucide-react';
import { DEMO_GARMENT_PRODUCTS } from '@/lib/constants';
import { FitPreference, GarmentProduct, UserProfile } from '@/types';

interface ProductInputProps {
  onAnalyzeUrl: (url: string, overrideFit?: FitPreference) => void;
  onSelectDemoGarment: (garment: GarmentProduct, overrideFit?: FitPreference) => void;
  onOpenManualEntry: () => void;
  isLoading: boolean;
  activeProfile: UserProfile;
}

export const ProductInput: React.FC<ProductInputProps> = ({
  onAnalyzeUrl,
  onSelectDemoGarment,
  onOpenManualEntry,
  isLoading,
  activeProfile,
}) => {
  const [inputUrl, setInputUrl] = useState('');
  const [searchFit, setSearchFit] = useState<FitPreference>(
    activeProfile?.defaultFitPreference || 'regular'
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputUrl.trim() || isLoading) return;
    onAnalyzeUrl(inputUrl.trim(), searchFit);
  };

  return (
    <div id="atelier-salon" className="w-full space-y-12">
      {/* Main Atelier Input Card */}
      <div className="relative overflow-hidden rounded-3xl border border-[#2a2621] bg-[#121216] p-6 sm:p-10 shadow-2xl transition-all">
        {/* Subtle Warm Ambient Lighting */}
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#c5a880]/10 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 -bottom-24 h-80 w-80 rounded-full bg-[#d4c3b3]/5 blur-3xl" />

        <div className="relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#c5a880]" />
                <span className="text-[10px] tracking-[0.25em] uppercase font-semibold text-[#c5a880]">
                  Atelier Sizing Engine
                </span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-wide text-[#f4efea]">
                Evaluate Any Garment Blueprint
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-[#a8a196]">
                Calibrating for{' '}
                <span className="font-semibold text-[#f4efea]">
                  {activeProfile.name}
                </span>{' '}
                ({activeProfile.measurements.chest}cm chest, {activeProfile.measurements.waist}cm waist, {activeProfile.measurements.hip}cm hips)
              </p>
            </div>

            {/* Per-Search Cut Silhouette Override */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
              <span className="text-[10px] tracking-[0.2em] uppercase font-semibold text-[#a8a196]">
                Cut Silhouette:
              </span>
              <div className="flex items-center rounded-full border border-[#2d2924] bg-[#0e0e12] p-1">
                {(['slim', 'regular', 'loose'] as const).map((pref) => (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => setSearchFit(pref)}
                    className={`rounded-full px-4 py-1.5 text-xs font-medium capitalize tracking-wide transition-all ${
                      searchFit === pref
                        ? 'bg-[#c5a880] text-[#09090b] shadow-sm font-semibold'
                        : 'text-[#a8a196] hover:text-[#f4efea]'
                    }`}
                  >
                    {pref === 'loose' ? 'Relaxed' : pref}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Form Input */}
          <form onSubmit={handleSubmit} className="relative">
            <div className="relative flex items-center">
              <div className="pointer-events-none absolute left-5 text-[#a8a196]">
                <Link2 className="h-5 w-5" />
              </div>
              <input
                type="url"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                placeholder="Paste retail garment link (Zara, Levi's, H&M, Uniqlo, Nike, COS, ASOS, Ralph Lauren)..."
                disabled={isLoading}
                className="w-full rounded-2xl border border-[#2d2924] bg-[#0a0a0d] py-4 pl-14 pr-40 text-sm text-[#f4efea] placeholder:text-[#6e685f] focus:border-[#c5a880] focus:outline-hidden focus:ring-1 focus:ring-[#c5a880] transition-all"
              />
              <button
                type="submit"
                disabled={!inputUrl.trim() || isLoading}
                className="absolute right-2 flex items-center gap-2 rounded-xl bg-[#c5a880] px-6 py-2.5 text-xs font-semibold tracking-wide text-[#09090b] shadow-md hover:bg-[#d8c09d] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#09090b] border-t-transparent" />
                    Extracting...
                  </span>
                ) : (
                  <>
                    <span>Analyze Fit</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Sub-actions */}
          <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between text-xs text-[#a8a196] gap-2">
            <span>
              Supported: Shirts, T-Shirts, Denim Jeans, Tailored Trousers, Hoodies, Blazers, Coats
            </span>
            <button
              onClick={onOpenManualEntry}
              className="flex items-center gap-1.5 font-medium text-[#c5a880] hover:text-[#e2d5c7] transition-colors"
            >
              <TableProperties className="h-3.5 w-3.5" />
              <span>Or enter flat garment specs manually →</span>
            </button>
          </div>
        </div>
      </div>

      {/* Instant 1-Click Demo Showcase */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-[#c5a880]" />
            <h3 className="text-xs font-bold uppercase tracking-[0.25em] text-[#c5a880]">
              Atelier Benchmark Collection
            </h3>
          </div>
          <span className="text-[11px] text-[#a8a196] hidden sm:inline">
            Click any piece for instant sub-millimeter size evaluation
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {DEMO_GARMENT_PRODUCTS.map((prod) => (
            <div
              key={prod.id}
              onClick={() => onSelectDemoGarment(prod, searchFit)}
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#23201c] bg-[#121216] p-3.5 hover:border-[#c5a880]/50 hover:bg-[#16161c] hover:shadow-xl cursor-pointer transition-all duration-300"
            >
              <div>
                {/* Product Thumbnail with 4:5 Portrait Ratio */}
                <div className="relative aspect-4/5 w-full overflow-hidden rounded-xl bg-[#09090b] mb-3">
                  <img
                    src={prod.imageUrl}
                    alt={prod.title}
                    className="h-full w-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-2.5 left-2.5 rounded-full bg-[#09090b]/80 backdrop-blur-md px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#c5a880] border border-[#c5a880]/20">
                    {prod.brand}
                  </div>
                </div>

                {/* Garment Details */}
                <h4 className="line-clamp-1 text-xs font-medium text-[#f4efea] group-hover:text-[#c5a880] transition-colors">
                  {prod.title}
                </h4>
                <p className="mt-1 text-[11px] text-[#a8a196] capitalize">
                  {prod.garmentType} • {prod.availableSizes.length} sizes
                </p>
              </div>

              {/* Action Footer */}
              <div className="mt-3.5 flex items-center justify-between border-t border-[#23201c] pt-2.5 text-[11px]">
                <span className="flex items-center gap-1 text-[10px] text-[#9ec4a7]">
                  <CheckCircle className="h-3 w-3" /> Chart Verified
                </span>
                <span className="font-medium text-[#c5a880] group-hover:translate-x-1 transition-transform">
                  Match →
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
