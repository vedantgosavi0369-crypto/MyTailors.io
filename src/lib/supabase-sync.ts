import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import {
  UserProfile,
  GarmentProduct,
  SearchHistoryItem,
  FitFeedback,
  FitFeedbackRating,
  GarmentType,
  ConfidenceLevel,
} from '@/types';

// ============================================================================
// UUID Sanitization & Generation (RFC 4122 v4 Compliant)
// ============================================================================

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Checks whether a given string is a valid RFC 4122 UUID.
 */
export function isValidUuid(id?: string | null): boolean {
  if (!id || typeof id !== 'string') return false;
  return UUID_REGEX.test(id.trim());
}

/**
 * Generates a random RFC 4122 v4 UUID.
 */
export function generateV4Uuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback RFC 4122 v4 random generator
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * 32-bit FNV-1a hash algorithm for stable, deterministic pseudo-random seeds.
 */
function fnv1a(str: string, seed = 0x811c9dc5): number {
  let hash = seed;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Converts any local identifier (e.g. 'prof_1', 'fb_17000', or raw string)
 * into a valid, deterministic RFC 4122 v4 UUID.
 *
 * If the input is already a valid UUID, it is returned normalized.
 * If input is missing or empty, a fresh v4 UUID is generated.
 */
export function toValidUuid(id?: string | null, namespace = 'trialroom'): string {
  if (!id || typeof id !== 'string' || id.trim() === '') {
    return generateV4Uuid();
  }

  const trimmed = id.trim();
  if (isValidUuid(trimmed)) {
    return trimmed.toLowerCase();
  }

  // Deterministically map arbitrary string to 16 bytes for RFC 4122 v4 UUID
  const input = `${namespace}:${trimmed}`;
  const h1 = fnv1a(input, 0x811c9dc5);
  const h2 = fnv1a(input, 0x9e3779b9);
  const h3 = fnv1a(input, 0x27d4eb2f);
  const h4 = fnv1a(input, 0x165667b1);

  const hex1 = h1.toString(16).padStart(8, '0');
  const hex2 = h2.toString(16).padStart(8, '0');
  const hex3 = h3.toString(16).padStart(8, '0');
  const hex4 = h4.toString(16).padStart(8, '0');

  const rawHex = (hex1 + hex2 + hex3 + hex4).slice(0, 32);

  // Set RFC 4122 version 4 (nibble 12 -> '4') and variant 1 (nibble 16 -> '8', '9', 'a', or 'b')
  const part1 = rawHex.slice(0, 8);
  const part2 = rawHex.slice(8, 12);
  const part3 = '4' + rawHex.slice(13, 16);
  const variantChar = ['8', '9', 'a', 'b'][parseInt(rawHex.charAt(16), 16) % 4];
  const part4 = variantChar + rawHex.slice(17, 20);
  const part5 = rawHex.slice(20, 32);

  return `${part1}-${part2}-${part3}-${part4}-${part5}`.toLowerCase();
}

// ============================================================================
// Data Transformation: camelCase <-> snake_case Schema Mappings
// ============================================================================

export interface DbProfileRow {
  id: string;
  user_id: string | null;
  name: string;
  gender: 'men' | 'women' | 'unisex';
  avatar_color: string;
  default_fit_preference: 'slim' | 'regular' | 'loose';
  measurements: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export function userProfileToDb(profile: UserProfile, userId?: string | null): DbProfileRow {
  const now = new Date().toISOString();
  return {
    id: toValidUuid(profile.id),
    user_id: userId && isValidUuid(userId) ? userId : null,
    name: profile.name || 'Unnamed Profile',
    gender: (profile.gender as 'men' | 'women' | 'unisex') || 'unisex',
    avatar_color: profile.avatarColor || 'from-indigo-600 to-violet-600',
    default_fit_preference: profile.defaultFitPreference || 'regular',
    measurements: profile.measurements || {},
    created_at: profile.createdAt || now,
    updated_at: now,
  };
}

export function dbToUserProfile(row: any): UserProfile {
  return {
    id: row.id,
    name: row.name,
    gender: row.gender || 'unisex',
    avatarColor: row.avatar_color || 'from-indigo-600 to-violet-600',
    measurements: row.measurements || {
      height: 175,
      chest: 96,
      waist: 82,
      hip: 98,
      shoulder: 45,
      sleeve: 64,
      inseam: 80,
      unit: 'cm',
    },
    defaultFitPreference: row.default_fit_preference || 'regular',
    createdAt: row.created_at || new Date().toISOString(),
  };
}

export interface DbGarmentRow {
  id: string;
  url: string;
  title: string;
  brand: string | null;
  image_url: string | null;
  garment_type: string;
  available_sizes: any[];
  has_published_measurements: boolean;
  data_source: string;
  notes: string | null;
  created_at?: string;
  updated_at?: string;
}

export function garmentProductToDb(product: GarmentProduct): DbGarmentRow {
  const now = new Date().toISOString();
  return {
    id: toValidUuid(product.id || product.url),
    url: product.url || `https://trialroom.ai/item/${product.id}`,
    title: product.title || 'Untitled Garment',
    brand: product.brand || null,
    image_url: product.imageUrl || null,
    garment_type: product.garmentType || 'shirt',
    available_sizes: product.availableSizes || [],
    has_published_measurements: product.hasPublishedMeasurements ?? true,
    data_source: product.dataSource || 'scraped',
    notes: product.notes || null,
    created_at: now,
    updated_at: now,
  };
}

export interface DbSearchRow {
  id: string;
  user_id: string | null;
  profile_id: string | null;
  garment_id: string | null;
  product_url: string | null;
  product_title: string | null;
  product_image: string | null;
  recommended_size: string;
  alternative_size: string | null;
  confidence: 'High' | 'Medium' | 'Low';
  explanation: string;
  fit_score: number;
  ease_breakdown: any[];
  created_at: string;
}

export function searchHistoryItemToDb(
  item: SearchHistoryItem,
  userId?: string | null,
  garmentId?: string | null
): DbSearchRow {
  return {
    id: toValidUuid(item.id),
    user_id: userId && isValidUuid(userId) ? userId : null,
    profile_id: item.profileId ? toValidUuid(item.profileId) : null,
    garment_id: garmentId ? toValidUuid(garmentId) : null,
    product_url: item.product?.url || null,
    product_title: item.product?.title || null,
    product_image: item.product?.imageUrl || null,
    recommended_size: item.result?.recommendedSize || 'M',
    alternative_size: item.result?.alternativeSize || null,
    confidence: (item.result?.confidence as 'High' | 'Medium' | 'Low') || 'Medium',
    explanation: item.result?.explanation || 'Fit evaluated',
    fit_score: item.result?.fitScore ?? 0,
    ease_breakdown: item.result?.easeBreakdown || [],
    created_at: item.timestamp || new Date().toISOString(),
  };
}

export function dbToSearchHistoryItem(row: any): SearchHistoryItem {
  return {
    id: row.id,
    profileId: row.profile_id || '',
    profileName: 'Saved Fit',
    timestamp: row.created_at || new Date().toISOString(),
    product: {
      id: row.garment_id || row.id,
      url: row.product_url || '',
      title: row.product_title || 'Garment',
      brand: '',
      imageUrl: row.product_image || undefined,
      garmentType: 'shirt',
      availableSizes: [],
      hasPublishedMeasurements: true,
      dataSource: 'cached',
    },
    result: {
      garmentId: row.garment_id || '',
      profileId: row.profile_id || '',
      profileName: '',
      fitPreference: 'regular',
      recommendedSize: row.recommended_size || 'M',
      alternativeSize: row.alternative_size || null,
      confidence: (row.confidence as ConfidenceLevel) || 'Medium',
      confidenceReason: '',
      explanation: row.explanation || '',
      fitScore: row.fit_score || 0,
      easeBreakdown: Array.isArray(row.ease_breakdown) ? row.ease_breakdown : [],
      allSizesComparison: [],
      calculatedAt: row.created_at || new Date().toISOString(),
    },
  };
}

export interface DbFeedbackRow {
  id: string;
  search_id: string | null;
  profile_id: string | null;
  brand: string | null;
  garment_type: string | null;
  size_purchased: string;
  recommended_size: string;
  rating: 'too_small' | 'perfect' | 'too_large';
  notes: string | null;
  created_at: string;
}

export function fitFeedbackToDb(
  fb: FitFeedback,
  searchId?: string | null,
  profileId?: string | null
): DbFeedbackRow {
  return {
    id: toValidUuid(fb.id),
    search_id: searchId && isValidUuid(searchId) ? searchId : (fb.searchId && isValidUuid(fb.searchId) ? fb.searchId : null),
    profile_id: profileId && isValidUuid(profileId) ? profileId : (fb.profileId && isValidUuid(fb.profileId) ? toValidUuid(fb.profileId) : null),
    brand: fb.brand || null,
    garment_type: fb.garmentType || null,
    size_purchased: fb.sizePurchased || fb.recommendedSize || 'M',
    recommended_size: fb.recommendedSize || 'M',
    rating: (fb.rating as 'too_small' | 'perfect' | 'too_large') || 'perfect',
    notes: fb.notes || null,
    created_at: fb.createdAt || new Date().toISOString(),
  };
}

export function dbToFitFeedback(row: any): FitFeedback {
  return {
    id: row.id,
    searchId: row.search_id || undefined,
    garmentId: '',
    productTitle: '',
    brand: row.brand || '',
    garmentType: (row.garment_type as GarmentType) || undefined,
    profileId: row.profile_id || '',
    profileName: '',
    sizePurchased: row.size_purchased,
    recommendedSize: row.recommended_size,
    rating: (row.rating as FitFeedbackRating) || 'perfect',
    notes: row.notes || undefined,
    createdAt: row.created_at || new Date().toISOString(),
  };
}

// ============================================================================
// Cloud Operations with Graceful Offline / Unconfigured Fallbacks
// ============================================================================

/**
 * Fetches user profiles from Supabase.
 * Returns empty array if Supabase is unconfigured or call fails.
 */
export async function fetchCloudProfiles(userId?: string): Promise<UserProfile[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  try {
    let query = client.from('profiles').select('*').order('created_at', { ascending: true });
    if (userId && isValidUuid(userId)) {
      query = query.eq('user_id', userId);
    }
    const { data, error } = await query;
    if (error) {
      console.warn('[trialRoom Supabase] fetchCloudProfiles error:', error.message);
      return [];
    }
    return (data || []).map(dbToUserProfile);
  } catch (err) {
    console.warn('[trialRoom Supabase] fetchCloudProfiles exception:', err);
    return [];
  }
}

/**
 * Upserts a single user profile to Supabase.
 */
export async function saveCloudProfile(
  profile: UserProfile,
  userId?: string | null
): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: true };

  try {
    const row = userProfileToDb(profile, userId);
    const { error } = await client.from('profiles').upsert(row, { onConflict: 'id' });
    if (error) {
      console.warn('[trialRoom Supabase] saveCloudProfile error:', error.message);
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.warn('[trialRoom Supabase] saveCloudProfile exception:', err);
    return { success: false, error: err?.message || 'Unknown error' };
  }
}

/**
 * Deletes a profile from Supabase by ID.
 */
export async function deleteCloudProfile(profileId: string): Promise<{ success: boolean }> {
  const client = getSupabaseClient();
  if (!client) return { success: true };

  try {
    const uuid = toValidUuid(profileId);
    const { error } = await client.from('profiles').delete().eq('id', uuid);
    if (error) {
      console.warn('[trialRoom Supabase] deleteCloudProfile error:', error.message);
      return { success: false };
    }
    return { success: true };
  } catch (err) {
    console.warn('[trialRoom Supabase] deleteCloudProfile exception:', err);
    return { success: false };
  }
}

/**
 * Upserts a garment to the shared garments table in Supabase.
 */
export async function saveCloudGarment(
  product: GarmentProduct
): Promise<{ success: boolean; garmentId?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: true, garmentId: toValidUuid(product.id || product.url) };

  try {
    const row = garmentProductToDb(product);
    const { error } = await client.from('garments').upsert(row, { onConflict: 'url' });
    if (error) {
      console.warn('[trialRoom Supabase] saveCloudGarment error:', error.message);
      return { success: false };
    }
    return { success: true, garmentId: row.id };
  } catch (err) {
    console.warn('[trialRoom Supabase] saveCloudGarment exception:', err);
    return { success: false };
  }
}

