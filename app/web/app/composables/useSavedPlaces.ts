import type { Ref } from 'vue';
import type { ApiResponse } from '~/types/auth';
import type { Place } from '~/types/map';

/** Manages optimistic save/unsave toggles for places with rollback on API failure. */
export function useSavedPlaces(places: Ref<Place[]>) {
  const api = useApi();
  const pendingIds = ref<Record<string, boolean>>({});

  /** Checks whether a save/unsave request is currently in flight for a place. */
  function isSaving(placeId: string): boolean {
    return Boolean(pendingIds.value[placeId]);
  }

  /** Optimistically toggles a place's saved state and persists it to the API. */
  async function toggleSave(placeId: string): Promise<boolean> {
    const target = places.value.find((item) => item.id === placeId);
    if (!target || pendingIds.value[placeId]) {
      return target?.saved ?? false;
    }

    const previousSaved = target.saved;
    const nextSaved = !previousSaved;
    target.saved = nextSaved;
    pendingIds.value[placeId] = true;

    try {
      await api<ApiResponse<{ id: string; saved: boolean }>>(`/places/${placeId}/save`, {
        method: nextSaved ? 'POST' : 'DELETE',
      });
      return nextSaved;
    } catch (error) {
      const current = places.value.find((item) => item.id === placeId);
      if (current) {
        current.saved = previousSaved;
      }
      throw error;
    } finally {
      delete pendingIds.value[placeId];
    }
  }

  return {
    toggleSave,
    isSaving,
  };
}
