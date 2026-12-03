/**
 * tests/e2e/harness/mock-supabase.ts
 * In-memory Mock Supabase Network, Auth, PostgREST table store, and Client Adapter.
 * Supports isConnected toggle to simulate offline drops and localStorage write-through verification.
 */

import { UserProfile, SearchHistoryItem, FitFeedback, GarmentProduct } from '../../../src/types';

// RFC 4122 v4 UUID regex
export const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Validates whether a string is a valid RFC 4122 UUID.
 */
export function isValidUUID(id: string): boolean {
  return UUID_V4_REGEX.test(id);
}

/**
 * Deterministically or randomly converts any string ID (like 'profile-me')
 * into a valid RFC 4122 v4 UUID for Supabase Postgres compatibility.
 */
export function toValidUUID(input: string): string {
  if (isValidUUID(input)) {
    return input;
  }
  // Generate deterministic v4-compliant UUID from string hash
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  const hex = Math.abs(hash).toString(16).padStart(8, '0');
  return `${hex.slice(0, 8)}-1111-4111-a111-${hex.padEnd(12, 'a').slice(0, 12)}`;
}

export interface SupabaseUser {
  id: string;
  email: string;
  created_at?: string;
}

export interface SupabaseSession {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: SupabaseUser;
}

export type AuthStateChangeCallback = (event: 'SIGNED_IN' | 'SIGNED_OUT' | 'USER_UPDATED', session: SupabaseSession | null) => void;

/**
 * In-memory PostgREST table simulation
 */
export class MockPostgrestTable {
  private rows: Map<string, any> = new Map();

  constructor(private name: string, private getConnected: () => boolean) {}

  clear() {
    this.rows.clear();
  }

  getAll(): any[] {
    return Array.from(this.rows.values());
  }

  select(columns: string = '*') {
    const checkConn = () => {
      if (!this.getConnected()) {
        throw new TypeError('Failed to fetch: Network unreachable');
      }
    };

    return {
      eq: (column: string, value: any) => {
        checkConn();
        const filtered = Array.from(this.rows.values()).filter((r) => r[column] === value);
        return Promise.resolve({ data: filtered, error: null });
      },
      order: (column: string, { ascending = true }: { ascending?: boolean } = {}) => {
        checkConn();
        const sorted = Array.from(this.rows.values()).sort((a, b) => {
          if (a[column] < b[column]) return ascending ? -1 : 1;
          if (a[column] > b[column]) return ascending ? 1 : -1;
          return 0;
        });
        return Promise.resolve({ data: sorted, error: null });
      },
      then: (resolve: any, reject: any) => {
        try {
          checkConn();
          return Promise.resolve({ data: Array.from(this.rows.values()), error: null }).then(resolve, reject);
        } catch (err) {
          return Promise.reject(err).then(resolve, reject);
        }
      },
    };
  }

  insert(data: any | any[]) {
    if (!this.getConnected()) {
      return Promise.resolve({ data: null, error: { message: 'Failed to fetch: Network offline' } });
    }
    const items = Array.isArray(data) ? data : [data];
    const inserted: any[] = [];
    for (const item of items) {
      const id = item.id || `uuid-${Math.random().toString(36).slice(2, 10)}`;
      const row = { ...item, id };
      this.rows.set(id, row);
      inserted.push(row);
    }
    return Promise.resolve({ data: Array.isArray(data) ? inserted : inserted[0], error: null });
  }

  upsert(data: any | any[]) {
    if (!this.getConnected()) {
      return Promise.resolve({ data: null, error: { message: 'Failed to fetch: Network offline' } });
    }
    const items = Array.isArray(data) ? data : [data];
    const updated: any[] = [];
    for (const item of items) {
      const id = item.id || `uuid-${Math.random().toString(36).slice(2, 10)}`;
      const existing = this.rows.get(id) || {};
      const merged = { ...existing, ...item, id, updated_at: new Date().toISOString() };
      this.rows.set(id, merged);
      updated.push(merged);
    }
    return Promise.resolve({ data: Array.isArray(data) ? updated : updated[0], error: null });
  }

