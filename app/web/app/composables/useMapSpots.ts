import type { CafeSpot, LngLatTuple, SpotFilter } from '~/types/map';

/** Manages map spots state ready for dynamic data loading. */
export function useMapSpots() {
  const spots = ref<CafeSpot[]>([]);
  const searchQuery = ref('');
  const activeFilter = ref<SpotFilter>('all');
  const selectedCategorySlug = ref<string | null>(null);
  const selectedSpotId = ref<string | null>(null);
  const userLocation = ref<LngLatTuple | null>(null);

  const filteredSpots = computed(() => {
    const query = searchQuery.value.trim().toLowerCase();

    return spots.value.filter((spot) => {
      if (activeFilter.value === 'saved' && !spot.saved) {
        return false;
      }

      if (selectedCategorySlug.value && spot.categorySlug !== selectedCategorySlug.value) {
        return false;
      }

      if (activeFilter.value === 'nearby' && userLocation.value) {
        const [uLng, uLat] = userLocation.value;
        const [sLng, sLat] = spot.coordinates;
        const approxDistDeg = Math.hypot(sLng - uLng, sLat - uLat);
        if (approxDistDeg > 0.05) {
          return false;
        }
      }

      if (!query) {
        return true;
      }

      return (
        spot.name.toLowerCase().includes(query) ||
        spot.neighborhood.toLowerCase().includes(query) ||
        spot.notes.toLowerCase().includes(query)
      );
    });
  });

  const selectedSpot = computed(
    () => spots.value.find((spot) => spot.id === selectedSpotId.value) ?? null,
  );

  return {
    spots,
    filteredSpots,
    searchQuery,
    activeFilter,
    selectedCategorySlug,
    selectedSpotId,
    selectedSpot,
    userLocation,
  };
}