/**
 * Fetches search history from Supabase.
 */
export async function fetchCloudHistory(userId?: string): Promise<SearchHistoryItem[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  try {
    let query = client
      .from('searches')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(30);

    if (userId && isValidUuid(userId)) {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query;
    if (error) {
      console.warn('[trialRoom Supabase] fetchCloudHistory error:', error.message);
      return [];
    }
    return (data || []).map(dbToSearchHistoryItem);
  } catch (err) {
    console.warn('[trialRoom Supabase] fetchCloudHistory exception:', err);
    return [];
  }
}

/**
 * Saves a search history item to Supabase.
 */
export async function saveCloudHistoryItem(
  item: SearchHistoryItem,
  userId?: string | null
): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: true };

  try {
    // Optionally ensure garment exists in garments table first
    let garmentId: string | null = null;
    if (item.product && item.product.url) {
      const garmentRes = await saveCloudGarment(item.product);
      if (garmentRes.success && garmentRes.garmentId) {
        garmentId = garmentRes.garmentId;
      }
    }

    const row = searchHistoryItemToDb(item, userId, garmentId);

    // If profile_id is referenced, verify or attempt upserting with null profile_id on foreign key failure
    let { error } = await client.from('searches').upsert(row, { onConflict: 'id' });
    if (error && error.code === '23503') {
      // Foreign key violation (e.g. profile or garment does not exist in db)
      const fallbackRow = { ...row, profile_id: null, garment_id: null };
      const retry = await client.from('searches').upsert(fallbackRow, { onConflict: 'id' });
      error = retry.error;
    }

    if (error) {
      console.warn('[trialRoom Supabase] saveCloudHistoryItem error:', error.message);
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.warn('[trialRoom Supabase] saveCloudHistoryItem exception:', err);
    return { success: false, error: err?.message || 'Unknown error' };
  }
}

