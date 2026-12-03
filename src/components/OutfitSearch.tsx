'use client';

import React, { useState, useCallback, useRef } from 'react';
import {
  Search,
  ExternalLink,
  Sparkles,
  Filter,
  ArrowUpDown,
  RefreshCw,
  ShoppingBag,
  Globe,
  Star,
  X,
  Tag,
  Radio,
} from 'lucide-react';
import { AggregatedOutfitProduct, GarmentProduct, UserProfile } from '@/types';
import {
  OUTFIT_SOURCES,
  OUTFIT_CATEGORIES,
  searchOutfitCatalog,
  convertOutfitToGarmentProduct,
} from '@/lib/outfit-catalog';

interface OutfitSearchProps {
  activeProfile: UserProfile;
  onSelectGarmentForFitting: (garment: GarmentProduct) => void;
}

const QUICK_SEARCH_CHIPS = [
  'Linen Shirt',
  'Wool Blazer',
  'Trench Coat',
  'Cashmere Knit',
  'Pleated Trousers',
  'Satin Evening Dress',
  'Selvedge Denim',
  'Oversized Hoodie',
];

export const OutfitSearch: React.FC<OutfitSearchProps> = ({
  activeProfile,
  onSelectGarmentForFitting,
}) => {
  // Pre-seed initial results synchronously from the multi-site catalog to avoid loading flicker
  const initialData = searchOutfitCatalog('', { sourceSite: 'all', category: 'all', sortBy: 'relevance' });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSource, setSelectedSource] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState<'relevance' | 'price_asc' | 'price_desc' | 'rating'>('relevance');
  const [isLiveMode, setIsLiveMode] = useState(true);
  const [livePagesScraped, setLivePagesScraped] = useState<number>(0);
  const [results, setResults] = useState<AggregatedOutfitProduct[]>(() => initialData.results);
  const [sourcesQueried, setSourcesQueried] = useState<string[]>(() => initialData.sourcesQueried);
  const [totalResults, setTotalResults] = useState<number>(() => initialData.totalResults);
  const [isLoading, setIsLoading] = useState(false);
  const latestRequestId = useRef(0);

  // Perform search
  const executeSearch = useCallback(
    async (
      query: string,
      source: string,
      category: string,
      sort: 'relevance' | 'price_asc' | 'price_desc' | 'rating',
      live: boolean = isLiveMode
    ) => {
      const currentReqId = ++latestRequestId.current;
      setIsLoading(true);

      try {
        // Query API route with live multi-page scraping option
        const res = await fetch('/api/outfit-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query,
            sourceSite: source,
            category,
            sortBy: sort,
            live,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          // Discard stale in-flight responses if a newer request has started
          if (currentReqId !== latestRequestId.current) return;

          if (data.success && Array.isArray(data.results)) {
            setResults(data.results);
            setTotalResults(data.totalResults || data.results.length);
            setSourcesQueried(data.sourcesQueried || []);
            setLivePagesScraped(data.pagesScraped || 0);
            setIsLoading(false);
            return;
          }
        }
      } catch {
        // Fallback to client-side catalog search on network error
      }

      if (currentReqId !== latestRequestId.current) return;

      // Client-side fallback search
      const localRes = searchOutfitCatalog(query, {
        sourceSite: source,
        category,
        sortBy: sort,
      });

      setResults(localRes.results);
      setTotalResults(localRes.totalResults);
      setSourcesQueried(localRes.sourcesQueried);
      setLivePagesScraped(0);
      setIsLoading(false);
    },
    [isLiveMode]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch(searchQuery, selectedSource, selectedCategory, sortBy, isLiveMode);
  };

  const handleChipClick = (chip: string) => {
    setSearchQuery(chip);
    executeSearch(chip, selectedSource, selectedCategory, sortBy, isLiveMode);
  };

  const handleSourceChange = (sourceId: string) => {
    setSelectedSource(sourceId);
    executeSearch(searchQuery, sourceId, selectedCategory, sortBy, isLiveMode);
  };

  const handleCategoryChange = (catId: string) => {
    setSelectedCategory(catId);
    executeSearch(searchQuery, selectedSource, catId, sortBy, isLiveMode);
  };

  const handleSortChange = (newSort: 'relevance' | 'price_asc' | 'price_desc' | 'rating') => {
    setSortBy(newSort);
    executeSearch(searchQuery, selectedSource, selectedCategory, newSort, isLiveMode);
  };

  const handleToggleLiveMode = () => {
    const nextMode = !isLiveMode;
    setIsLiveMode(nextMode);
    executeSearch(searchQuery, selectedSource, selectedCategory, sortBy, nextMode);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedSource('all');
    setSelectedCategory('all');
    setSortBy('relevance');
    executeSearch('', 'all', 'all', 'relevance', isLiveMode);
  };

  const handleFitClick = (item: AggregatedOutfitProduct) => {
    const garment = convertOutfitToGarmentProduct(item);
    onSelectGarmentForFitting(garment);
  };

  return (
    <div id="outfit-search-section" className="w-full space-y-10 animate-in fade-in duration-300">
      {/* Search Header Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-[#2a2621] bg-[#121216] p-6 sm:p-10 shadow-2xl">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#c5a880]/10 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 -bottom-24 h-80 w-80 rounded-full bg-[#d4c3b3]/5 blur-3xl" />

        <div className="relative z-10 max-w-4xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#c5a880]" />
              <span className="text-[10px] tracking-[0.25em] uppercase font-semibold text-[#c5a880]">
                Live Multi-Site Product Aggregator
              </span>
            </div>

            {/* Live Runtime Scraper Mode Toggle */}
            <button
              type="button"
              onClick={handleToggleLiveMode}
              className={`flex items-center gap-2 rounded-full px-3.5 py-1 text-[10px] font-semibold tracking-wider uppercase transition-all ${
                isLiveMode
                  ? 'border border-[#c5a880]/60 bg-[#c5a880]/15 text-[#c5a880] shadow-sm'
                  : 'border border-[#2d2924] bg-[#141419] text-[#6e685f] hover:text-[#a8a196]'
              }`}
              title="Toggle live multi-page scraping at runtime across real web storefronts"
            >
              <span className="relative flex h-2 w-2">
                {isLiveMode && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#c5a880] opacity-75" />
                )}
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    isLiveMode ? 'bg-[#c5a880]' : 'bg-[#6e685f]'
                  }`}
                />
              </span>
              <span>Live Runtime Web Scraping: {isLiveMode ? 'Active' : 'Off'}</span>
            </button>
          </div>

          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-wide text-[#f4efea] leading-tight">
            Discover Outfits Across Top Ateliers
          </h2>

          <p className="text-xs sm:text-sm text-[#a8a196] leading-relaxed">
            Live multi-page scraping scans Farfetch, Zara, Nordstrom, ASOS, SSENSE, Mango, and global web storefronts concurrently at runtime. Compare styling silhouettes and instantly calculate your bespoke size match before purchasing.
          </p>

          {/* Search Bar Form */}
          <form onSubmit={handleSearchSubmit} className="pt-2">
            <div className="relative flex flex-col sm:flex-row items-center gap-3">
              <div className="relative w-full flex items-center">
                <Search className="pointer-events-none absolute left-4 h-5 w-5 text-[#a8a196]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search live styles, fabrics, brands (e.g. linen shirt, wool blazer, cargo pants, silk dress)..."
                  className="w-full rounded-2xl border border-[#2d2924] bg-[#09090b]/90 py-3.5 pl-12 pr-10 text-sm text-[#f4efea] placeholder-[#6e685f] focus:border-[#c5a880] focus:outline-hidden focus:ring-1 focus:ring-[#c5a880] transition-all shadow-inner"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      executeSearch('', selectedSource, selectedCategory, sortBy, isLiveMode);
                    }}
                    className="absolute right-3 p-1 text-[#a8a196] hover:text-[#f4efea] transition-colors"
                    title="Clear search"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full sm:w-auto shrink-0 flex items-center justify-center gap-2 rounded-2xl bg-[#c5a880] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.15em] text-[#09090b] shadow-xl hover:bg-[#d8c09d] active:scale-98 transition-all disabled:opacity-60"
              >
                {isLoading ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                <span>Search</span>
              </button>
            </div>
          </form>

          {/* Quick Search Chips */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[10px] tracking-[0.2em] uppercase font-semibold text-[#a8a196] mr-1">
              Curated:
            </span>
            {QUICK_SEARCH_CHIPS.map((chip) => {
              const isActive = searchQuery.toLowerCase() === chip.toLowerCase();
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleChipClick(chip)}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium tracking-wide transition-all ${
                    isActive
                      ? 'border border-[#c5a880] bg-[#c5a880]/20 text-[#f4efea]'
                      : 'border border-[#2d2924] bg-[#141419] text-[#a8a196] hover:border-[#c5a880]/40 hover:text-[#f4efea]'
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filter and Control Bar */}
      <div className="space-y-4 rounded-2xl border border-[#23201c] bg-[#0c0c0f] p-4 sm:p-5">
        {/* Source Retailer Pills */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe className="h-3.5 w-3.5 text-[#c5a880]" />
              <span className="text-[10px] tracking-[0.2em] uppercase font-bold text-[#f4efea]">
                Online Retailer / Atelier
              </span>
            </div>
            <span className="text-[10px] text-[#a8a196]">
              {selectedSource === 'all' ? 'Querying All Online Sources' : `Filtered to ${selectedSource.toUpperCase()}`}
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
            {OUTFIT_SOURCES.map((source) => {
              const isSelected = selectedSource === source.id;
              return (
                <button
                  key={source.id}
                  type="button"
                  onClick={() => handleSourceChange(source.id)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium tracking-wide transition-all ${
                    isSelected
                      ? 'bg-[#c5a880] text-[#09090b] font-semibold shadow-md'
                      : 'border border-[#2d2924] bg-[#141419] text-[#d4c3b3] hover:border-[#c5a880]/40 hover:text-[#f4efea]'
                  }`}
                >
                  {source.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Silhouette & Sort Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-2 border-t border-[#23201c]">
          {/* Silhouette Categories */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
            <Filter className="h-3.5 w-3.5 text-[#a8a196] shrink-0 mr-1" />
            {OUTFIT_CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all ${
                    isSelected
                      ? 'bg-[#26221c] text-[#c5a880] border border-[#c5a880]/40 font-semibold'
                      : 'text-[#a8a196] hover:text-[#f4efea] hover:bg-[#141419]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Sort By Dropdown */}
          <div className="flex items-center gap-2 shrink-0">
            <ArrowUpDown className="h-3.5 w-3.5 text-[#a8a196]" />
            <span className="text-[10px] tracking-[0.15em] uppercase font-semibold text-[#a8a196]">
              Sort:
            </span>
            <select
              value={sortBy}
              onChange={(e) =>
                handleSortChange(e.target.value as 'relevance' | 'price_asc' | 'price_desc' | 'rating')
              }
              className="rounded-lg border border-[#2d2924] bg-[#141419] px-3 py-1 text-xs text-[#f4efea] focus:border-[#c5a880] focus:outline-hidden"
            >
              <option value="relevance">Curated Relevance</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </div>
      </div>

      {/* Live Runtime Scraper In-Flight Banner */}
      {isLoading && (
        <div className="rounded-2xl border border-[#c5a880]/30 bg-[#121216] p-4 text-xs text-[#c5a880] flex items-center justify-between gap-3 shadow-lg animate-pulse">
          <div className="flex items-center gap-3">
            <RefreshCw className="h-4 w-4 animate-spin text-[#c5a880]" />
            <span>
              Scraping multi-page live retailer storefronts across Farfetch, Zara, Nordstrom, ASOS & global at runtime...
            </span>
          </div>
          <span className="text-[10px] uppercase font-bold tracking-widest text-[#a8a196] hidden sm:inline">
            Runtime Multi-Stream
          </span>
        </div>
      )}

      {/* Results Count & Sources Active */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
        <p className="text-xs text-[#a8a196]">
          Showing{' '}
          <span className="font-semibold text-[#f4efea]">{totalResults}</span>{' '}
          outfit {totalResults === 1 ? 'option' : 'options'}{' '}
          {searchQuery && (
            <>
              for <span className="font-semibold text-[#c5a880]">&quot;{searchQuery}&quot;</span>
            </>
          )}
          {livePagesScraped > 0 && (
            <span className="text-[#c5a880]">
              {' '}• {livePagesScraped} live web pages scanned at runtime
            </span>
          )}
          {sourcesQueried.length > 0 && (
            <span className="text-[#6e685f]">
              {' '}• aggregated across {sourcesQueried.slice(0, 4).join(', ')}
              {sourcesQueried.length > 4 ? ` +${sourcesQueried.length - 4} more` : ''}
            </span>
          )}
        </p>

        {(searchQuery || selectedSource !== 'all' || selectedCategory !== 'all') && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-xs text-[#c5a880] hover:underline"
          >
            Reset all filters
          </button>
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div
              key={i}
              className="animate-pulse rounded-2xl border border-[#23201c] bg-[#121216] overflow-hidden p-4 space-y-4"
            >
              <div className="aspect-4/5 w-full rounded-xl bg-[#1c1c24]" />
              <div className="space-y-2">
                <div className="h-3 w-1/3 rounded-sm bg-[#1c1c24]" />
                <div className="h-4 w-4/5 rounded-sm bg-[#23232e]" />
                <div className="h-3 w-1/2 rounded-sm bg-[#1c1c24]" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Results Grid */}
      {!isLoading && results.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {results.map((product) => (
            <div
              key={product.id}
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#2a2621] bg-[#121216] hover:border-[#c5a880]/50 hover:shadow-2xl transition-all duration-300"
            >
              {/* Product Image Box */}
              <div className="relative aspect-4/5 w-full overflow-hidden bg-[#09090b]">
                <img
                  src={product.imageUrl}
                  alt={product.title}
                  className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  loading="lazy"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.onerror = null;
                    target.src =
                      'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80';
                  }}
                />

                {/* Subtle Gradient Overlay */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#121216] via-transparent to-transparent opacity-80" />

                {/* Top Source Badge */}
                <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full border border-[#2d2924]/80 bg-[#09090b]/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#f4efea] backdrop-blur-md">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#c5a880]" />
                  <span>{product.sourceSite}</span>
                </div>

                {/* Live Scraped Badge */}
                {product.isLiveScraped && (
                  <div className="absolute top-10 left-3 flex items-center gap-1.5 rounded-full border border-[#c5a880]/60 bg-[#09090b]/90 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.15em] text-[#c5a880] backdrop-blur-md shadow-sm">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#c5a880] opacity-75" />
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#c5a880]" />
                    </span>
                    <span>Live Scraped</span>
                  </div>
                )}

                {/* Top Rating Badge */}
                {product.rating && (
                  <div className="absolute top-3 right-3 flex items-center gap-1 rounded-full border border-[#2d2924]/80 bg-[#09090b]/85 px-2 py-0.5 text-[10px] font-medium text-[#f4efea] backdrop-blur-md">
                    <Star className="h-3 w-3 fill-[#c5a880] text-[#c5a880]" />
                    <span>{product.rating}</span>
                  </div>
                )}

                {/* Size Preview Floating Bar */}
                <div className="absolute bottom-2 left-3 right-3 flex flex-wrap gap-1">
                  {(product.availableSizes || []).slice(0, 4).map((size, idx) => (
                    <span
                      key={`${product.id}-size-${size}-${idx}`}
                      className="rounded-md border border-[#3d3832]/80 bg-[#09090b]/90 px-1.5 py-0.5 text-[9px] font-medium text-[#d4c3b3]"
                    >
                      {size}
                    </span>
                  ))}
                  {(product.availableSizes || []).length > 4 && (
                    <span className="rounded-md border border-[#3d3832]/80 bg-[#09090b]/90 px-1 py-0.5 text-[9px] text-[#a8a196]">
                      +{(product.availableSizes || []).length - 4}
                    </span>
                  )}
                </div>
              </div>

              {/* Product Info Content */}
              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-[10px] tracking-[0.2em] uppercase font-semibold text-[#c5a880]">
                    <span>{product.brand}</span>
                    <span className="text-[#a8a196]">{product.category}</span>
                  </div>

                  <h3
                    className="font-serif text-base text-[#f4efea] line-clamp-1 mt-1 font-normal group-hover:text-[#c5a880] transition-colors"
                    title={product.title}
                  >
                    {product.title}
                  </h3>

                  <p className="text-xs text-[#a8a196] line-clamp-2 mt-1.5 leading-relaxed font-normal">
                    {product.description}
                  </p>
                </div>

                {/* Price and Details */}
                <div className="pt-2 border-t border-[#23201c] flex items-baseline justify-between">
                  <div className="flex items-baseline gap-2">
                    {(() => {
                      const rawAmt =
                        typeof product.price === 'number'
                          ? product.price
                          : Number(product.price?.amount);
                      const displayAmt = !isNaN(rawAmt) && rawAmt >= 0 ? rawAmt : 0;
                      return (
                        <span className="text-base font-semibold text-[#f4efea]">
                          ${displayAmt.toFixed(2)}
                        </span>
                      );
                    })()}
                    {product.price &&
                      product.price.originalAmount &&
                      !isNaN(Number(product.price.originalAmount)) &&
                      Number(product.price.originalAmount) > 0 && (
                        <span className="text-xs text-[#6e685f] line-through">
                          ${Number(product.price.originalAmount).toFixed(2)}
                        </span>
                      )}
                  </div>

                  {Boolean(
                    product.measurements &&
                      typeof product.measurements === 'object' &&
                      Object.values(product.measurements).some(
                        (specs) => specs && typeof specs === 'object' && !Array.isArray(specs) && Object.keys(specs).length > 0
                      )
                  ) && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-[#c5a880]">
                      <Tag className="h-3 w-3" />
                      <span>Blueprint Ready</span>
                    </span>
                  )}
                </div>

                {/* Actions */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {/* External Store Link */}
                  <a
                    href={product.productUrl || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-[#2d2924] bg-[#141419] px-3 py-2 text-xs font-medium text-[#d4c3b3] hover:border-[#c5a880]/40 hover:text-[#f4efea] hover:bg-[#1a1a21] transition-all"
                  >
                    <span>Store</span>
                    <ExternalLink className="h-3 w-3 text-[#a8a196]" />
                  </a>

                  {/* Bespoke Fit Match Button */}
                  <button
                    type="button"
                    onClick={() => handleFitClick(product)}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[#c5a880] px-3 py-2 text-xs font-semibold text-[#09090b] hover:bg-[#d8c09d] transition-all shadow-sm"
                    title={`Calculate ${activeProfile?.name || 'profile'}'s bespoke fit for this item`}
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>Try Fit</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && results.length === 0 && (
        <div className="rounded-3xl border border-[#2a2621] bg-[#121216] p-12 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#1e1c18] border border-[#c5a880]/30 text-[#c5a880]">
            <ShoppingBag className="h-6 w-6" />
          </div>

          <div className="space-y-1">
            <h3 className="font-serif text-xl text-[#f4efea]">
              No Outfits Found for &quot;{searchQuery}&quot;
            </h3>
            <p className="max-w-md mx-auto text-xs text-[#a8a196]">
              We couldn&apos;t find matching garments for your current filters across the queried online sources. Try searching for a broader term or reset your filters.
            </p>
          </div>

          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-full bg-[#c5a880] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#09090b] hover:bg-[#d8c09d] transition-all"
            >
              Reset Filters & Show All
            </button>
          </div>
        </div>
      )}

      {/* Multi-Site Network Feature Callout */}
      <div className="rounded-2xl border border-[#23201c] bg-[#0c0c0f] p-6 sm:p-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <span className="text-[10px] tracking-[0.2em] uppercase font-bold text-[#c5a880]">
              Live Multi-Page Web Scraping
            </span>
            <p className="text-xs text-[#a8a196] leading-relaxed">
              Real-time multi-page scraping concurrently queries global retailer storefronts at runtime, extracting live items, prices, and direct links.
            </p>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] tracking-[0.2em] uppercase font-bold text-[#c5a880]">
              Direct Garment Blueprints
            </span>
            <p className="text-xs text-[#a8a196] leading-relaxed">
              Each aggregated item features published flat dimensions and specs for instant calculation against your active body measurements.
            </p>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] tracking-[0.2em] uppercase font-bold text-[#c5a880]">
              Zero Sizing Confusion
            </span>
            <p className="text-xs text-[#a8a196] leading-relaxed">
              Click &quot;Try Fit&quot; on any aggregated product to preview your calculated ease, recommended size, and tailor explanation immediately.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
