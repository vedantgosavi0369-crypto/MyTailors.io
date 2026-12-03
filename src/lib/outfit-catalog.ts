import { AggregatedOutfitProduct, GarmentProduct, GarmentSize, GarmentType } from '@/types';

export const OUTFIT_SOURCES = [
  { id: 'all', name: 'All Retailers', domain: 'global' },
  { id: 'farfetch', name: 'Farfetch', domain: 'farfetch.com' },
  { id: 'zara', name: 'Zara', domain: 'zara.com' },
  { id: 'nordstrom', name: 'Nordstrom', domain: 'nordstrom.com' },
  { id: 'asos', name: 'ASOS', domain: 'asos.com' },
  { id: 'ssense', name: 'SSENSE', domain: 'ssense.com' },
  { id: 'mango', name: 'Mango', domain: 'mango.com' },
  { id: 'uniqlo', name: 'Uniqlo', domain: 'uniqlo.com' },
  { id: 'reiss', name: 'Reiss', domain: 'reiss.com' },
  { id: 'cos', name: 'COS', domain: 'cos.com' },
] as const;

export const OUTFIT_CATEGORIES = [
  { id: 'all', label: 'All Silhouettes' },
  { id: 'shirt', label: 'Shirts & Tops' },
  { id: 'jacket', label: 'Blazers & Jackets' },
  { id: 'trouser', label: 'Trousers & Chinos' },
  { id: 'jeans', label: 'Denim & Jeans' },
  { id: 'dress', label: 'Dresses & Gowns' },
  { id: 'outerwear', label: 'Coats & Outerwear' },
  { id: 'hoodie', label: 'Knitwear & Hoodies' },
] as const;

