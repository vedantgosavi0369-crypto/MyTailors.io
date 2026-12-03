'use client';

import React, { useState, useEffect } from 'react';
import { X, User, AlertCircle, Trash2, Check } from 'lucide-react';
import { FitPreference, Unit, UserProfile } from '@/types';
import { REALISTIC_RANGES } from '@/lib/constants';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveProfile: (profile: UserProfile) => void;
  onDeleteProfile?: (id: string) => void;
  editingProfile?: UserProfile | null;
  unit: Unit;
}

const AVATAR_GRADIENTS = [
  'from-[#c5a880] to-[#e2d5c7]',
  'from-[#9ec4a7] to-[#d4c3b3]',
  'from-[#e5a967] to-[#c5a880]',
  'from-[#e08a8a] to-[#d4c3b3]',
  'from-[#b8aea2] to-[#7a7267]',
  'from-[#8f887c] to-[#c5a880]',
];

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  onSaveProfile,
  onDeleteProfile,
  editingProfile,
  unit,
}) => {
  const isEditing = !!editingProfile;

  const [name, setName] = useState('');
  const [gender, setGender] = useState<'men' | 'women' | 'unisex'>('unisex');
  const [avatarColor, setAvatarColor] = useState(AVATAR_GRADIENTS[0]);
  const [fitPreference, setFitPreference] = useState<FitPreference>('regular');

  // Body measurements stored internally in cm
  const [chest, setChest] = useState(96);
  const [waist, setWaist] = useState(82);
  const [hip, setHip] = useState(98);
  const [shoulder, setShoulder] = useState(45);
  const [sleeve, setSleeve] = useState(63);
  const [inseam, setInseam] = useState(80);
  const [height, setHeight] = useState(175);
  const [weight, setWeight] = useState(72);

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (editingProfile) {
      setName(editingProfile.name);
      setGender(editingProfile.gender);
      setAvatarColor(editingProfile.avatarColor);
      setFitPreference(editingProfile.defaultFitPreference);

      const m = editingProfile.measurements;
      setChest(m.chest || 96);
      setWaist(m.waist || 82);
      setHip(m.hip || 98);
      setShoulder(m.shoulder || 45);
      setSleeve(m.sleeve || 63);
      setInseam(m.inseam || 80);
      setHeight(m.height || 175);
      setWeight(m.weight || 70);
    } else {
      setName('');
      setGender('unisex');
      setAvatarColor(AVATAR_GRADIENTS[0]);
      setFitPreference('regular');
      setChest(96);
      setWaist(82);
      setHip(98);
      setShoulder(45);
      setSleeve(63);
      setInseam(80);
      setHeight(175);
      setWeight(70);
    }
    setErrors({});
  }, [editingProfile, isOpen]);

  if (!isOpen) return null;

  // Convert CM to IN for display if unit === 'in'
  const displayVal = (cmVal: number) => {
    return unit === 'in' ? Math.round((cmVal / 2.54) * 10) / 10 : cmVal;
  };

  const handleValChange = (field: string, rawVal: number) => {
    const cmVal = unit === 'in' ? Math.round(rawVal * 2.54 * 10) / 10 : rawVal;

    switch (field) {
      case 'chest':
        setChest(cmVal);
        break;
      case 'waist':
        setWaist(cmVal);
        break;
      case 'hip':
        setHip(cmVal);
        break;
      case 'shoulder':
        setShoulder(cmVal);
        break;
      case 'sleeve':
        setSleeve(cmVal);
        break;
      case 'inseam':
        setInseam(cmVal);
        break;
      case 'height':
        setHeight(cmVal);
        break;
      case 'weight':
        setWeight(cmVal);
        break;
    }
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) {
      newErrors.name = 'Profile name is required';
    }

    if (chest < REALISTIC_RANGES.chest.min || chest > REALISTIC_RANGES.chest.max) {
      newErrors.chest = `Chest must be between ${REALISTIC_RANGES.chest.min}-${REALISTIC_RANGES.chest.max} cm`;
    }
    if (waist < REALISTIC_RANGES.waist.min || waist > REALISTIC_RANGES.waist.max) {
      newErrors.waist = `Waist must be between ${REALISTIC_RANGES.waist.min}-${REALISTIC_RANGES.waist.max} cm`;
    }
    if (hip < REALISTIC_RANGES.hip.min || hip > REALISTIC_RANGES.hip.max) {
      newErrors.hip = `Hip must be between ${REALISTIC_RANGES.hip.min}-${REALISTIC_RANGES.hip.max} cm`;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;

    const profileToSave: UserProfile = {
      id: editingProfile ? editingProfile.id : `profile-${Date.now()}`,
      name: name.trim(),
      gender,
      avatarColor,
      defaultFitPreference: fitPreference,
      createdAt: editingProfile ? editingProfile.createdAt : new Date().toISOString(),
      measurements: {
        height,
        weight,
        chest,
        waist,
        hip,
        shoulder,
        sleeve,
        inseam,
        unit: 'cm',
      },
    };

    onSaveProfile(profileToSave);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#09090b]/80 backdrop-blur-md transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#2a2621] bg-[#121216] p-6 sm:p-8 shadow-2xl transition-all animate-in zoom-in-95">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#23201c] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1e1c18] border border-[#c5a880]/40 text-[#c5a880]">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-normal text-[#f4efea]">
                {isEditing ? `Edit Atelier Profile: ${editingProfile?.name}` : 'Create Bespoke Profile'}
              </h3>
              <p className="text-xs text-[#a8a196]">
                Calibrate body measurements for precision fit grading.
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

        {/* Basic Info */}
        <div className="mt-6 space-y-5">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#c5a880] mb-1.5">
              Profile Name / Client Alias
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Alex, Marcus, Elena..."
              className="w-full rounded-xl border border-[#2d2924] bg-[#09090b] px-4 py-3 text-sm text-[#f4efea] placeholder:text-[#6e685f] focus:border-[#c5a880] focus:outline-hidden transition-all"
            />
            {errors.name && (
              <p className="mt-1 flex items-center gap-1 text-xs text-[#e08a8a]">
                <AlertCircle className="h-3.5 w-3.5" />
                {errors.name}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#c5a880] mb-1.5">
                Garment Cut Focus
              </label>
              <div className="flex rounded-xl border border-[#2d2924] bg-[#09090b] p-1">
                {(['men', 'women', 'unisex'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`flex-1 rounded-lg py-2 text-xs font-medium capitalize tracking-wide transition-all ${
                      gender === g
                        ? 'bg-[#c5a880] text-[#09090b] font-semibold shadow-xs'
                        : 'text-[#a8a196] hover:text-[#f4efea]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#c5a880] mb-1.5">
                Profile Monogram Hue
              </label>
              <div className="flex items-center gap-2 pt-2">
                {AVATAR_GRADIENTS.map((grad) => (
                  <button
                    key={grad}
                    type="button"
                    onClick={() => setAvatarColor(grad)}
                    className={`h-6 w-6 rounded-full bg-gradient-to-tr ${grad} transition-transform ${
                      avatarColor === grad ? 'scale-115 ring-2 ring-[#c5a880] ring-offset-2 ring-offset-[#121216]' : 'opacity-70'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Silhouette Drape Preference */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#c5a880] mb-2">
              Default Silhouette Drape
            </label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { key: 'slim', label: 'Slim Cut', desc: 'Close to body, minimal ease' },
                { key: 'regular', label: 'Tailored', desc: 'Classic comfort room' },
                { key: 'loose', label: 'Relaxed', desc: 'Fluid drape, oversized' },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setFitPreference(item.key as FitPreference)}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                    fitPreference === item.key
                      ? 'border-[#c5a880] bg-[#c5a880]/10 text-[#f4efea]'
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

          {/* Body Measurements Blueprint */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#c5a880]">
                Geometry Blueprint ({unit.toUpperCase()})
              </h4>
              <span className="text-[11px] text-[#a8a196]">
                Stored in metric mm
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { key: 'chest', label: 'Chest / Bust', val: chest, min: 60, max: 160 },
                { key: 'waist', label: 'Natural Waist', val: waist, min: 50, max: 150 },
                { key: 'hip', label: 'Hips / Seat', val: hip, min: 60, max: 160 },
                { key: 'shoulder', label: 'Shoulders', val: shoulder, min: 32, max: 65 },
                { key: 'sleeve', label: 'Sleeve Length', val: sleeve, min: 45, max: 90 },
                { key: 'inseam', label: 'Inseam Leg', val: inseam, min: 55, max: 105 },
                { key: 'height', label: 'Height', val: height, min: 120, max: 220 },
                { key: 'weight', label: 'Weight (kg)', val: weight, min: 35, max: 180 },
              ].map((item) => (
                <div key={item.key} className="rounded-xl border border-[#23201c] bg-[#0e0e12] p-3">
                  <div className="flex items-center justify-between text-xs text-[#a8a196]">
                    <label className="text-[11px]">{item.label}</label>
                    <span className="font-semibold text-[#f4efea]">
                      {displayVal(item.val)} {item.key === 'weight' ? 'kg' : unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={item.min}
                    max={item.max}
                    value={item.val}
                    onChange={(e) => handleValChange(item.key, parseFloat(e.target.value))}
                    className="mt-2 w-full accent-[#c5a880]"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-8 flex items-center justify-between border-t border-[#23201c] pt-5">
          {isEditing && onDeleteProfile && (
            <button
              type="button"
              onClick={() => {
                if (confirm('Are you sure you want to delete this profile?')) {
                  onDeleteProfile(editingProfile.id);
                  onClose();
                }
              }}
              className="flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-[#e08a8a] hover:bg-[#261414] transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Profile
            </button>
          )}

          <div className="ml-auto flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#2d2924] px-5 py-2 text-xs font-medium text-[#d4c3b3] hover:bg-[#1a1a21] transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-2 rounded-full bg-[#c5a880] px-6 py-2 text-xs font-semibold uppercase tracking-wider text-[#09090b] hover:bg-[#d8c09d] transition-all"
            >
              <Check className="h-3.5 w-3.5" />
              Save Profile
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
