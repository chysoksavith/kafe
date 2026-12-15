import type { ApiResponse } from '~/types/auth';
import type {
  CreatePlacePayload,
  LngLatTuple,
  MapBbox,
  Place,
  PlaceTagSlug,
  SpotFilter,
  UpdatePlacePayload,
} from '~/types/map';

interface ListPlacesResponse {
  items: Place[];
  nextCursor: string | null;
}

const DEFAULT_NEARBY_RADIUS_KM = 5;

/** Manages persisted map places, viewport bbox loading, and place CRUD mutations. */
export function usePlaces() {
  const api = useApi();
  const { user } = useAuth();
  const places = ref<Place[]>([]);
  const searchQuery = ref('');
  const activeFilter = ref<SpotFilter>('all');
  const selectedCategorySlug = ref<string | null>(null);
  const selectedTags = ref<PlaceTagSlug[]>([]);
  const selectedPlaceId = ref<string | null>(null);
  const userLocation = ref<LngLatTuple | null>(null);
  const nearbyRadiusKm = ref(DEFAULT_NEARBY_RADIUS_KM);
  const viewportBbox = ref<MapBbox | null>(null);
  const isLoading = ref(false);
  const isSubmitting = ref(false);

  let reloadTimer: ReturnType<typeof setTimeout> | null = null;
  let activeRequestSeq = 0;

  /** Fetches visible places from the API using current viewport and filter state. */
  async function loadPlaces() {
    if (reloadTimer) {
      clearTimeout(reloadTimer);
      reloadTimer = null;
    }

    const requestSeq = ++activeRequestSeq;

    if (
      (activeFilter.value === 'saved' ||
        activeFilter.value === 'mine' ||
        activeFilter.value === 'shared') &&
      !user.value
    ) {
      places.value = [];
      isLoading.value = false;
      return;
    }

    if (activeFilter.value === 'nearby' && !userLocation.value) {
      places.value = [];
      isLoading.value = false;
      return;
    }

    isLoading.value = true;
    try {
      const query: Record<string, string | number> = { limit: 100 };

      if (
        viewportBbox.value &&
        activeFilter.value !== 'saved' &&
        activeFilter.value !== 'shared' &&
        activeFilter.value !== 'nearby'
      ) {
        query.bbox = viewportBbox.value.join(',');
      }

      const trimmedSearch = searchQuery.value.trim();
      if (trimmedSearch) {
        query.search = trimmedSearch;
      }

      if (selectedCategorySlug.value) {
        query.categorySlug = selectedCategorySlug.value;
      }

      if (selectedTags.value.length > 0) {
        query.tags = selectedTags.value.join(',');
      }

      if (
        activeFilter.value === 'saved' ||
        activeFilter.value === 'mine' ||
        activeFilter.value === 'public' ||
        activeFilter.value === 'shared'
      ) {
        query.filter = activeFilter.value;
      } else if (activeFilter.value === 'nearby' && userLocation.value) {
        query.filter = 'nearby';
        query.lng = userLocation.value[0];
        query.lat = userLocation.value[1];
        query.radiusKm = nearbyRadiusKm.value;
      }

      const res = await api<ApiResponse<ListPlacesResponse>>('/places', { query });
      if (requestSeq !== activeRequestSeq) {
        return;
      }
      places.value = res.data.items;
    } finally {
      if (requestSeq === activeRequestSeq) {
        isLoading.value = false;
      }
    }
  }

  /** Debounces place fetching when the map viewport or search query changes. */
  function scheduleReload(delayMs = 300) {
    if (reloadTimer) {
      clearTimeout(reloadTimer);
    }
    reloadTimer = setTimeout(() => {
      void loadPlaces();
    }, delayMs);
  }

  /** Fetches a single place by ID and ensures it is present in local places state. */
  async function getPlaceById(id: string): Promise<Place> {
    const res = await api<ApiResponse<Place>>(`/places/${id}`);
    const exists = places.value.some((item) => item.id === res.data.id);
    places.value = exists
      ? places.value.map((item) => (item.id === res.data.id ? res.data : item))
      : [res.data, ...places.value];
    return res.data;
  }

  /** Creates a new place pin via the API and selects it on the map. */
  async function createPlace(payload: CreatePlacePayload): Promise<Place> {
    isSubmitting.value = true;
    try {
      const res = await api<ApiResponse<Place>>('/places', {
        method: 'POST',
        body: payload,
      });
      places.value = [res.data, ...places.value];
      selectedPlaceId.value = res.data.id;
      return res.data;
    } finally {
      isSubmitting.value = false;
    }
  }

  /** Updates an existing place pin via the API and syncs local state. */
  async function updatePlace(id: string, payload: UpdatePlacePayload): Promise<Place> {
    isSubmitting.value = true;
    try {
      const res = await api<ApiResponse<Place>>(`/places/${id}`, {
        method: 'PATCH',
        body: payload,
      });
      places.value = places.value.map((item) => (item.id === id ? res.data : item));
      return res.data;
    } finally {
      isSubmitting.value = false;
    }
  }

  /** Deletes a place pin via the API and removes it from local state. */
  async function deletePlace(id: string): Promise<void> {
    isSubmitting.value = true;
    try {
      await api<ApiResponse<{ id: string }>>(`/places/${id}`, {
        method: 'DELETE',
      });
      places.value = places.value.filter((item) => item.id !== id);
      if (selectedPlaceId.value === id) {
        selectedPlaceId.value = null;
      }
    } finally {
      isSubmitting.value = false;
    }
  }

  const filteredPlaces = computed(() => {
    if (activeFilter.value === 'saved') {
      return places.value.filter((place) => place.saved);
    }
    return places.value;
  });

  const selectedPlace = computed(
    () => places.value.find((place) => place.id === selectedPlaceId.value) ?? null,
  );

  onBeforeUnmount(() => {
    if (reloadTimer) {
      clearTimeout(reloadTimer);
    }
  });

  return {
    places,
    filteredPlaces,
    searchQuery,
    activeFilter,
    selectedCategorySlug,
    selectedTags,
    selectedPlaceId,
    selectedPlace,
    userLocation,
    nearbyRadiusKm,
    viewportBbox,
    isLoading,
    isSubmitting,
    loadPlaces,
    getPlaceById,
    scheduleReload,
    createPlace,
    updatePlace,
    deletePlace,
  };
}
