import type { StyleSpecification } from 'maplibre-gl';

export type LngLatTuple = [number, number];

export type MapBbox = [number, number, number, number];

export type MapStyleId = 'positron' | 'liberty' | 'satellite';

export interface MapStyleOption {
  id: MapStyleId;
  label: string;
  description: string;
  previewImage: string;
  style: string | StyleSpecification;
}

export type SpotFilter = 'all' | 'nearby' | 'saved' | 'mine' | 'public' | 'shared' | 'collections';

export type PlaceVisibility = 'PUBLIC' | 'PRIVATE';

export type PlaceTagSlug = 'wifi' | 'outlets' | 'quiet' | 'parking' | 'outdoor' | 'late-night';

export interface CategoryItem {
  id: string;
  slug: string;
  nameEn: string;
  nameKm: string;
  icon: string | null;
  color: string | null;
  sortOrder: number;
  isDefault: boolean;
  isActive: boolean;
}

export interface PlaceAuthor {
  id: string;
  name: string;
  avatarUrl: string | null;
}

export interface PlaceImageItem {
  attachmentId: string;
  url: string;
  width: number;
  height: number;
  sortOrder: number;
  altText: string | null;
}

export interface Place {
  id: string;
  name: string;
  neighborhood: string;
  notes: string;
  coordinates: LngLatTuple;
  visibility: PlaceVisibility;
  tags: PlaceTagSlug[];
  categoryId: string;
  categorySlug: string;
  author: PlaceAuthor;
  images: PlaceImageItem[];
  saved: boolean;
  isOwner: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canShare: boolean;
  distanceKm?: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlaceShareItem {
  id: string;
  sharedWith: {
    id: string;
    name: string;
    email: string;
    avatarUrl: string | null;
  };
  createdAt: string;
}

export interface CreatePlacePayload {
  name: string;
  categoryId: string;
  neighborhood?: string;
  notes?: string;
  lat: number;
  lng: number;
  visibility?: PlaceVisibility;
  tags?: PlaceTagSlug[];
  attachmentIds?: string[];
}

export interface UpdatePlacePayload extends Partial<Omit<CreatePlacePayload, 'attachmentIds'>> {
  addAttachmentIds?: string[];
  removeAttachmentIds?: string[];
  orderedAttachmentIds?: string[];
}

export interface UserUsage {
  usedPlaces: number;
  maxPlaces: number | null;
  maxAttachmentsPerPlace: number;
  planModeEnabled?: boolean;
  plan: {
    slug: string;
    name: string;
  };
}

export interface CollectionSummary {
  id: string;
  name: string;
  description: string;
  visibility: PlaceVisibility;
  author: PlaceAuthor;
  placeCount: number;
  isOwner: boolean;
  containsPlace?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionDetail extends CollectionSummary {
  places: Place[];
}

export interface CreateCollectionPayload {
  name: string;
  description?: string;
  visibility?: PlaceVisibility;
}

export interface UpdateCollectionPayload {
  name?: string;
  description?: string;
  visibility?: PlaceVisibility;
}
