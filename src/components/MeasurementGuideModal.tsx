'use client';

import React from 'react';
import { X, Ruler, HelpCircle, CheckCircle2 } from 'lucide-react';
import { MEASUREMENT_GUIDES } from '@/lib/constants';

interface MeasurementGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MeasurementGuideModal: React.FC<MeasurementGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [selectedKey, setSelectedKey] = React.useState<string>('chest');

  if (!isOpen) return null;

  const currentGuide =
    MEASUREMENT_GUIDES.find((g) => g.key === selectedKey) || MEASUREMENT_GUIDES[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#09090b]/80 backdrop-blur-md transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative z-10 w-full max-w-2xl rounded-3xl border border-[#2a2621] bg-[#121216] p-6 sm:p-8 shadow-2xl transition-all animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#23201c] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1e1c18] border border-[#c5a880]/40 text-[#c5a880]">
              <Ruler className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-normal text-[#f4efea]">
                Atelier Measurement Protocol
              </h3>
              <p className="text-xs text-[#a8a196]">
                A precise 2-minute measurement yields flawless fit across 500+ luxury brands.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-[#a8a196] hover:bg-[#1a1a21] hover:text-[#f4efea] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Tabs */}
        <div className="mt-5 flex flex-wrap gap-2">
          {MEASUREMENT_GUIDES.map((guide) => (
            <button
              key={guide.key}
              onClick={() => setSelectedKey(guide.key)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium tracking-wide transition-all ${
                selectedKey === guide.key
                  ? 'bg-[#c5a880] text-[#09090b] font-semibold shadow-sm'
                  : 'bg-[#0e0e12] border border-[#23201c] text-[#a8a196] hover:text-[#f4efea] hover:border-[#3d3832]'
              }`}
            >
              {guide.title}
            </button>
          ))}
        </div>

        {/* Active Guide Card */}
        <div className="mt-5 rounded-2xl border border-[#23201c] bg-[#0e0e12] p-6">
          <div className="flex items-start gap-4">
            <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#c5a880]/15 text-[#c5a880] border border-[#c5a880]/30">
              <HelpCircle className="h-4 w-4" />
            </div>
            <div className="space-y-3">
              <h4 className="font-serif text-lg font-normal text-[#f4efea]">
                {currentGuide.title}
              </h4>
              <p className="text-sm leading-relaxed text-[#d4c3b3]">
                {currentGuide.instruction}
              </p>
              <div className="flex items-start gap-2.5 rounded-xl bg-[#141419] p-3.5 border border-[#23201c]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#9ec4a7] mt-0.5" />
                <p className="text-xs text-[#a8a196]">
                  <span className="font-medium text-[#f4efea]">Atelier Tip: </span>
                  {currentGuide.tip}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* General Guidelines */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#a8a196]">
          <div className="rounded-xl border border-[#23201c] bg-[#0e0e12] p-3.5">
            <span className="font-medium text-[#f4efea]">Light attire: </span>
            Measure over lightweight undergarments for true circumference geometry.
          </div>
          <div className="rounded-xl border border-[#23201c] bg-[#0e0e12] p-3.5">
            <span className="font-medium text-[#f4efea]">Horizontal tape: </span>
            Ensure the measuring tape remains level and parallel to the floor.
          </div>
        </div>

        {/* Footer Button */}
        <div className="mt-6 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-full bg-[#c5a880] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#09090b] hover:bg-[#d8c09d] transition-all"
          >
            Understood, Proceed to Sizing
          </button>
        </div>
      </div>
    </div>
  );
};
