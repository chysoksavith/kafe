/** Supported lightweight place attribute tag slugs. */
export const PLACE_TAG_SLUGS = [
  'wifi',
  'outlets',
  'air-con',
  'quiet',
  'parking',
  'card-qr',
  'outdoor',
  'late-night',
] as const;

export type PlaceTagSlug = (typeof PLACE_TAG_SLUGS)[number];

const PLACE_TAG_SET = new Set<string>(PLACE_TAG_SLUGS);

/** Deduplicates and normalizes an array of tag slugs, keeping only supported tags. */
export function normalizePlaceTags(tags?: readonly string[]): PlaceTagSlug[] {
  if (!tags || tags.length === 0) {
    return [];
  }
  const unique = new Set<PlaceTagSlug>();
  for (const tag of tags) {
    const normalized = tag.trim().toLowerCase();
    if (PLACE_TAG_SET.has(normalized)) {
      unique.add(normalized as PlaceTagSlug);
    }
  }
  return Array.from(unique);
}
