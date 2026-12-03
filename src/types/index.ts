export type Unit = 'cm' | 'in';

export type FitPreference = 'slim' | 'regular' | 'loose';

export interface BodyMeasurements {
  height: number; // in cm
  weight?: number; // in kg
  chest: number; // in cm
  waist: number; // in cm
  hip: number; // in cm
  shoulder: number; // in cm
  sleeve: number; // in cm
  inseam: number; // in cm
  neck?: number; // in cm
  unit: Unit;
}

export interface UserProfile {
  id: string;
  name: string;
  gender: 'men' | 'women' | 'unisex';
  avatarColor: string;
  measurements: BodyMeasurements;
  defaultFitPreference: FitPreference;
  createdAt: string;
}

export type GarmentType = 
  | 'shirt' 
  | 't-shirt' 
  | 'trouser' 
  | 'jeans' 
  | 'jacket' 
  | 'hoodie' 
  | 'dress' 
  | 'shorts';

export interface GarmentSize {
  sizeLabel: string; // e.g. "S", "M", "L", "XL", "30", "32", "34"
  measurements: {
    chest?: number; // in cm
    waist?: number; // in cm
    hip?: number; // in cm
    shoulder?: number; // in cm
    sleeve?: number; // in cm
    inseam?: number; // in cm
    length?: number; // in cm
    thigh?: number; // in cm
    neck?: number; // in cm
    [key: string]: number | undefined;
  };
}

export interface GarmentProduct {
  id: string;
  url: string;
  title: string;
  brand: string;
  imageUrl?: string;
  garmentType: GarmentType;
  availableSizes: GarmentSize[];
  hasPublishedMeasurements: boolean;
  dataSource: 'scraped' | 'ai_extracted' | 'cached' | 'manual' | 'json_ld' | 'html_table' | 'gemini_text' | 'gemini_image' | 'community';
  measurementBasis?: 'garment_flat' | 'garment_circumference' | 'body_range' | 'unknown';
  completeness?: number;
  notes?: string;
}

export type ConfidenceLevel = 'High' | 'Medium' | 'Low';

export interface EaseBreakdownItem {
  dimension: string;
  userValue: number;
  garmentValue: number;
  diff: number; // garmentValue - userValue (Ease in cm)
  targetEaseRange: [number, number];
  status: 'tight' | 'ideal' | 'loose' | 'missing';
  comment: string;
}

export interface SizeScoreItem {
  sizeLabel: string;
  score: number; // 0 to 100
  fitStatus: 'Too Tight' | 'Snug' | 'Recommended' | 'Relaxed' | 'Oversized';
  measurements: Record<string, number | undefined>;
}

export interface MatchResult {
  garmentId: string;
  profileId: string;
  profileName: string;
  fitPreference: FitPreference;
  recommendedSize: string;
  alternativeSize: string | null;
  confidence: ConfidenceLevel;
  confidenceReason: string;
  explanation: string;
  fitScore: number; // 0 - 100
  easeBreakdown: EaseBreakdownItem[];
  allSizesComparison: SizeScoreItem[];
  calibrationOffset?: number;
  calculatedAt: string;
}

export type FitFeedbackRating = 'too_small' | 'perfect' | 'too_large';

export interface FitFeedback {
  id: string;
  searchId?: string;
  garmentId: string;
  productTitle: string;
  brand: string;
  garmentType?: GarmentType;
  profileId: string;
  profileName: string;
  sizePurchased: string;
  recommendedSize: string;
  rating: FitFeedbackRating;
  notes?: string;
  createdAt: string;
}

export interface BrandCalibrationResult {
  offset: number; // in cm, clamped [-3.5, +3.5]
  sampleCount: number;
  confidence: 'none' | 'low' | 'medium' | 'high';
  note?: string;
}

export interface SearchHistoryItem {
  id: string;
  product: GarmentProduct;
  result: MatchResult;
  profileId: string;
  profileName: string;
  timestamp: string;
}

export interface AggregatedOutfitProduct {
  id: string;
  title: string;
  brand: string;
  sourceSite: string; // e.g. "Farfetch", "Zara", "Nordstrom", "ASOS", "SSENSE", "Mango", "Uniqlo", "Reiss"
  sourceSiteUrl: string; // e.g. "https://www.farfetch.com"
  productUrl: string;
  imageUrl: string;
  price: {
    amount: number;
    currency: string;
    originalAmount?: number;
  };
  category: GarmentType | 'suit' | 'outerwear' | 'knitwear';
  gender?: 'men' | 'women' | 'unisex';
  description: string;
  availableSizes: string[];
  colors?: string[];
  rating?: number;
  reviewsCount?: number;
  inStock?: boolean;
  measurements?: Record<string, { chest?: number; waist?: number; hip?: number; shoulder?: number; sleeve?: number; inseam?: number; length?: number }>;
  isLiveScraped?: boolean;
}

export interface OutfitSearchResponse {
  success: boolean;
  query: string;
  totalResults: number;
  sourcesQueried: string[];
  results: AggregatedOutfitProduct[];
  categories: string[];
  isLiveScraped?: boolean;
  pagesScraped?: number;
  error?: string;
}
