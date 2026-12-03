import { DEFAULT_PROFILES } from './constants';
import { FitFeedback, SearchHistoryItem, Unit, UserProfile } from '../types';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import {
  saveCloudProfile,
  deleteCloudProfile,
  saveCloudHistoryItem,
  clearCloudHistory,
  saveCloudFeedback,
  fetchCloudProfiles,
  fetchCloudHistory,
  fetchCloudFeedback,
  syncAllLocalToCloud,
} from './supabase-sync';

const PROFILES_KEY = 'trialroom_profiles_v1';
const ACTIVE_PROFILE_KEY = 'trialroom_active_profile_id_v1';
const HISTORY_KEY = 'trialroom_search_history_v1';
const FEEDBACK_KEY = 'trialroom_fit_feedback_v1';
const UNIT_KEY = 'trialroom_preferred_unit_v1';

/**
 * Safely get current Supabase user id if authenticated.
 */
async function getCurrentUserId(): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data: { session } } = await client.auth.getSession();
    return session?.user?.id ?? null;
  } catch {
    return null;
  }
}

export function getStoredProfiles(): UserProfile[] {
  if (typeof window === 'undefined') return DEFAULT_PROFILES;
  try {
    const data = localStorage.getItem(PROFILES_KEY);
    if (!data) {
      localStorage.setItem(PROFILES_KEY, JSON.stringify(DEFAULT_PROFILES));
      return DEFAULT_PROFILES;
    }
    return JSON.parse(data);
  } catch (e) {
    console.error('Failed to parse profiles from localStorage', e);
    return DEFAULT_PROFILES;
  }
}

export function saveProfiles(profiles: UserProfile[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
  } catch (err) {
    console.warn('[trialRoom storage] Failed to write profiles to localStorage:', err);
  }

  // Asynchronous cloud write-through
  if (isSupabaseConfigured()) {
    getCurrentUserId()
      .then((userId) => {
        for (const profile of profiles) {
          saveCloudProfile(profile, userId).catch((err) => {
            console.warn('[trialRoom storage] Async cloud profile save failed:', err);
          });
        }
      })
      .catch(() => {});
  }
}

export function deleteStoredProfile(profileId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = getStoredProfiles();
    const updated = existing.filter((p) => p.id !== profileId);
    localStorage.setItem(PROFILES_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('[trialRoom storage] Failed to delete profile locally:', err);
  }

  // Asynchronous cloud deletion
  if (isSupabaseConfigured()) {
    deleteCloudProfile(profileId).catch((err) => {
      console.warn('[trialRoom storage] Async cloud profile delete failed:', err);
    });
  }
}

export function getActiveProfileId(): string {
  if (typeof window === 'undefined') return DEFAULT_PROFILES[0].id;
  try {
    return localStorage.getItem(ACTIVE_PROFILE_KEY) || DEFAULT_PROFILES[0].id;
  } catch {
    return DEFAULT_PROFILES[0].id;
  }
}

export function setActiveProfileId(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ACTIVE_PROFILE_KEY, id);
  } catch (err) {
    console.warn('[trialRoom storage] Failed to set active profile id:', err);
  }
}

export function getStoredUnit(): Unit {
  if (typeof window === 'undefined') return 'cm';
  try {
    return (localStorage.getItem(UNIT_KEY) as Unit) || 'cm';
  } catch {
    return 'cm';
  }
}

export function setStoredUnit(unit: Unit): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(UNIT_KEY, unit);
  } catch (err) {
    console.warn('[trialRoom storage] Failed to set stored unit:', err);
  }
}

export function getSearchHistory(): SearchHistoryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const data = localStorage.getItem(HISTORY_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

export function addSearchHistory(item: SearchHistoryItem): void {
  if (typeof window === 'undefined') return;
  const history = getSearchHistory();
  // Keep up to 30 most recent searches
  const updated = [item, ...history.filter((h) => h.id !== item.id)].slice(0, 30);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('[trialRoom storage] Failed to save search history locally:', err);
  }

  // Asynchronous cloud write-through
  if (isSupabaseConfigured()) {
    getCurrentUserId()
      .then((userId) => {
        saveCloudHistoryItem(item, userId).catch((err) => {
          console.warn('[trialRoom storage] Async cloud search history save failed:', err);
        });
      })
      .catch(() => {});
  }
}