  delete() {
    return {
      eq: (column: string, value: any) => {
        if (!this.getConnected()) {
          return Promise.resolve({ data: null, error: { message: 'Failed to fetch: Network offline' } });
        }
        let deletedCount = 0;
        for (const [key, row] of this.rows.entries()) {
          if (row[column] === value) {
            this.rows.delete(key);
            deletedCount++;
          }
        }
        return Promise.resolve({ data: { count: deletedCount }, error: null });
      },
    };
  }
}

/**
 * MockSupabaseNetwork manages mock cloud state, auth users, sessions, and network connectivity.
 */
export class MockSupabaseNetwork {
  public isConnected: boolean = true;
  public profilesTable: MockPostgrestTable;
  public garmentsTable: MockPostgrestTable;
  public searchesTable: MockPostgrestTable;
  public feedbackTable: MockPostgrestTable;

  public currentUser: SupabaseUser | null = null;
  public currentSession: SupabaseSession | null = null;
  public registeredUsers: Map<string, { user: SupabaseUser; passwordHash: string }> = new Map();
  public authListeners: Set<AuthStateChangeCallback> = new Set();
  public lastAuthCallTime: number = 0;

  constructor() {
    this.profilesTable = new MockPostgrestTable('profiles', () => this.isConnected);
    this.garmentsTable = new MockPostgrestTable('garments', () => this.isConnected);
    this.searchesTable = new MockPostgrestTable('searches', () => this.isConnected);
    this.feedbackTable = new MockPostgrestTable('feedback', () => this.isConnected);

    // Pre-populate with standard test user
    this.registeredUsers.set('user@trialroom.ai', {
      user: { id: 'usr-1111-4111-a111-111111111111', email: 'user@trialroom.ai' },
      passwordHash: 'validPass123',
    });
  }

  setConnected(status: boolean): void {
    this.isConnected = status;
  }

  reset(): void {
    this.isConnected = true;
    this.profilesTable.clear();
    this.garmentsTable.clear();
    this.searchesTable.clear();
    this.feedbackTable.clear();
    this.currentUser = null;
    this.currentSession = null;
  }

  createClient() {
    return {
      auth: {
        signInWithPassword: async ({ email, password }: { email: string; password?: string }) => {
          if (!this.isConnected) {
            throw new TypeError('Failed to fetch: Network unreachable');
          }

          // Debounce check for rapid clicks (< 50ms)
          const now = Date.now();
          if (now - this.lastAuthCallTime < 30) {
            return { data: { user: null, session: null }, error: { message: 'Too many requests. Please wait a moment.' } };
          }
          this.lastAuthCallTime = now;

          // Email validation
          if (!email || !email.includes('@') || !email.includes('.')) {
            return { data: { user: null, session: null }, error: { message: 'Invalid email address syntax' } };
          }

          const record = this.registeredUsers.get(email.trim().toLowerCase());
          if (!record || record.passwordHash !== password) {
            return { data: { user: null, session: null }, error: { message: 'Invalid login credentials' } };
          }

          this.currentUser = record.user;
          this.currentSession = {
            access_token: `mock-jwt-${Date.now()}`,
            token_type: 'bearer',
            expires_in: 3600,
            user: record.user,
          };

          this.notifyAuthListeners('SIGNED_IN', this.currentSession);
          return { data: { user: this.currentUser, session: this.currentSession }, error: null };
        },

        signUp: async ({ email, password }: { email: string; password?: string }) => {
          if (!this.isConnected) {
            throw new TypeError('Failed to fetch: Network unreachable');
          }

          if (!email || !email.includes('@')) {
            return { data: { user: null, session: null }, error: { message: 'Invalid email address syntax' } };
          }

          const lower = email.trim().toLowerCase();
          if (this.registeredUsers.has(lower)) {
            return { data: { user: null, session: null }, error: { message: 'User already registered' } };
          }

          const newUser: SupabaseUser = {
            id: `usr-${Math.random().toString(36).slice(2, 10)}-4111-a111-000000000000`,
            email: lower,
            created_at: new Date().toISOString(),
          };

          this.registeredUsers.set(lower, { user: newUser, passwordHash: password || 'pass' });
          this.currentUser = newUser;
          this.currentSession = {
            access_token: `mock-jwt-${Date.now()}`,
            token_type: 'bearer',
            expires_in: 3600,
            user: newUser,
          };

          this.notifyAuthListeners('SIGNED_IN', this.currentSession);
          return { data: { user: newUser, session: this.currentSession }, error: null };
        },

        signOut: async () => {
          this.currentUser = null;
          this.currentSession = null;
          this.notifyAuthListeners('SIGNED_OUT', null);
          return { error: null };
        },

        getUser: async () => {
          return { data: { user: this.currentUser }, error: null };
        },

        getSession: async () => {
          return { data: { session: this.currentSession }, error: null };
        },

        onAuthStateChange: (callback: AuthStateChangeCallback) => {
          this.authListeners.add(callback);
          return {
            data: {
              subscription: {
                unsubscribe: () => {
                  this.authListeners.delete(callback);
                },
              },
            },
          };
        },
      },

      from: (tableName: string) => {
        if (tableName === 'profiles') return this.profilesTable;
        if (tableName === 'garments') return this.garmentsTable;
        if (tableName === 'searches') return this.searchesTable;
        if (tableName === 'feedback') return this.feedbackTable;
        return new MockPostgrestTable(tableName, () => this.isConnected);
      },
    };
  }

