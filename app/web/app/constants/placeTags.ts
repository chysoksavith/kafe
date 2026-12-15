export type PlaceTagSlug =
  | 'wifi'
  | 'outlets'
  | 'air-con'
  | 'quiet'
  | 'parking'
  | 'card-qr'
  | 'outdoor'
  | 'late-night';

export interface PlaceTagOption {
  slug: PlaceTagSlug;
  icon: string;
  labelKey: string;
}

/** Supported lightweight place attribute tags with icons and i18n keys. */
export const PLACE_TAG_OPTIONS: readonly PlaceTagOption[] = [
  { slug: 'wifi', icon: 'fa-solid fa-wifi', labelKey: 'place.tags.wifi' },
  { slug: 'outlets', icon: 'fa-solid fa-plug', labelKey: 'place.tags.outlets' },
  { slug: 'air-con', icon: 'fa-solid fa-snowflake', labelKey: 'place.tags.airCon' },
  { slug: 'quiet', icon: 'fa-solid fa-volume-low', labelKey: 'place.tags.quiet' },
  { slug: 'parking', icon: 'fa-solid fa-square-parking', labelKey: 'place.tags.parking' },
  { slug: 'card-qr', icon: 'fa-solid fa-qrcode', labelKey: 'place.tags.cardQr' },
  { slug: 'outdoor', icon: 'fa-solid fa-tree', labelKey: 'place.tags.outdoor' },
  { slug: 'late-night', icon: 'fa-solid fa-moon', labelKey: 'place.tags.lateNight' },
] as const;

const PLACE_TAG_MAP = new Map<string, PlaceTagOption>(
  PLACE_TAG_OPTIONS.map((tag) => [tag.slug, tag]),
);

/** Returns the tag metadata for a slug, or null if unknown. */
export function getPlaceTagOption(slug: string): PlaceTagOption | null {
  return PLACE_TAG_MAP.get(slug) ?? null;
}