export function clearSearchHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch (err) {
    console.warn('[trialRoom storage] Failed to clear search history locally:', err);
  }

  // Asynchronous cloud clear
  if (isSupabaseConfigured()) {
    getCurrentUserId()
      .then((userId) => {
        clearCloudHistory(userId || undefined).catch((err) => {
          console.warn('[trialRoom storage] Async cloud clear search history failed:', err);
        });
      })
      .catch(() => {});
  }
}

export function getStoredFeedback(): FitFeedback[] {
  if (typeof window === 'undefined') return [];
  try {
    const data = localStorage.getItem(FEEDBACK_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

export function exportLocalData(): { profiles: UserProfile[]; history: SearchHistoryItem[]; feedback: FitFeedback[] } {
  return { profiles: getStoredProfiles(), history: getSearchHistory(), feedback: getStoredFeedback() };
}

export function deleteLocalData(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(PROFILES_KEY);
  localStorage.removeItem(ACTIVE_PROFILE_KEY);
  localStorage.removeItem(HISTORY_KEY);
  localStorage.removeItem(FEEDBACK_KEY);
}

export function addStoredFeedback(feedback: FitFeedback): void {
  if (typeof window === 'undefined') return;
  const list = getStoredFeedback();
  list.unshift(feedback);
  try {
    localStorage.setItem(FEEDBACK_KEY, JSON.stringify(list));
  } catch (err) {
    console.warn('[trialRoom storage] Failed to store feedback locally:', err);
  }

  // Asynchronous cloud write-through
  if (isSupabaseConfigured()) {
    saveCloudFeedback(feedback).catch((err) => {
      console.warn('[trialRoom storage] Async cloud feedback save failed:', err);
    });
  }
}

/**
 * Syncs local items to cloud and pulls remote items into localStorage cache.
 */
export async function syncStorageWithCloud(userId?: string): Promise<{
  profilesCount: number;
  historyCount: number;
  feedbackCount: number;
}> {
  if (!isSupabaseConfigured()) {
    return {
      profilesCount: getStoredProfiles().length,
      historyCount: getSearchHistory().length,
      feedbackCount: getStoredFeedback().length,
    };
  }

  try {
    const localProfiles = getStoredProfiles();
    const localHistory = getSearchHistory();
    const localFeedback = getStoredFeedback();

    // 1. Push local items to cloud
    await syncAllLocalToCloud(localProfiles, localHistory, localFeedback, userId);

    // 2. Pull remote items from cloud
    const [cloudProfiles, cloudHistory, cloudFeedback] = await Promise.all([
      fetchCloudProfiles(userId),
      fetchCloudHistory(userId),
      fetchCloudFeedback(),
    ]);

    // 3. Merge profiles
    if (cloudProfiles && cloudProfiles.length > 0) {
      const mergedMap = new Map<string, UserProfile>();
      localProfiles.forEach((p) => mergedMap.set(p.id, p));
      cloudProfiles.forEach((p) => mergedMap.set(p.id, p));
      const mergedProfiles = Array.from(mergedMap.values());
      localStorage.setItem(PROFILES_KEY, JSON.stringify(mergedProfiles));
    }

    // 4. Merge history
    if (cloudHistory && cloudHistory.length > 0) {
      const mergedMap = new Map<string, SearchHistoryItem>();
      localHistory.forEach((h) => mergedMap.set(h.id, h));
      cloudHistory.forEach((h) => mergedMap.set(h.id, h));
      const mergedHistory = Array.from(mergedMap.values())
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 30);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(mergedHistory));
    }

    // 5. Merge feedback
    if (cloudFeedback && cloudFeedback.length > 0) {
      const mergedMap = new Map<string, FitFeedback>();
      localFeedback.forEach((f) => mergedMap.set(f.id, f));
      cloudFeedback.forEach((f) => mergedMap.set(f.id, f));
      const mergedFeedback = Array.from(mergedMap.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      localStorage.setItem(FEEDBACK_KEY, JSON.stringify(mergedFeedback));
    }

    return {
      profilesCount: getStoredProfiles().length,
      historyCount: getSearchHistory().length,
      feedbackCount: getStoredFeedback().length,
    };
  } catch (err) {
    console.warn('[trialRoom storage] syncStorageWithCloud failed:', err);
    return {
      profilesCount: getStoredProfiles().length,
      historyCount: getSearchHistory().length,
      feedbackCount: getStoredFeedback().length,
    };
  }
}
