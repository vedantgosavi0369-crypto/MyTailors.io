'use client';

import React, { useState } from 'react';
import { X, CheckCircle, Sliders } from 'lucide-react';
import { FitFeedback, FitFeedbackRating, GarmentProduct, MatchResult, UserProfile } from '@/types';
import { recordFeedbackCalibration } from '@/lib/calibration';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  result: MatchResult | null;
  product: GarmentProduct | null;
  profile: UserProfile;
  onSubmitFeedback: (feedback: FitFeedback) => void;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  isOpen,
  onClose,
  result,
  product,
  profile,
  onSubmitFeedback,
}) => {
  const [rating, setRating] = useState<FitFeedbackRating>('perfect');
  const [sizePurchased, setSizePurchased] = useState(result?.recommendedSize || 'M');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen || !result || !product) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const feedback: FitFeedback = {
      id: `feedback-${Date.now()}`,
      searchId: result.garmentId,
      garmentId: product.id,
      productTitle: product.title,
      brand: product.brand,
      garmentType: product.garmentType,
      profileId: profile.id,
      profileName: profile.name,
      sizePurchased,
      recommendedSize: result.recommendedSize,
      rating,
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    };

    recordFeedbackCalibration(feedback);
    onSubmitFeedback(feedback);
    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#09090b]/80 backdrop-blur-md transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-[#2a2621] bg-[#121216] p-6 sm:p-8 shadow-2xl transition-all animate-in zoom-in-95">
        <div className="flex items-center justify-between border-b border-[#23201c] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1e1c18] border border-[#c5a880]/40 text-[#c5a880]">
              <Sliders className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-serif text-base font-normal text-[#f4efea]">
                Calibrate Brand Fit
              </h3>
              <p className="text-[11px] text-[#a8a196]">
                Fine-tune future sizing for {profile.name}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-[#a8a196] hover:bg-[#1a1a21] hover:text-[#f4efea] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="py-8 text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#14261a] border border-[#2d4734] text-[#9ec4a7]">
              <CheckCircle className="h-6 w-6" />
            </div>
            <p className="font-serif text-base text-[#f4efea]">
              Calibration Updated!
            </p>
            <p className="text-xs text-[#a8a196]">
              Future {product.brand} recommendations now adjust based on this feedback.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <p className="text-xs text-[#a8a196]">
                Garment: <span className="text-[#f4efea] font-medium">{product.title}</span> ({product.brand})
              </p>
              <p className="text-xs text-[#a8a196] mt-0.5">
                Recommended was: <span className="font-medium text-[#c5a880]">Size {result.recommendedSize}</span>
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#c5a880] mb-1">
                Size you tried on / acquired:
              </label>
              <input
                type="text"
                value={sizePurchased}
                onChange={(e) => setSizePurchased(e.target.value)}
                className="w-full rounded-xl border border-[#2d2924] bg-[#09090b] px-3.5 py-2.5 text-xs font-semibold text-[#f4efea] focus:border-[#c5a880] focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#c5a880] mb-2">
                Real-World Fit Experience:
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: 'too_small', label: 'Ran Small', desc: 'Tight in areas' },
                  { key: 'perfect', label: 'Flawless Fit', desc: 'True to size' },
                  { key: 'too_large', label: 'Ran Large', desc: 'Excess ease' },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setRating(item.key as FitFeedbackRating)}
                    className={`flex flex-col items-center rounded-xl border p-3 text-center transition-all ${
                      rating === item.key
                        ? 'border-[#c5a880] bg-[#c5a880]/15 text-[#f4efea]'
                        : 'border-[#2d2924] bg-[#0e0e12] hover:border-[#3d3832] text-[#a8a196]'
                    }`}
                  >
                    <span className="text-xs font-semibold text-[#f4efea]">
                      {item.label}
                    </span>
                    <span className="text-[10px] text-[#a8a196] mt-0.5">
                      {item.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#c5a880] mb-1">
                Atelier Notes (Optional):
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Sleeves were 1cm longer than expected, chest was perfection..."
                rows={2}
                className="w-full rounded-xl border border-[#2d2924] bg-[#09090b] px-3.5 py-2 text-xs text-[#f4efea] placeholder:text-[#6e685f] focus:border-[#c5a880] focus:outline-hidden"
              />
            </div>

            <div className="flex justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-[#2d2924] px-4 py-2 text-xs font-medium text-[#d4c3b3] hover:bg-[#1a1a21]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#c5a880] px-6 py-2 text-xs font-semibold uppercase tracking-wider text-[#09090b] hover:bg-[#d8c09d] transition-all"
              >
                Save Calibration
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
