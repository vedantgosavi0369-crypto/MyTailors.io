import { GarmentProduct, UserProfile } from '../types';

export const REALISTIC_RANGES = {
  height: { min: 100, max: 230, label: 'Height (cm)' },
  weight: { min: 30, max: 220, label: 'Weight (kg)' },
  chest: { min: 60, max: 160, label: 'Chest Circumference (cm)' },
  waist: { min: 50, max: 150, label: 'Waist Circumference (cm)' },
  hip: { min: 60, max: 160, label: 'Hip Circumference (cm)' },
  shoulder: { min: 32, max: 65, label: 'Shoulder Width (cm)' },
  sleeve: { min: 45, max: 90, label: 'Sleeve Length (cm)' },
  inseam: { min: 55, max: 105, label: 'Inseam Length (cm)' },
  neck: { min: 28, max: 55, label: 'Neck Circumference (cm)' },
};

export const MEASUREMENT_GUIDES = [
  {
    key: 'chest',
    title: 'Chest / Bust',
    instruction: 'Wrap the measuring tape horizontally around the fullest part of your chest, keeping the tape level under your armpits and across your shoulder blades. Relax your arms and breathe normally.',
    tip: 'Ensure the tape is flat and snug against your body, but not compressing your chest.',
  },
  {
    key: 'waist',
    title: 'Waist',
    instruction: 'Measure around your natural waistline, which is usually the narrowest point of your torso, located just above your belly button. Do not suck in your stomach.',
    tip: 'For mid-rise or low-rise trousers, you can also measure 2-3 cm below your natural waist where your pants sit.',
  },
  {
    key: 'hip',
    title: 'Hips / Seat',
    instruction: 'Stand with your feet together and measure horizontally around the fullest part of your hips and buttocks.',
    tip: 'Keep the tape parallel to the floor for an accurate reading.',
  },
  {
    key: 'shoulder',
    title: 'Shoulder Width',
    instruction: 'Measure straight across the back from the tip of one shoulder bone to the tip of the other shoulder bone.',
    tip: 'Wear a well-fitting t-shirt or dress shirt and measure from shoulder seam to shoulder seam.',
  },
  {
    key: 'sleeve',
    title: 'Sleeve Length',
    instruction: 'With your arm slightly bent at a 90-degree angle, measure from the center back of your neck (or shoulder point) down to your wrist bone.',
    tip: 'For shirt sleeves, measuring from the outer shoulder point straight down to the wrist is standard.',
  },
  {
    key: 'inseam',
    title: 'Inseam',
    instruction: 'Stand tall with feet slightly apart. Measure from the highest point inside your crotch down to the ankle bone or desired pant cuff length.',
    tip: 'You can also lay a pair of your best-fitting pants flat and measure the inner seam from crotch to hem.',
  },
  {
    key: 'height',
    title: 'Height',
    instruction: 'Stand flat against a wall without shoes. Measure from the top of your head to the floor.',
    tip: 'Helps determine overall garment proportions and length drop.',
  },
];

export const DEFAULT_PROFILES: UserProfile[] = [
  {
    id: 'profile-me',
    name: 'Alex (Myself)',
    gender: 'men',
    avatarColor: 'from-blue-600 to-indigo-600',
    defaultFitPreference: 'regular',
    createdAt: new Date().toISOString(),
    measurements: {
      height: 178,
      weight: 74,
      chest: 98,
      waist: 82,
      hip: 98,
      shoulder: 45,
      sleeve: 63,
      inseam: 80,
      neck: 39,
      unit: 'cm',
    },
  },
  {
    id: 'profile-partner',
    name: 'Taylor (Partner)',
    gender: 'women',
    avatarColor: 'from-pink-500 to-rose-600',
    defaultFitPreference: 'slim',
    createdAt: new Date().toISOString(),
    measurements: {
      height: 165,
      weight: 58,
      chest: 88,
      waist: 68,
      hip: 94,
      shoulder: 39,
      sleeve: 58,
      inseam: 74,
      neck: 34,
      unit: 'cm',
    },
  },
  {
    id: 'profile-dad',
    name: 'Dad',
    gender: 'men',
    avatarColor: 'from-emerald-600 to-teal-700',
    defaultFitPreference: 'loose',
    createdAt: new Date().toISOString(),
    measurements: {
      height: 174,
      weight: 84,
      chest: 106,
      waist: 96,
      hip: 104,
      shoulder: 47,
      sleeve: 62,
      inseam: 77,
      neck: 42,
      unit: 'cm',
    },
  },
];