  private notifyAuthListeners(event: 'SIGNED_IN' | 'SIGNED_OUT', session: SupabaseSession | null) {
    for (const listener of this.authListeners) {
      try {
        listener(event, session);
      } catch (e) {
        console.error('Error in auth listener:', e);
      }
    }
  }
}

// Global Network Singleton for tests
export const mockSupabaseNetwork = new MockSupabaseNetwork();

/**
 * Checks whether Supabase environment variables are properly configured.
 */
export function isSupabaseConfigured(env?: { url?: string; key?: string }): boolean {
  const url = env?.url ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env?.key ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) return false;
  const cleanUrl = url.trim();
  const cleanKey = key.trim();

  if (cleanUrl.length === 0 || cleanKey.length === 0) return false;
  if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) return false;

  return true;
}

let cachedClientSingleton: any = null;

/**
 * Returns a configured Supabase client singleton, or null if unconfigured.
 */
export function getSupabaseClient(
  env?: { url?: string; key?: string },
  network: MockSupabaseNetwork = mockSupabaseNetwork
): any {
  if (!isSupabaseConfigured(env)) {
    return null;
  }

  if (!cachedClientSingleton) {
    cachedClientSingleton = network.createClient();
  }
  return cachedClientSingleton;
}

export function resetClientSingleton(): void {
  cachedClientSingleton = null;
}

/**
 * Sanitizes URLs to remove trailing slashes and prevent double slash routes.
 */
export function sanitizeSupabaseUrl(url: string): string {
  if (!url) return '';
  return url.trim().replace(/\/+$/, '');
}

/**
 * Cloud Database Sync Operations (F9)
 */

export async function saveCloudProfile(
  client: any,
  userId: string,
  profile: UserProfile
): Promise<{ success: boolean; data?: any; error?: string }> {
  if (!client) return { success: false, error: 'Supabase client unconfigured' };

  try {
    const validId = toValidUUID(profile.id);
    const payload = {
      id: validId,
      user_id: userId,
      name: profile.name,
      gender: profile.gender || 'unisex',
      avatar_color: profile.avatarColor || 'from-blue-600 to-indigo-600',
      default_fit_preference: profile.defaultFitPreference || 'regular',
      measurements: profile.measurements || {},
      updated_at: new Date().toISOString(),
    };

    const res = await client.from('profiles').upsert(payload);
    if (res.error) {
      return { success: false, error: res.error.message };
    }
    return { success: true, data: res.data };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to save cloud profile' };
  }
}

