'use client';

import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  ShieldCheck,
  Info,
  AlertTriangle,
  ExternalLink,
  MessageSquareCheck,
  TrendingUp,
  Sliders,
  Scissors,
} from 'lucide-react';
import { GarmentProduct, MatchResult, Unit, UserProfile } from '@/types';

interface RecommendationCardProps {
  result: MatchResult;
  product: GarmentProduct;
  profile: UserProfile;
  unit: Unit;
  onOpenFeedback: () => void;
}

export const RecommendationCard: React.FC<RecommendationCardProps> = ({
  result,
  product,
  profile,
  unit,
  onOpenFeedback,
}) => {
  // Fire celebratory confetti when High confidence recommendation appears
  useEffect(() => {
    if (result.confidence === 'High' && result.fitScore >= 80) {
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.65 },
          colors: ['#c5a880', '#f4efea', '#9ec4a7', '#d4c3b3'],
        });
      } catch {
        // Safe fail
      }
    }
  }, [result.garmentId, result.recommendedSize]);

  const displayVal = (cmVal: number) => {
    if (unit === 'in') {
      return `${Math.round((cmVal / 2.54) * 10) / 10} in`;
    }
    return `${cmVal} cm`;
  };

  const getConfidenceBadge = () => {
    switch (result.confidence) {
      case 'High':
        return {
          icon: <ShieldCheck className="h-3.5 w-3.5 text-[#9ec4a7]" />,
          color: 'border-[#2d4734] bg-[#14261a]/60 text-[#9ec4a7]',
          label: 'High Confidence Match',
        };
      case 'Medium':
        return {
          icon: <Info className="h-3.5 w-3.5 text-[#e5a967]" />,
          color: 'border-[#473b2d] bg-[#261f14]/60 text-[#e5a967]',
          label: 'Medium Confidence',
        };
      case 'Low':
      default:
        return {
          icon: <AlertTriangle className="h-3.5 w-3.5 text-[#e08a8a]" />,
          color: 'border-[#472d2d] bg-[#261414]/60 text-[#e08a8a]',
          label: 'Low Confidence (Graded)',
        };
    }
  };

  const badge = getConfidenceBadge();

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-500">
      {/* Hero Recommendation Dossier */}
      <div className="relative overflow-hidden rounded-3xl border border-[#2a2621] bg-[#121216] shadow-2xl">
        {/* Top Header Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#23201c] bg-[#0e0e12] px-6 sm:px-8 py-4 gap-3">
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#c5a880]">
              Verified Atelier Dossier
            </span>
            <span className="text-[#38332c]">•</span>
            <span className="text-xs text-[#a8a196]">
              Client: <span className="text-[#f4efea] font-medium">{result.profileName}</span> ({result.fitPreference} cut)
            </span>
          </div>

          {/* Confidence Badge & Brand Calibration Badge */}
          <div className="flex flex-wrap items-center gap-2">
            {result.calibrationOffset !== undefined && result.calibrationOffset !== 0 && (
              <div
                className="flex items-center gap-1.5 rounded-full border border-[#c5a880]/30 bg-[#c5a880]/10 px-3 py-1 text-[11px] font-medium text-[#c5a880]"
                title={`Recommendations calibrated by ${
                  result.calibrationOffset > 0 ? `+${result.calibrationOffset}` : result.calibrationOffset
                }cm ease based on verified fit feedback`}
              >
                <Sliders className="h-3 w-3" />
                <span>
                  Brand Calibrated: {result.calibrationOffset > 0 ? `+${result.calibrationOffset}` : result.calibrationOffset}cm
                </span>
              </div>
            )}
            <div
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium ${badge.color}`}
            >
              {badge.icon}
              {badge.label}
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="p-6 sm:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Product Meta Left */}
            <div className="lg:col-span-4 flex flex-col gap-5">
              {product.imageUrl && (
                <div className="relative aspect-3/4 w-full overflow-hidden rounded-2xl bg-[#09090b] border border-[#23201c]">
                  <img
                    src={product.imageUrl}
                    alt={product.title}
                    className="h-full w-full object-cover object-top"
                  />
                  <div className="absolute top-3 left-3 rounded-full bg-[#09090b]/80 backdrop-blur-md px-3 py-1 text-[10px] font-bold text-[#c5a880] uppercase tracking-wider border border-[#c5a880]/30">
                    {product.brand}
                  </div>
                </div>
              )}

              <div>
                <h3 className="font-serif text-xl sm:text-2xl text-[#f4efea] leading-snug">
                  {product.title}
                </h3>
                <p className="mt-1.5 text-xs text-[#a8a196] capitalize">
                  Type: {product.garmentType} • Data source: {product.dataSource}
                </p>
                {product.url && product.url.startsWith('http') && (
                  <a
                    href={product.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#c5a880] hover:text-[#e2d5c7] transition-colors"
                  >
                    View store page
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              {/* Feedback CTA */}
              <button
                onClick={onOpenFeedback}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#2d2924] bg-[#16161c] p-3 text-xs font-medium text-[#d4c3b3] hover:border-[#c5a880]/50 hover:text-[#f4efea] hover:bg-[#1c1c24] transition-all"
              >
                <MessageSquareCheck className="h-4 w-4 text-[#c5a880]" />
                Bought this item? Rate the fit
              </button>
            </div>

            {/* Recommendation Right */}
            <div className="lg:col-span-8 flex flex-col justify-between space-y-8">
              {/* Primary Size Announcement */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between rounded-2xl bg-[#0e0e12] p-6 sm:p-8 border border-[#23201c] relative overflow-hidden">
                <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#c5a880]/10 blur-2xl" />

                <div className="relative z-10">
                  <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#c5a880]">
                    Recommended Size
                  </span>
                  <div className="mt-2 flex items-baseline gap-4">
                    <span className="font-serif text-5xl sm:text-6xl font-normal text-[#f4efea] tracking-tight">
                      {result.recommendedSize}
                    </span>
                    <span className="rounded-full border border-[#2d4734] bg-[#14261a]/80 px-3 py-1 text-xs font-medium text-[#9ec4a7]">
                      {result.fitScore}% Fit Accuracy
                    </span>
                  </div>
                </div>

                {/* Alternative / Runner Up Size */}
                {result.alternativeSize && (
                  <div className="mt-4 sm:mt-0 sm:border-l border-[#23201c] sm:pl-8 relative z-10">
                    <span className="text-[10px] font-semibold text-[#a8a196] uppercase tracking-[0.2em]">
                      Alternative Cut
                    </span>
                    <p className="font-serif text-2xl font-normal text-[#d4c3b3] mt-1">
                      Size {result.alternativeSize}
                    </p>
                    <span className="text-[11px] text-[#a8a196]">
                      Next closest ease margin
                    </span>
                  </div>
                )}
              </div>

              {/* Explainable Text Logic */}
              <div className="rounded-2xl border border-[#23201c] bg-[#0e0e12]/70 p-6">
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#c5a880]/15 text-[#c5a880] border border-[#c5a880]/30">
                    <Scissors className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-[#c5a880]">
                      Atelier Fit Rationale
                    </h4>
                    <p className="mt-2 text-sm leading-relaxed text-[#f4efea] font-normal">
                      {result.explanation}
                    </p>
                    <p className="mt-2 text-xs text-[#a8a196]">
                      <span className="font-medium text-[#d4c3b3]">Confidence: </span>
                      {result.confidenceReason}
                    </p>
                  </div>
                </div>
              </div>

              {/* Ease Breakdown Visual Meters */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-[#c5a880]">
                    Sub-Millimeter Ease Tolerances
                  </h4>
                  <span className="text-[11px] text-[#a8a196]">
                    Garment vs Body Dimensions
                  </span>
                </div>

                <div className="space-y-3">
                  {result.easeBreakdown.map((item) => {
                    const isIdeal = item.status === 'ideal';
                    const isTight = item.status === 'tight';

                    return (
                      <div
                        key={item.dimension}
                        className="rounded-xl border border-[#23201c] p-4 bg-[#0e0e12]"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium capitalize text-[#f4efea]">
                            {item.dimension}
                          </span>
                          <div className="flex items-center gap-3">
                            <span className="text-[#a8a196] text-[11px]">
                              Body: {displayVal(item.userValue)} → Garment: {displayVal(item.garmentValue)}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                isIdeal
                                  ? 'border border-[#2d4734] bg-[#14261a] text-[#9ec4a7]'
                                  : isTight
                                  ? 'border border-[#472d2d] bg-[#261414] text-[#e08a8a]'
                                  : 'border border-[#473b2d] bg-[#261f14] text-[#e5a967]'
                              }`}
                            >
                              {item.diff > 0 ? `+${item.diff} cm ease` : `${item.diff} cm ease`}
                            </span>
                          </div>
                        </div>

                        {/* Visual Ease Meter */}
                        <div className="mt-2.5 relative h-1.5 w-full rounded-full bg-[#1c1b19] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isIdeal
                                ? 'bg-[#9ec4a7]'
                                : isTight
                                ? 'bg-[#e08a8a]'
                                : 'bg-[#e5a967]'
                            }`}
                            style={{
                              width: `${Math.min(100, Math.max(15, (item.garmentValue / (item.userValue * 1.3)) * 100))}%`,
                            }}
                          />
                        </div>

                        <p className="mt-2 text-[11px] text-[#a8a196]">
                          {item.comment}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* All Sizes Comparison Matrix */}
        <div className="border-t border-[#23201c] bg-[#0e0e12]/50 p-6 sm:p-8">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="h-4 w-4 text-[#c5a880]" />
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-[#c5a880]">
              Full Size Scale Blueprint Comparison
            </h4>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#23201c] text-[#a8a196]">
                  <th className="py-2.5 font-medium uppercase tracking-wider text-[10px]">Size</th>
                  <th className="py-2.5 font-medium uppercase tracking-wider text-[10px]">Fit Score</th>
                  <th className="py-2.5 font-medium uppercase tracking-wider text-[10px]">Fit Status</th>
                  <th className="py-2.5 font-medium uppercase tracking-wider text-[10px]">Key Dimensions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e1c18]">
                {(result.allSizesComparison || []).map((row) => {
                  const isRec = row.sizeLabel === result.recommendedSize;
                  return (
                    <tr
                      key={row.sizeLabel}
                      className={`transition-colors ${
                        isRec
                          ? 'bg-[#c5a880]/10 text-[#f4efea] font-medium'
                          : 'hover:bg-[#141419] text-[#d4c3b3]'
                      }`}
                    >
                      <td className="py-3 font-semibold flex items-center gap-2">
                        {row.sizeLabel}
                        {isRec && (
                          <span className="rounded-full bg-[#c5a880] text-[#09090b] text-[9px] font-bold px-1.5 py-0.2">
                            RECOMMENDED
                          </span>
                        )}
                      </td>
                      <td className="py-3">
                        <span
                          className={`font-semibold ${
                            row.score >= 80
                              ? 'text-[#9ec4a7]'
                              : row.score >= 60
                              ? 'text-[#e5a967]'
                              : 'text-[#e08a8a]'
                          }`}
                        >
                          {row.score}%
                        </span>
                      </td>
                      <td className="py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            row.fitStatus === 'Recommended'
                              ? 'border border-[#2d4734] bg-[#14261a] text-[#9ec4a7]'
                              : row.fitStatus === 'Snug' || row.fitStatus === 'Relaxed'
                              ? 'border border-[#473b2d] bg-[#261f14] text-[#e5a967]'
                              : 'border border-[#472d2d] bg-[#261414] text-[#e08a8a]'
                          }`}
                        >
                          {row.fitStatus}
                        </span>
                      </td>
                      <td className="py-3 text-[11px] text-[#a8a196]">
                        {row.measurements.chest && `Chest: ${row.measurements.chest}cm `}
                        {row.measurements.waist && `Waist: ${row.measurements.waist}cm `}
                        {row.measurements.hip && `Hip: ${row.measurements.hip}cm`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