/**
 * Clears cloud search history for the user.
 */
export async function clearCloudHistory(userId?: string): Promise<{ success: boolean }> {
  const client = getSupabaseClient();
  if (!client) return { success: true };

  try {
    let query = client.from('searches').delete();
    if (userId && isValidUuid(userId)) {
      query = query.eq('user_id', userId);
    } else {
      // Delete without filter if anonymous user or no user_id filter
      query = query.not('id', 'is', null);
    }
    const { error } = await query;
    if (error) {
      console.warn('[trialRoom Supabase] clearCloudHistory error:', error.message);
      return { success: false };
    }
    return { success: true };
  } catch (err) {
    console.warn('[trialRoom Supabase] clearCloudHistory exception:', err);
    return { success: false };
  }
}

/**
 * Fetches feedback from Supabase.
 */
export async function fetchCloudFeedback(): Promise<FitFeedback[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  try {
    const { data, error } = await client
      .from('feedback')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('[trialRoom Supabase] fetchCloudFeedback error:', error.message);
      return [];
    }
    return (data || []).map(dbToFitFeedback);
  } catch (err) {
    console.warn('[trialRoom Supabase] fetchCloudFeedback exception:', err);
    return [];
  }
}

/**
 * Saves fit feedback to Supabase.
 */
export async function saveCloudFeedback(
  feedback: FitFeedback
): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { success: true };

  try {
    const row = fitFeedbackToDb(feedback);

    let { error } = await client.from('feedback').upsert(row, { onConflict: 'id' });
    if (error && error.code === '23503') {
      // If search_id or profile_id failed FK constraint, save with null references
      const safeRow = { ...row, search_id: null, profile_id: null };
      const retry = await client.from('feedback').upsert(safeRow, { onConflict: 'id' });
      error = retry.error;
    }

    if (error) {
      console.warn('[trialRoom Supabase] saveCloudFeedback error:', error.message);
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.warn('[trialRoom Supabase] saveCloudFeedback exception:', err);
    return { success: false, error: err?.message || 'Unknown error' };
  }
}

/**
 * Syncs local items (profiles, history, feedback) into Supabase cloud.
 * Typically triggered on user sign-in to backfill local guest data.
 */
export async function syncAllLocalToCloud(
  profiles: UserProfile[],
  history: SearchHistoryItem[],
  feedback: FitFeedback[],
  userId?: string | null
): Promise<{ syncedProfiles: number; syncedHistory: number; syncedFeedback: number }> {
  if (!isSupabaseConfigured()) {
    return { syncedProfiles: 0, syncedHistory: 0, syncedFeedback: 0 };
  }

  let syncedProfiles = 0;
  let syncedHistory = 0;
  let syncedFeedback = 0;

  for (const prof of profiles) {
    const res = await saveCloudProfile(prof, userId);
    if (res.success) syncedProfiles++;
  }

  for (const item of history) {
    const res = await saveCloudHistoryItem(item, userId);
    if (res.success) syncedHistory++;
  }

  for (const fb of feedback) {
    const res = await saveCloudFeedback(fb);
    if (res.success) syncedFeedback++;
  }

  return { syncedProfiles, syncedHistory, syncedFeedback };
}