export const AGGREGATED_OUTFIT_DATABASE: AggregatedOutfitProduct[] = [
  // 1. Farfetch - Luxury Italian Tailored Blazer
  {
    id: 'outfit-farfetch-ami-blazer',
    title: 'Double-Breasted Virgin Wool Tailored Blazer',
    brand: 'Ami Paris',
    sourceSite: 'Farfetch',
    sourceSiteUrl: 'https://www.farfetch.com',
    productUrl: 'https://www.farfetch.com/shopping/men/ami-paris-double-breasted-blazer-item-19342011.aspx',
    imageUrl: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80',
    price: { amount: 645, currency: 'USD', originalAmount: 820 },
    category: 'jacket',
    gender: 'men',
    description: 'Precision Italian virgin wool tailoring with structured padded shoulders, peak lapels, and horn buttons. Signature refined drape for formal and evening events.',
    availableSizes: ['46 (S)', '48 (M)', '50 (L)', '52 (XL)'],
    colors: ['Midnight Black', 'Navy Blue'],
    rating: 4.9,
    reviewsCount: 38,
    inStock: true,
    measurements: {
      '46 (S)': { chest: 102, shoulder: 45, sleeve: 64, length: 74 },
      '48 (M)': { chest: 108, shoulder: 47, sleeve: 65, length: 76 },
      '50 (L)': { chest: 114, shoulder: 49, sleeve: 66, length: 78 },
      '52 (XL)': { chest: 120, shoulder: 51, sleeve: 67, length: 80 },
    },
  },

  // 2. Zara - 100% Linen Regular Shirt
  {
    id: 'outfit-zara-linen-shirt',
    title: '100% European Linen Regular Fit Shirt',
    brand: 'Zara',
    sourceSite: 'Zara',
    sourceSiteUrl: 'https://www.zara.com',
    productUrl: 'https://www.zara.com/us/en/100-linen-regular-fit-shirt-p07545401.html',
    imageUrl: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=800&q=80',
    price: { amount: 59.90, currency: 'USD' },
    category: 'shirt',
    gender: 'men',
    description: 'Breathable lightweight garment-washed linen shirt featuring a camp collar, mother-of-pearl buttons, and rounded hem. Ideal for resort wear and summer evenings.',
    availableSizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colors: ['Ecru', 'Sage Green', 'Sky Blue', 'White'],
    rating: 4.6,
    reviewsCount: 142,
    inStock: true,
    measurements: {
      'S': { chest: 100, waist: 96, shoulder: 44, sleeve: 62, length: 73 },
      'M': { chest: 106, waist: 102, shoulder: 46, sleeve: 64, length: 75 },
      'L': { chest: 112, waist: 108, shoulder: 48, sleeve: 65, length: 77 },
      'XL': { chest: 118, waist: 114, shoulder: 50, sleeve: 66, length: 79 },
      'XXL': { chest: 124, waist: 120, shoulder: 52, sleeve: 67, length: 81 },
    },
  },

  // 3. Nordstrom - Vince Cashmere Crewneck
  {
    id: 'outfit-nordstrom-vince-cashmere',
    title: 'Pure Mongolian Cashmere Crewneck Sweater',
    brand: 'Vince',
    sourceSite: 'Nordstrom',
    sourceSiteUrl: 'https://www.nordstrom.com',
    productUrl: 'https://www.nordstrom.com/s/vince-cashmere-crewneck-sweater/5682134',
    imageUrl: 'https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=800&q=80',
    price: { amount: 395, currency: 'USD' },
    category: 'hoodie',
    gender: 'unisex',
    description: 'Sumptuously soft two-ply Mongolian cashmere woven into an essential relaxed crewneck silhouette with ribbed trims and dropped shoulders.',
    availableSizes: ['XS', 'S', 'M', 'L', 'XL'],
    colors: ['Heather Oatmeal', 'Charcoal', 'Caramel'],
    rating: 4.8,
    reviewsCount: 89,
    inStock: true,
    measurements: {
      'XS': { chest: 98, shoulder: 44, sleeve: 63, length: 66 },
      'S': { chest: 104, shoulder: 46, sleeve: 64, length: 68 },
      'M': { chest: 110, shoulder: 48, sleeve: 65, length: 70 },
      'L': { chest: 116, shoulder: 50, sleeve: 66, length: 72 },
      'XL': { chest: 122, shoulder: 52, sleeve: 67, length: 74 },
    },
  },

  // 4. ASOS - Oversized Minimalist Wool Trench Coat
  {
    id: 'outfit-asos-wool-trench',
    title: 'DESIGN Heavyweight Wool-Blend Trench Coat',
    brand: 'ASOS DESIGN',
    sourceSite: 'ASOS',
    sourceSiteUrl: 'https://www.asos.com',
    productUrl: 'https://www.asos.com/asos-design/heavyweight-wool-blend-trench-coat/prd/20489123',
    imageUrl: 'https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=800&q=80',
    price: { amount: 135, currency: 'USD', originalAmount: 180 },
    category: 'outerwear',
    gender: 'unisex',
    description: 'Contemporary double-breasted silhouette with storm flaps, belted waist, deep welt pockets, and a dramatic relaxed calf-length drape.',
    availableSizes: ['XS', 'S', 'M', 'L', 'XL'],
    colors: ['Camel', 'Dark Slate'],
    rating: 4.7,
    reviewsCount: 215,
    inStock: true,
    measurements: {
      'XS': { chest: 106, shoulder: 47, sleeve: 63, length: 112 },
      'S': { chest: 112, shoulder: 49, sleeve: 64, length: 114 },
      'M': { chest: 118, shoulder: 51, sleeve: 65, length: 116 },
      'L': { chest: 124, shoulder: 53, sleeve: 66, length: 118 },
      'XL': { chest: 130, shoulder: 55, sleeve: 67, length: 120 },
    },
  },

  // 5. SSENSE - Lemaire Silk Poplin Boxy Shirt
  {
    id: 'outfit-ssense-lemaire-shirt',
    title: 'Silk & Cotton Poplin Boxy Over-Shirt',
    brand: 'Lemaire',
    sourceSite: 'SSENSE',
    sourceSiteUrl: 'https://www.ssense.com',
    productUrl: 'https://www.ssense.com/en-us/men/product/lemaire/silk-poplin-shirt/11928471',
    imageUrl: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80',
    price: { amount: 510, currency: 'USD' },
    category: 'shirt',
    gender: 'unisex',
    description: 'Parisian minimal tailoring cut with generous volumes, convertible revere collar, fluid silk drape, and tonal Mother-of-Pearl closure.',
    availableSizes: ['46 (S)', '48 (M)', '50 (L)', '52 (XL)'],
    colors: ['Mastic White', 'Espresso'],
    rating: 4.9,
    reviewsCount: 19,
    inStock: true,
    measurements: {
      '46 (S)': { chest: 108, shoulder: 48, sleeve: 63, length: 72 },
      '48 (M)': { chest: 114, shoulder: 50, sleeve: 65, length: 74 },
      '50 (L)': { chest: 120, shoulder: 52, sleeve: 66, length: 76 },
      '52 (XL)': { chest: 126, shoulder: 54, sleeve: 67, length: 78 },
    },
  },

  // 6. COS - Relaxed Tailored Wool Trousers
  {
    id: 'outfit-cos-tailored-trousers',
    title: 'Relaxed Wide-Leg Tailored Wool Trousers',
    brand: 'COS',
    sourceSite: 'COS',
    sourceSiteUrl: 'https://www.cos.com',
    productUrl: 'https://www.cos.com/en_usd/men/menswear/trousers/product.relaxed-tailored-wool-trousers-black.1189201001.html',
    imageUrl: 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=800&q=80',
    price: { amount: 175, currency: 'USD' },
    category: 'trouser',
    gender: 'men',
    description: 'High-waisted silhouette crafted from certified traceable wool with front pleats, subtle taper, and adjustable side cinch tabs.',
    availableSizes: ['EU 46 (30W)', 'EU 48 (32W)', 'EU 50 (34W)', 'EU 52 (36W)'],
    colors: ['Black', 'Dark Navy', 'Taupe'],
    rating: 4.8,
    reviewsCount: 64,
    inStock: true,
    measurements: {
      'EU 46 (30W)': { waist: 80, hip: 104, inseam: 80, length: 106 },
      'EU 48 (32W)': { waist: 84, hip: 108, inseam: 81, length: 107 },
      'EU 50 (34W)': { waist: 88, hip: 112, inseam: 82, length: 108 },
      'EU 52 (36W)': { waist: 92, hip: 116, inseam: 83, length: 109 },
    },
  },

  // 7. Mango - Fluid Satin Evening Slip Dress
  {
    id: 'outfit-mango-satin-dress',
    title: 'Fluid Satin Backless Evening Slip Dress',
    brand: 'Mango',
    sourceSite: 'Mango',
    sourceSiteUrl: 'https://shop.mango.com',
    productUrl: 'https://shop.mango.com/us/women/dresses-and-jumpsuits/fluid-satin-dress_57022891.html',
    imageUrl: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=80',
    price: { amount: 119.99, currency: 'USD', originalAmount: 149.99 },
    category: 'dress',
    gender: 'women',
    description: 'Bias-cut fluid satin maxi dress with delicate crossover strap detail, cowl neckline, and subtle floor grazing flare.',
    availableSizes: ['XS', 'S', 'M', 'L'],
    colors: ['Champagne Gold', 'Emerald Green', 'Onyx Black'],
    rating: 4.7,
    reviewsCount: 76,
    inStock: true,
    measurements: {
      'XS': { chest: 84, waist: 66, hip: 92, length: 138 },
      'S': { chest: 88, waist: 70, hip: 96, length: 140 },
      'M': { chest: 94, waist: 76, hip: 102, length: 142 },
      'L': { chest: 100, waist: 82, hip: 108, length: 144 },
    },
  },

  // 8. Reiss - Slim Fit Velvet Tuxedo Dinner Jacket
  {
    id: 'outfit-reiss-velvet-tuxedo',
    title: 'Peak Lapel Cotton Velvet Tuxedo Jacket',
    brand: 'Reiss',
    sourceSite: 'Reiss',
    sourceSiteUrl: 'https://www.reiss.com',
    productUrl: 'https://www.reiss.com/us/en/style/su334791/c49439',
    imageUrl: 'https://images.unsplash.com/photo-1598808503746-f34c53b9323e?auto=format&fit=crop&w=800&q=80',
    price: { amount: 495, currency: 'USD' },
    category: 'jacket',
    gender: 'men',
    description: 'Impeccable British sartorial eveningwear crafted from plush black cotton velvet with contrast silk satin grosgrain lapels and jetted pockets.',
    availableSizes: ['38R (S)', '40R (M)', '42R (L)', '44R (XL)'],
    colors: ['Black Velvet', 'Burgundy Velvet'],
    rating: 5.0,
    reviewsCount: 27,
    inStock: true,
    measurements: {
      '38R (S)': { chest: 101, shoulder: 45, sleeve: 64, length: 74 },
      '40R (M)': { chest: 106, shoulder: 47, sleeve: 65, length: 75 },
      '42R (L)': { chest: 111, shoulder: 49, sleeve: 66, length: 76 },
      '44R (XL)': { chest: 116, shoulder: 51, sleeve: 67, length: 77 },
    },
  },

  // 9. Uniqlo - AIRism Cotton Oversized T-Shirt
  {
    id: 'outfit-uniqlo-airism-tee',
    title: 'AIRism Cotton Oversized Crew Neck T-Shirt',
    brand: 'Uniqlo',
    sourceSite: 'Uniqlo',
    sourceSiteUrl: 'https://www.uniqlo.com',
    productUrl: 'https://www.uniqlo.com/us/en/products/E425974-000/00',
    imageUrl: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80',
    price: { amount: 24.90, currency: 'USD' },
    category: 'shirt',
    gender: 'unisex',
    description: 'Dual-surface hybrid fabric combining sleek cotton on the outside with high-performance moisture-wicking AIRism on the skin. Boxy silhouette designed by Christophe Lemaire.',
    availableSizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    colors: ['Off White', 'Black', 'Dark Brown', 'Olive'],
    rating: 4.9,
    reviewsCount: 1420,
    inStock: true,
    measurements: {
      'XS': { chest: 102, shoulder: 51, sleeve: 24, length: 68 },
      'S': { chest: 108, shoulder: 53, sleeve: 25, length: 70 },
      'M': { chest: 114, shoulder: 55, sleeve: 26, length: 72 },
      'L': { chest: 120, shoulder: 57, sleeve: 27, length: 74 },
      'XL': { chest: 128, shoulder: 59, sleeve: 28, length: 76 },
    },
  },

  // 10. SSENSE - Acne Studios 1981M Selvedge Denim Jeans
  {
    id: 'outfit-ssense-acne-denim',
    title: '1981M Loose Fit Selvedge Denim Jeans',
    brand: 'Acne Studios',
    sourceSite: 'SSENSE',
    sourceSiteUrl: 'https://www.ssense.com',
    productUrl: 'https://www.ssense.com/en-us/men/product/acne-studios/blue-1981m-jeans/11293841',
    imageUrl: 'https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=800&q=80',
    price: { amount: 440, currency: 'USD' },
    category: 'jeans',
    gender: 'unisex',
    description: 'Iconic mid-rise loose straight denim in vintage stone-washed Japanese selvedge. Detailed with five-pocket styling, contrast tobacco stitching, and leather patch.',
    availableSizes: ['29W', '30W', '31W', '32W', '33W', '34W'],
    colors: ['Vintage Blue', 'Washed Black'],
    rating: 4.9,
    reviewsCount: 43,
    inStock: true,
    measurements: {
      '29W': { waist: 78, hip: 98, inseam: 82, length: 107 },
      '30W': { waist: 81, hip: 101, inseam: 82, length: 107.5 },
      '31W': { waist: 83.5, hip: 103.5, inseam: 82, length: 108 },
      '32W': { waist: 86, hip: 106, inseam: 82, length: 108.5 },
      '33W': { waist: 88.5, hip: 108.5, inseam: 82, length: 109 },
      '34W': { waist: 91, hip: 111, inseam: 82, length: 109.5 },
    },
  },

  // 11. Farfetch - Jacquemus Le Bambino Silk Shirt
  {
    id: 'outfit-farfetch-jacquemus-shirt',
    title: 'Printed Bowling Silk Crepe Shirt',
    brand: 'Jacquemus',
    sourceSite: 'Farfetch',
    sourceSiteUrl: 'https://www.farfetch.com',
    productUrl: 'https://www.farfetch.com/shopping/men/jacquemus-bowling-shirt-item-18821944.aspx',
    imageUrl: 'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=800&q=80',
    price: { amount: 480, currency: 'USD' },
    category: 'shirt',
    gender: 'unisex',
    description: 'Provençal breezy summer styling in 100% fluid silk crepe de Chine. Open camp collar, square front pocket, and boxy oversized cut.',
    availableSizes: ['46 (S)', '48 (M)', '50 (L)', '52 (XL)'],
    colors: ['Artichoke Print', 'Ecru Floral'],
    rating: 4.8,
    reviewsCount: 15,
    inStock: true,
    measurements: {
      '46 (S)': { chest: 106, shoulder: 49, sleeve: 27, length: 73 },
      '48 (M)': { chest: 112, shoulder: 51, sleeve: 28, length: 75 },
      '50 (L)': { chest: 118, shoulder: 53, sleeve: 29, length: 77 },
      '52 (XL)': { chest: 124, shoulder: 55, sleeve: 30, length: 79 },
    },
  },

  // 12. Nordstrom - Theory Precision Double-Faced Wool Coat
  {
    id: 'outfit-nordstrom-theory-coat',
    title: 'Double-Faced Wool & Cashmere Overcoat',
    brand: 'Theory',
    sourceSite: 'Nordstrom',
    sourceSiteUrl: 'https://www.nordstrom.com',
    productUrl: 'https://www.nordstrom.com/s/theory-double-faced-overcoat/5992014',
    imageUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=800&q=80',
    price: { amount: 695, currency: 'USD', originalAmount: 895 },
    category: 'outerwear',
    gender: 'men',
    description: 'Hand-finished unlined double-faced virgin wool blended with cashmere for lightweight supreme warmth. Minimal clean notch lapel and hidden button placket.',
    availableSizes: ['38R (S)', '40R (M)', '42R (L)', '44R (XL)'],
    colors: ['Melange Charcoal', 'Oatmeal Taupe'],
    rating: 4.9,
    reviewsCount: 52,
    inStock: true,
    measurements: {
      '38R (S)': { chest: 108, shoulder: 46, sleeve: 65, length: 102 },
      '40R (M)': { chest: 114, shoulder: 48, sleeve: 66, length: 104 },
      '42R (L)': { chest: 120, shoulder: 50, sleeve: 67, length: 106 },
      '44R (XL)': { chest: 126, shoulder: 52, sleeve: 68, length: 108 },
    },
  },

  // 13. Zara - Structured Textured Linen-Blend Suit Blazer
  {
    id: 'outfit-zara-structured-blazer',
    title: 'Textured Linen-Blend Peak Lapel Blazer',
    brand: 'Zara',
    sourceSite: 'Zara',
    sourceSiteUrl: 'https://www.zara.com',
    productUrl: 'https://www.zara.com/us/en/textured-linen-blend-blazer-p02014502.html',
    imageUrl: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=80',
    price: { amount: 139, currency: 'USD' },
    category: 'jacket',
    gender: 'men',
    description: 'Summer evening elegance in woven linen-cotton blend. Peak lapels, welt breast pocket, double back vent, and light half-canvas construction.',
    availableSizes: ['EU 48 (S/M)', 'EU 50 (M/L)', 'EU 52 (L/XL)'],
    colors: ['Sand Ecru', 'Light Navy'],
    rating: 4.5,
    reviewsCount: 93,
    inStock: true,
    measurements: {
      'EU 48 (S/M)': { chest: 104, shoulder: 45.5, sleeve: 64, length: 73 },
      'EU 50 (M/L)': { chest: 110, shoulder: 47.5, sleeve: 65, length: 75 },
      'EU 52 (L/XL)': { chest: 116, shoulder: 49.5, sleeve: 66, length: 77 },
    },
  },

  // 14. ASOS - ASOS Edition Embroidered Organza Gown
  {
    id: 'outfit-asos-organza-gown',
    title: 'Tiered Embroidered Floral Organza Maxi Gown',
    brand: 'ASOS EDITION',
    sourceSite: 'ASOS',
    sourceSiteUrl: 'https://www.asos.com',
    productUrl: 'https://www.asos.com/asos-edition/embroidered-organza-maxi-gown/prd/20391204',
    imageUrl: 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=800&q=80',
    price: { amount: 210, currency: 'USD' },
    category: 'dress',
    gender: 'women',
    description: 'Show-stopping formal occasion gown made with sheer organza overlays, intricate botanical gold embroidery, ruffled tiers, and deep V-back.',
    availableSizes: ['US 2 (XS)', 'US 4 (S)', 'US 6 (M)', 'US 8 (L)'],
    colors: ['Champagne Ivory', 'Dusty Rose'],
    rating: 4.8,
    reviewsCount: 81,
    inStock: true,
    measurements: {
      'US 2 (XS)': { chest: 82, waist: 64, hip: 90, length: 145 },
      'US 4 (S)': { chest: 86, waist: 68, hip: 94, length: 147 },
      'US 6 (M)': { chest: 92, waist: 74, hip: 100, length: 149 },
      'US 8 (L)': { chest: 98, waist: 80, hip: 106, length: 151 },
    },
  },

  // 15. Farfetch - Thom Browne 4-Bar Wool Trousers
  {
    id: 'outfit-farfetch-thom-browne-trousers',
    title: '4-Bar Mid-Rise Classic Wool Flannel Trousers',
    brand: 'Thom Browne',
    sourceSite: 'Farfetch',
    sourceSiteUrl: 'https://www.farfetch.com',
    productUrl: 'https://www.farfetch.com/shopping/men/thom-browne-4-bar-wool-trousers-item-14819201.aspx',
    imageUrl: 'https://images.unsplash.com/photo-1473966968600-fa801b869a1a?auto=format&fit=crop&w=800&q=80',
    price: { amount: 890, currency: 'USD' },
    category: 'trouser',
    gender: 'men',
    description: 'Iconic Thom Browne New York cropped silhouette in medium grey super 120s wool flannel. Features engineered white 4-bar intarsia, back tricolor grosgrain loop tab, and turned-up cuffs.',
    availableSizes: ['Size 1 (30W)', 'Size 2 (32W)', 'Size 3 (34W)', 'Size 4 (36W)'],
    colors: ['Medium Grey', 'Charcoal'],
    rating: 4.9,
    reviewsCount: 22,
    inStock: true,
    measurements: {
      'Size 1 (30W)': { waist: 80, hip: 99, inseam: 72, length: 96 },
      'Size 2 (32W)': { waist: 84, hip: 103, inseam: 73, length: 97.5 },
      'Size 3 (34W)': { waist: 88, hip: 107, inseam: 74, length: 99 },
      'Size 4 (36W)': { waist: 92, hip: 111, inseam: 75, length: 100.5 },
    },
  },

  // 16. SSENSE - Fear of God Essentials Relaxed Fleece Hoodie
  {
    id: 'outfit-ssense-fog-hoodie',
    title: 'Heavyweight Cotton-Blend Fleece Relaxed Hoodie',
    brand: 'Fear of God ESSENTIALS',
    sourceSite: 'SSENSE',
    sourceSiteUrl: 'https://www.ssense.com',
    productUrl: 'https://www.ssense.com/en-us/men/product/essentials/cotton-fleece-hoodie/11492014',
    imageUrl: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=800&q=80',
    price: { amount: 100, currency: 'USD' },
    category: 'hoodie',
    gender: 'unisex',
    description: 'Jerry Lorenzo\'s signature slouchy proportion with voluminous dropped shoulders, rubberized logo label on hood, rib-knit cuffs and waist hem.',
    availableSizes: ['S', 'M', 'L', 'XL'],
    colors: ['Oatmeal', 'Iron Grey', 'Desert Taupe'],
    rating: 4.8,
    reviewsCount: 310,
    inStock: true,
    measurements: {
      'S': { chest: 116, shoulder: 58, sleeve: 62, length: 68 },
      'M': { chest: 122, shoulder: 60, sleeve: 63, length: 70 },
      'L': { chest: 128, shoulder: 62, sleeve: 64, length: 72 },
      'XL': { chest: 134, shoulder: 64, sleeve: 65, length: 74 },
    },
  },

  // 17. Mango - Wide-Leg Pleated Suit Trousers
  {
    id: 'outfit-mango-pleated-trousers',
    title: 'Wide-Leg Pleated Tailored Trousers',
    brand: 'Mango',
    sourceSite: 'Mango',
    sourceSiteUrl: 'https://shop.mango.com',
    productUrl: 'https://shop.mango.com/us/men/trousers/wide-leg-pleated-trousers_57018210.html',
    imageUrl: 'https://images.unsplash.com/photo-1517445312882-bc9910d016b7?auto=format&fit=crop&w=800&q=80',
    price: { amount: 89.99, currency: 'USD' },
    category: 'trouser',
    gender: 'men',
    description: 'Modern relaxed silhouette with double front pleats, high-rise waistband, welt coin pocket, and flowing drape.',
    availableSizes: ['30W', '32W', '34W', '36W'],
    colors: ['Camel Beige', 'Black', 'Olive'],
    rating: 4.6,
    reviewsCount: 88,
    inStock: true,
    measurements: {
      '30W': { waist: 80, hip: 102, inseam: 81, length: 106 },
      '32W': { waist: 84, hip: 106, inseam: 81, length: 107 },
      '34W': { waist: 88, hip: 110, inseam: 82, length: 108 },
      '36W': { waist: 92, hip: 114, inseam: 82, length: 109 },
    },
  },

  // 18. Zara - 100% Cashmere Knit Turtleneck Sweater
  {
    id: 'outfit-zara-cashmere-knit',
    title: '100% Cashmere High Neck Roll-Neck Sweater',
    brand: 'Zara',
    sourceSite: 'Zara',
    sourceSiteUrl: 'https://www.zara.com',
    productUrl: 'https://www.zara.com/us/en/100-cashmere-high-neck-sweater-p00693401.html',
    imageUrl: 'https://images.unsplash.com/photo-1576871337632-b9aef4c17ab9?auto=format&fit=crop&w=800&q=80',
    price: { amount: 169, currency: 'USD' },
    category: 'hoodie',
    gender: 'unisex',
    description: 'Fine-gauge featherweight 100% cashmere knit with seamless raglan sleeves, ribbed roll neck, and regular comfort drape.',
    availableSizes: ['S', 'M', 'L', 'XL'],
    colors: ['Charcoal Grey', 'Soft Sand', 'Burgundy'],
    rating: 4.7,
    reviewsCount: 112,
    inStock: true,
    measurements: {
      'S': { chest: 102, shoulder: 44, sleeve: 64, length: 68 },
      'M': { chest: 108, shoulder: 46, sleeve: 65, length: 70 },
      'L': { chest: 114, shoulder: 48, sleeve: 66, length: 72 },
      'XL': { chest: 120, shoulder: 50, sleeve: 67, length: 74 },
    },
  },
];