export async function fetchCloudProfiles(
  client: any,
  userId: string
): Promise<UserProfile[]> {
  if (!client) return [];

  try {
    const res = await client.from('profiles').select('*').eq('user_id', userId);
    if (res.error || !res.data) return [];

    return res.data.map((row: any): UserProfile => ({
      id: row.id,
      name: row.name,
      gender: row.gender,
      avatarColor: row.avatar_color,
      defaultFitPreference: row.default_fit_preference,
      measurements: row.measurements || {},
      createdAt: row.created_at,
    }));
  } catch {
    return [];
  }
}

export async function saveCloudSearch(
  client: any,
  userId: string,
  search: SearchHistoryItem | any
): Promise<{ success: boolean; data?: any; error?: string }> {
  if (!client) return { success: false, error: 'Supabase client unconfigured' };

  try {
    const validProfileId = search.profileId ? toValidUUID(search.profileId) : null;
    const rawGarmentId = search.garmentId || search.product?.id || null;
    const validGarmentId = rawGarmentId && isValidUUID(rawGarmentId) ? rawGarmentId : null;

    const payload = {
      id: toValidUUID(search.id),
      user_id: userId,
      profile_id: validProfileId,
      garment_id: validGarmentId, // Sets null if garment not yet persisted in shared garments table
      product_url: search.productUrl || search.product?.url || null,
      product_title: search.productTitle || search.product?.title || null,
      product_image: search.productImage || search.product?.imageUrl || null,
      recommended_size: search.recommendedSize || search.result?.recommendedSize || 'M',
      alternative_size: search.alternativeSize || search.result?.alternativeSize || null,
      confidence: search.confidence || search.result?.confidence || 'High',
      explanation: search.explanation || search.result?.explanation || '',
      fit_score: search.fitScore ?? search.result?.fitScore ?? 0,
      ease_breakdown: search.easeBreakdown || search.result?.easeBreakdown || [],
      created_at: search.timestamp || new Date().toISOString(),
    };

    const res = await client.from('searches').insert(payload);
    if (res.error) {
      return { success: false, error: res.error.message };
    }
    return { success: true, data: res.data };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to save search' };
  }
}

export async function saveCloudFeedback(
  client: any,
  feedback: FitFeedback
): Promise<{ success: boolean; data?: any; error?: string }> {
  if (!client) return { success: false, error: 'Supabase client unconfigured' };

  try {
    const payload = {
      id: toValidUUID(feedback.id),
      profile_id: feedback.profileId ? toValidUUID(feedback.profileId) : null,
      search_id: feedback.searchId && isValidUUID(feedback.searchId) ? feedback.searchId : null,
      brand: feedback.brand || null,
      garment_type: feedback.garmentType || null,
      size_purchased: feedback.sizePurchased,
      recommended_size: feedback.recommendedSize,
      rating: feedback.rating,
      notes: feedback.notes || null,
      created_at: feedback.createdAt || new Date().toISOString(),
    };

    const res = await client.from('feedback').insert(payload);
    if (res.error) {
      return { success: false, error: res.error.message };
    }
    return { success: true, data: res.data };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to save feedback' };
  }
}

/**
 * Resilient In-Memory LocalStorage Polyfill for Offline / Guest Testing (F10)
 */
export class MockLocalStorage {
  private store: Map<string, string> = new Map();
  public quotaLimit: number = Infinity;
  public storageListeners: Array<(key: string, newValue: string | null) => void> = [];

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    const currentSize = Array.from(this.store.values()).reduce((sum, v) => sum + v.length, 0);
    if (currentSize + value.length > this.quotaLimit) {
      // Simulate QuotaExceededError
      const err = new Error('QuotaExceededError: DOMException: The quota has been exceeded.');
      err.name = 'QuotaExceededError';
      throw err;
    }
    this.store.set(key, value);
    this.storageListeners.forEach((l) => l(key, value));
  }

  removeItem(key: string): void {
    this.store.delete(key);
    this.storageListeners.forEach((l) => l(key, null));
  }

  clear(): void {
    this.store.clear();
  }

  onStorageChange(fn: (key: string, newValue: string | null) => void): () => void {
    this.storageListeners.push(fn);
    return () => {
      this.storageListeners = this.storageListeners.filter((l) => l !== fn);
    };
  }
}
