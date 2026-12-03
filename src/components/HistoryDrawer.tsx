'use client';

import React from 'react';
import { X, History, Trash2, ArrowRight } from 'lucide-react';
import { SearchHistoryItem, Unit } from '@/types';

interface HistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  history: SearchHistoryItem[];
  onSelectHistoryItem: (item: SearchHistoryItem) => void;
  onClearHistory: () => void;
  unit: Unit;
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  isOpen,
  onClose,
  history,
  onSelectHistoryItem,
  onClearHistory,
  unit,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#09090b]/80 backdrop-blur-md transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#121216] shadow-2xl border-l border-[#2a2621] transition-all animate-in slide-in-from-right duration-250">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#23201c] p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1e1c18] border border-[#c5a880]/40 text-[#c5a880]">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif text-base font-normal text-[#f4efea]">
                Atelier Size Dossier
              </h3>
              <p className="text-[11px] text-[#a8a196]">
                {history.length} archived recommendation{history.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-[#a8a196] hover:bg-[#1a1a21] hover:text-[#f4efea]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {history.length === 0 ? (
            <div className="py-16 text-center">
              <History className="mx-auto h-8 w-8 text-[#3d3832]" />
              <p className="mt-3 text-xs font-semibold text-[#a8a196]">
                No archived evaluations yet
              </p>
              <p className="text-[11px] text-[#6e685f] mt-1">
                Analyze any garment link to begin your atelier archive.
              </p>
            </div>
          ) : (
            history.map((item, idx) => (
              <div
                key={`${item.id}-${idx}`}
                onClick={() => {
                  onSelectHistoryItem(item);
                  onClose();
                }}
                className="group flex flex-col justify-between rounded-2xl border border-[#23201c] bg-[#0e0e12] p-4 hover:border-[#c5a880]/50 hover:bg-[#16161c] cursor-pointer transition-all duration-200"
              >
                <div className="flex items-start gap-3.5">
                  {item.product.imageUrl ? (
                    <img
                      src={item.product.imageUrl}
                      alt={item.product.title}
                      className="h-14 w-14 rounded-xl object-cover shrink-0 border border-[#23201c]"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#1a1a21] text-[#a8a196]">
                      👗
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-[#c5a880] uppercase tracking-wider">
                        {item.product.brand || 'Atelier'}
                      </span>
                      <span className="text-[10px] text-[#a8a196]">
                        {new Date(item.timestamp).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="truncate text-xs font-medium text-[#f4efea] mt-1 group-hover:text-[#c5a880] transition-colors">
                      {item.product.title}
                    </p>
                    <p className="text-[11px] text-[#a8a196]">
                      Profile: <span className="text-[#d4c3b3]">{item.profileName}</span>
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#23201c] pt-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-[#a8a196]">Match:</span>
                    <span className="font-serif text-sm font-bold text-[#f4efea]">
                      Size {item.result.recommendedSize}
                    </span>
                    <span className="text-[10px] text-[#9ec4a7]">
                      ({item.result.fitScore}%)
                    </span>
                  </div>
                  <span className="flex items-center gap-1 text-[11px] font-medium text-[#c5a880] group-hover:translate-x-1 transition-transform">
                    <span>View Dossier</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Actions */}
        {history.length > 0 && (
          <div className="border-t border-[#23201c] p-4 bg-[#0e0e12]">
            <button
              onClick={onClearHistory}
              className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#2d2924] py-2.5 text-xs font-medium text-[#e08a8a] hover:bg-[#261414] transition-all"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear History</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
