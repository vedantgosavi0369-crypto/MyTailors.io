'use client';

import React, { useState } from 'react';
import { X, Plus, TableProperties, Check, Trash2 } from 'lucide-react';
import { GarmentProduct, GarmentSize, GarmentType, Unit } from '@/types';

interface ManualChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitManualGarment: (garment: GarmentProduct) => void;
  unit: Unit;
}

export const ManualChartModal: React.FC<ManualChartModalProps> = ({
  isOpen,
  onClose,
  onSubmitManualGarment,
  unit,
}) => {
  const [title, setTitle] = useState('');
  const [brand, setBrand] = useState('');
  const [garmentType, setGarmentType] = useState<GarmentType>('shirt');
  const [sizes, setSizes] = useState<GarmentSize[]>([
    { sizeLabel: 'S', measurements: { chest: 98, shoulder: 44, length: 70 } },
    { sizeLabel: 'M', measurements: { chest: 104, shoulder: 46, length: 72 } },
    { sizeLabel: 'L', measurements: { chest: 110, shoulder: 48, length: 74 } },
  ]);

  if (!isOpen) return null;

  const handleAddSizeRow = () => {
    setSizes([
      ...sizes,
      {
        sizeLabel: `Size ${sizes.length + 1}`,
        measurements:
          garmentType === 'trouser' || garmentType === 'jeans' || garmentType === 'shorts'
            ? { waist: 82, hip: 98, inseam: 80 }
            : { chest: 106, shoulder: 46, length: 73 },
      },
    ]);
  };

  const handleUpdateMeasurement = (
    index: number,
    field: string,
    valStr: string
  ) => {
    const num = parseFloat(valStr);
    const updated = [...sizes];
    updated[index].measurements[field] = isNaN(num) ? undefined : num;
    setSizes(updated);
  };

  const handleUpdateLabel = (index: number, label: string) => {
    const updated = [...sizes];
    updated[index].sizeLabel = label;
    setSizes(updated);
  };

  const handleRemoveRow = (index: number) => {
    if (sizes.length <= 1) return;
    setSizes(sizes.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const manualGarment: GarmentProduct = {
      id: `manual-${Date.now()}`,
      url: 'https://manual-entry.local',
      title: title.trim() || 'Custom Garment Blueprint',
      brand: brand.trim() || 'Atelier Custom',
      garmentType,
      availableSizes: sizes,
      hasPublishedMeasurements: true,
      dataSource: 'manual',
      notes: 'Manually entered measurements from user size chart.',
    };

    onSubmitManualGarment(manualGarment);
    onClose();
  };

  const isBottom = garmentType === 'trouser' || garmentType === 'jeans' || garmentType === 'shorts';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#09090b]/80 backdrop-blur-md transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#2a2621] bg-[#121216] p-6 sm:p-8 shadow-2xl transition-all animate-in zoom-in-95">
        <div className="flex items-center justify-between border-b border-[#23201c] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1e1c18] border border-[#c5a880]/40 text-[#c5a880]">
              <TableProperties className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-normal text-[#f4efea]">
                Manual Garment Blueprint Entry
              </h3>
              <p className="text-xs text-[#a8a196]">
                Transcribe size chart measurements directly for sub-millimeter match.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-[#a8a196] hover:bg-[#1a1a21] hover:text-[#f4efea]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#c5a880] mb-1.5">
                Garment Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Oxford Tailored Shirt"
                className="w-full rounded-xl border border-[#2d2924] bg-[#09090b] px-3.5 py-2.5 text-xs text-[#f4efea] focus:border-[#c5a880] focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#c5a880] mb-1.5">
                Brand Atelier
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Ralph Lauren, COS"
                className="w-full rounded-xl border border-[#2d2924] bg-[#09090b] px-3.5 py-2.5 text-xs text-[#f4efea] focus:border-[#c5a880] focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#c5a880] mb-1.5">
                Garment Silhouette
              </label>
              <select
                value={garmentType}
                onChange={(e) => setGarmentType(e.target.value as GarmentType)}
                className="w-full rounded-xl border border-[#2d2924] bg-[#09090b] px-3.5 py-2.5 text-xs text-[#f4efea] focus:border-[#c5a880] focus:outline-hidden"
              >
                <option value="shirt">Shirt</option>
                <option value="t-shirt">T-Shirt</option>
                <option value="trouser">Trouser</option>
                <option value="jeans">Jeans</option>
                <option value="hoodie">Hoodie</option>
                <option value="jacket">Jacket / Blazer</option>
                <option value="shorts">Shorts</option>
              </select>
            </div>
          </div>

          {/* Size Chart Table */}
          <div className="rounded-2xl border border-[#23201c] overflow-hidden bg-[#0e0e12]">
            <div className="bg-[#141419] px-4 py-2.5 flex items-center justify-between border-b border-[#23201c]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#c5a880]">
                Size Dimensions ({unit.toUpperCase()})
              </span>
              <button
                type="button"
                onClick={handleAddSizeRow}
                className="flex items-center gap-1 text-xs font-semibold text-[#c5a880] hover:text-[#e2d5c7]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Size Row
              </button>
            </div>

            <div className="p-4 space-y-2.5">
              {sizes.map((sz, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2.5 rounded-xl bg-[#141419] p-2.5 border border-[#23201c]"
                >
                  <input
                    type="text"
                    value={sz.sizeLabel}
                    onChange={(e) => handleUpdateLabel(idx, e.target.value)}
                    placeholder="Size"
                    className="w-20 rounded-lg border border-[#2d2924] bg-[#09090b] px-2.5 py-1.5 text-xs font-bold text-[#f4efea] focus:border-[#c5a880] focus:outline-hidden"
                  />

                  {isBottom ? (
                    <>
                      <input
                        type="number"
                        value={sz.measurements.waist || ''}
                        onChange={(e) => handleUpdateMeasurement(idx, 'waist', e.target.value)}
                        placeholder="Waist"
                        className="w-24 rounded-lg border border-[#2d2924] bg-[#09090b] px-2.5 py-1.5 text-xs text-[#f4efea] focus:border-[#c5a880] focus:outline-hidden"
                      />
                      <input
                        type="number"
                        value={sz.measurements.hip || ''}
                        onChange={(e) => handleUpdateMeasurement(idx, 'hip', e.target.value)}
                        placeholder="Hip"
                        className="w-24 rounded-lg border border-[#2d2924] bg-[#09090b] px-2.5 py-1.5 text-xs text-[#f4efea] focus:border-[#c5a880] focus:outline-hidden"
                      />
                      <input
                        type="number"
                        value={sz.measurements.inseam || ''}
                        onChange={(e) => handleUpdateMeasurement(idx, 'inseam', e.target.value)}
                        placeholder="Inseam"
                        className="w-24 rounded-lg border border-[#2d2924] bg-[#09090b] px-2.5 py-1.5 text-xs text-[#f4efea] focus:border-[#c5a880] focus:outline-hidden"
                      />
                    </>
                  ) : (
                    <>
                      <input
                        type="number"
                        value={sz.measurements.chest || ''}
                        onChange={(e) => handleUpdateMeasurement(idx, 'chest', e.target.value)}
                        placeholder="Chest"
                        className="w-24 rounded-lg border border-[#2d2924] bg-[#09090b] px-2.5 py-1.5 text-xs text-[#f4efea] focus:border-[#c5a880] focus:outline-hidden"
                      />
                      <input
                        type="number"
                        value={sz.measurements.shoulder || ''}
                        onChange={(e) => handleUpdateMeasurement(idx, 'shoulder', e.target.value)}
                        placeholder="Shoulder"
                        className="w-24 rounded-lg border border-[#2d2924] bg-[#09090b] px-2.5 py-1.5 text-xs text-[#f4efea] focus:border-[#c5a880] focus:outline-hidden"
                      />
                      <input
                        type="number"
                        value={sz.measurements.length || ''}
                        onChange={(e) => handleUpdateMeasurement(idx, 'length', e.target.value)}
                        placeholder="Length"
                        className="w-24 rounded-lg border border-[#2d2924] bg-[#09090b] px-2.5 py-1.5 text-xs text-[#f4efea] focus:border-[#c5a880] focus:outline-hidden"
                      />
                    </>
                  )}

                  {sizes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(idx)}
                      className="ml-auto rounded-lg p-1.5 text-[#a8a196] hover:text-[#e08a8a] transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#2d2924] px-5 py-2 text-xs font-medium text-[#d4c3b3] hover:bg-[#1a1a21]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-full bg-[#c5a880] px-6 py-2 text-xs font-semibold uppercase tracking-wider text-[#09090b] hover:bg-[#d8c09d] transition-all"
            >
              <Check className="h-3.5 w-3.5" />
              Save & Evaluate Fit
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