export const DEMO_GARMENT_PRODUCTS: GarmentProduct[] = [
  {
    id: 'demo-zara-oxford',
    title: '100% Linen Regular Fit Shirt',
    brand: 'Zara',
    url: 'https://www.zara.com/sample/linen-regular-shirt',
    imageUrl: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=600&q=80',
    garmentType: 'shirt',
    hasPublishedMeasurements: true,
    dataSource: 'cached',
    notes: 'Published flat garment measurements directly from brand size chart.',
    availableSizes: [
      {
        sizeLabel: 'S',
        measurements: { chest: 100, waist: 96, shoulder: 44, sleeve: 62, length: 73, neck: 38 },
      },
      {
        sizeLabel: 'M',
        measurements: { chest: 106, waist: 102, shoulder: 46, sleeve: 64, length: 75, neck: 40 },
      },
      {
        sizeLabel: 'L',
        measurements: { chest: 112, waist: 108, shoulder: 48, sleeve: 65, length: 77, neck: 42 },
      },
      {
        sizeLabel: 'XL',
        measurements: { chest: 118, waist: 114, shoulder: 50, sleeve: 66, length: 79, neck: 44 },
      },
      {
        sizeLabel: 'XXL',
        measurements: { chest: 124, waist: 120, shoulder: 52, sleeve: 67, length: 81, neck: 46 },
      },
    ],
  },
  {
    id: 'demo-levis-511',
    title: "511™ Slim Fit Denim Jeans",
    brand: "Levi's",
    url: 'https://www.levi.com/sample/511-slim-fit-jeans',
    imageUrl: 'https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=600&q=80',
    garmentType: 'jeans',
    hasPublishedMeasurements: true,
    dataSource: 'cached',
    notes: 'Garment specs: mid-rise, fitted seat & thigh with slim leg opening.',
    availableSizes: [
      {
        sizeLabel: '30W x 32L',
        measurements: { waist: 80, hip: 96, thigh: 56, inseam: 81, length: 105 },
      },
      {
        sizeLabel: '31W x 32L',
        measurements: { waist: 82.5, hip: 98.5, thigh: 57.5, inseam: 81, length: 105.5 },
      },
      {
        sizeLabel: '32W x 32L',
        measurements: { waist: 85, hip: 101, thigh: 59, inseam: 81, length: 106 },
      },
      {
        sizeLabel: '33W x 32L',
        measurements: { waist: 87.5, hip: 103.5, thigh: 60.5, inseam: 81, length: 106.5 },
      },
      {
        sizeLabel: '34W x 32L',
        measurements: { waist: 90, hip: 106, thigh: 62, inseam: 81, length: 107 },
      },
      {
        sizeLabel: '36W x 32L',
        measurements: { waist: 95, hip: 111, thigh: 65, inseam: 81, length: 108 },
      },
    ],
  },
  {
    id: 'demo-uniqlo-tee',
    title: 'AIRism Cotton Oversized Crew Neck T-Shirt',
    brand: 'Uniqlo',
    url: 'https://www.uniqlo.com/sample/airism-cotton-oversized-t-shirt',
    imageUrl: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=600&q=80',
    garmentType: 't-shirt',
    hasPublishedMeasurements: true,
    dataSource: 'cached',
    notes: 'Drop shoulder boxy silhouette. Relaxed chest ease intentional.',
    availableSizes: [
      {
        sizeLabel: 'XS',
        measurements: { chest: 102, shoulder: 51, sleeve: 24, length: 68 },
      },
      {
        sizeLabel: 'S',
        measurements: { chest: 108, shoulder: 53, sleeve: 25, length: 70 },
      },
      {
        sizeLabel: 'M',
        measurements: { chest: 114, shoulder: 55, sleeve: 26, length: 72 },
      },
      {
        sizeLabel: 'L',
        measurements: { chest: 120, shoulder: 57, sleeve: 27, length: 74 },
      },
      {
        sizeLabel: 'XL',
        measurements: { chest: 128, shoulder: 59, sleeve: 28, length: 76 },
      },
    ],
  },
  {
    id: 'demo-nike-hoodie',
    title: 'Club Fleece Pullover Hoodie',
    brand: 'Nike',
    url: 'https://www.nike.com/sample/club-fleece-hoodie',
    imageUrl: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=600&q=80',
    garmentType: 'hoodie',
    hasPublishedMeasurements: true,
    dataSource: 'cached',
    notes: 'Standard fit for a relaxed, easy feel with ribbed hem and cuffs.',
    availableSizes: [
      {
        sizeLabel: 'S',
        measurements: { chest: 104, shoulder: 45, sleeve: 64, length: 68 },
      },
      {
        sizeLabel: 'M',
        measurements: { chest: 110, shoulder: 47, sleeve: 65, length: 70 },
      },
      {
        sizeLabel: 'L',
        measurements: { chest: 118, shoulder: 49, sleeve: 66, length: 72 },
      },
      {
        sizeLabel: 'XL',
        measurements: { chest: 126, shoulder: 52, sleeve: 67, length: 74 },
      },
    ],
  },
  {
    id: 'demo-cos-trousers',
    title: 'Relaxed Tailored Wool Trousers',
    brand: 'COS',
    url: 'https://www.cos.com/sample/relaxed-tailored-trousers',
    imageUrl: 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=600&q=80',
    garmentType: 'trouser',
    hasPublishedMeasurements: true,
    dataSource: 'cached',
    notes: 'High-waisted trousers with front pleats and wide straight leg.',
    availableSizes: [
      {
        sizeLabel: 'EU 46 (US 30)',
        measurements: { waist: 80, hip: 104, inseam: 80, thigh: 64 },
      },
      {
        sizeLabel: 'EU 48 (US 32)',
        measurements: { waist: 84, hip: 108, inseam: 81, thigh: 66 },
      },
      {
        sizeLabel: 'EU 50 (US 34)',
        measurements: { waist: 88, hip: 112, inseam: 82, thigh: 68 },
      },
      {
        sizeLabel: 'EU 52 (US 36)',
        measurements: { waist: 92, hip: 116, inseam: 83, thigh: 70 },
      },
    ],
  },
];
