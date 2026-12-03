export function isOutfitSearchEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_OUTFIT_SEARCH === 'true';
}