export interface SearchFilterOptions {
  sourceSite?: string;
  category?: string;
  sortBy?: 'relevance' | 'price_asc' | 'price_desc' | 'rating';
  minPrice?: number;
  maxPrice?: number;
}

/**
 * Searches and aggregates outfit options across multi-site online sources.
 */
export function searchOutfitCatalog(
  rawQuery: string,
  options: SearchFilterOptions = {}
): {
  results: AggregatedOutfitProduct[];
  totalResults: number;
  sourcesQueried: string[];
  categories: string[];
} {
  // Normalize string by trimming, lowering case, and stripping diacritics
  const normStr = (s: unknown) =>
    String(s ?? '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  const normalizedQuery = normStr(rawQuery);
  // Strip surrounding punctuation from tokens to handle e.g. "blazer,", "linen!", "dress."
  const queryTokens = normalizedQuery
    .split(/\s+/)
    .map((t) => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter((t) => t.length > 0);

  // All distinct sources available
  const allSources = Array.from(
    new Set(AGGREGATED_OUTFIT_DATABASE.map((item) => item.sourceSite))
  );

  // Distinct categories available
  const allCategories = Array.from(
    new Set(AGGREGATED_OUTFIT_DATABASE.map((item) => item.category))
  );

  const minPrice =
    options.minPrice !== undefined && !isNaN(options.minPrice)
      ? Math.max(0, options.minPrice)
      : undefined;
  const maxPrice =
    options.maxPrice !== undefined && !isNaN(options.maxPrice)
      ? Math.max(0, options.maxPrice)
      : undefined;

  let filtered = AGGREGATED_OUTFIT_DATABASE.filter((item) => {
    // 1. Site Filter
    const sourceSiteFilter = normStr(options.sourceSite);
    if (sourceSiteFilter && sourceSiteFilter !== 'all') {
      const matchSite = normStr(item.sourceSite) === sourceSiteFilter;
      if (!matchSite) return false;
    }

    // 2. Category Filter
    const categoryFilter = normStr(options.category);
    if (categoryFilter && categoryFilter !== 'all') {
      const targetCat = categoryFilter;
      const itemCat = normStr(item.category);
      const matchCat =
        itemCat === targetCat ||
        (targetCat === 'outerwear' && (itemCat === 'outerwear' || itemCat === 'jacket')) ||
        (targetCat === 'shirt' && (itemCat === 'shirt' || itemCat === 't-shirt' || itemCat === 'top'));
      if (!matchCat) return false;
    }

    // 3. Price Filter
    if (minPrice !== undefined && item.price.amount < minPrice) return false;
    if (maxPrice !== undefined && item.price.amount > maxPrice) return false;

    // 4. Query matching
    if (normalizedQuery.length === 0) return true; // Truly empty query returns all filtered
    if (queryTokens.length === 0) return false; // Non-empty query with only non-alphanumeric punctuation returns no match

    const searchableText = normStr([
      item.title,
      item.brand,
      item.sourceSite,
      item.category,
      item.description,
      ...(item.colors || []),
      ...(item.availableSizes || []),
    ].join(' '));

    // Check if any query token matches
    const matchesAny = queryTokens.some((token) => searchableText.includes(token));
    return matchesAny;
  });

  // Calculate Relevance Score
  if (queryTokens.length > 0) {
    filtered = filtered
      .map((item) => {
        let score = 0;
        const lowerTitle = normStr(item.title);
        const lowerBrand = normStr(item.brand);
        const lowerSite = normStr(item.sourceSite);
        const lowerDesc = normStr(item.description);

        for (const token of queryTokens) {
          if (lowerTitle.includes(token)) score += 10;
          if (lowerBrand.includes(token)) score += 8;
          if (lowerSite.includes(token)) score += 6;
          if (lowerDesc.includes(token)) score += 3;
        }
        return { item, score };
      })
      .sort((a, b) => b.score - a.score)
      .map((wrapper) => wrapper.item);
  }

  // Sorting
  const sortBy = options.sortBy || 'relevance';
  if (sortBy === 'price_asc') {
    filtered.sort((a, b) => a.price.amount - b.price.amount);
  } else if (sortBy === 'price_desc') {
    filtered.sort((a, b) => b.price.amount - a.price.amount);
  } else if (sortBy === 'rating') {
    filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  }

  const sourcesQueried =
    options.sourceSite && normStr(options.sourceSite) !== 'all'
      ? [typeof options.sourceSite === 'string' ? options.sourceSite.trim() : String(options.sourceSite)]
      : allSources;

  return {
    results: filtered,
    totalResults: filtered.length,
    sourcesQueried,
    categories: allCategories,
  };
}

/**
 * Converts an aggregated outfit item into a GarmentProduct suitable for the sizing engine.
 */
export function convertOutfitToGarmentProduct(outfit: AggregatedOutfitProduct): GarmentProduct {
  const safeOutfit = outfit || ({} as Partial<AggregatedOutfitProduct>);
  const normalizedCategory = typeof safeOutfit.category === 'string' ? safeOutfit.category.toLowerCase().trim() : '';
  const garmentType: GarmentType = (['shirt', 't-shirt', 'trouser', 'jeans', 'jacket', 'hoodie', 'dress', 'shorts'].includes(normalizedCategory)
    ? normalizedCategory
    : normalizedCategory === 'knitwear'
    ? 'hoodie'
    : 'jacket') as GarmentType;

  const measurementsObj =
    safeOutfit.measurements && typeof safeOutfit.measurements === 'object' && !Array.isArray(safeOutfit.measurements)
      ? (safeOutfit.measurements as Record<string, unknown>)
      : undefined;

  const candidateSizes =
    Array.isArray(safeOutfit.availableSizes) && safeOutfit.availableSizes.length > 0
      ? safeOutfit.availableSizes
      : measurementsObj && Object.keys(measurementsObj).length > 0
      ? Object.keys(measurementsObj)
      : ['Standard'];

  const filteredSizes = candidateSizes.filter(
    (s) => s !== null && s !== undefined && String(s).trim() !== ''
  );
  const rawSizes = filteredSizes.length > 0 ? filteredSizes : ['Standard'];

  const sizes: GarmentSize[] = rawSizes.map((label) => {
    let rawSpecs = measurementsObj ? measurementsObj[String(label)] : undefined;
    if (!rawSpecs && measurementsObj) {
      const labelStr = String(label).trim().toLowerCase();
      const matchedKey = Object.keys(measurementsObj).find(
        (k) => k.trim().toLowerCase() === labelStr
      );
      if (matchedKey) {
        rawSpecs = measurementsObj[matchedKey];
      }
    }

    const specs = rawSpecs && typeof rawSpecs === 'object' && !Array.isArray(rawSpecs)
      ? (rawSpecs as GarmentSize['measurements'])
      : {};
    return {
      sizeLabel: String(label),
      measurements: specs,
    };
  });

  const priceAmount =
    typeof safeOutfit.price === 'number'
      ? safeOutfit.price
      : safeOutfit.price && !isNaN(Number(safeOutfit.price.amount))
      ? Number(safeOutfit.price.amount)
      : 0;

  const hasMeasurements = Boolean(
    measurementsObj &&
      sizes.some(
        (size) => size.measurements && Object.keys(size.measurements).length > 0
      )
  );

  return {
    id: safeOutfit.id || `outfit-${Date.now()}`,
    url: safeOutfit.productUrl || '#',
    title: safeOutfit.title || 'Curated Garment',
    brand: safeOutfit.brand || 'Atelier',
    imageUrl: safeOutfit.imageUrl || 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80',
    garmentType,
    hasPublishedMeasurements: hasMeasurements,
    dataSource: 'scraped',
    availableSizes: sizes,
    notes: `Aggregated from ${safeOutfit.sourceSite || 'Online Atelier'} (${safeOutfit.sourceSiteUrl || '#' }). Price: $${priceAmount}. ${safeOutfit.description || ''}`,
  };
}
