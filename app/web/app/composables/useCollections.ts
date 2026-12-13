import type { ApiResponse } from '~/types/auth';
import type {
  CollectionDetail,
  CollectionSummary,
  CreateCollectionPayload,
  UpdateCollectionPayload,
} from '~/types/map';

/** Manages user and public collections and active collection selection. */
export function useCollections() {
  const api = useApi();

  const collections = useState<CollectionSummary[]>('kafe:collections', () => []);
  const activeCollection = useState<CollectionDetail | null>('kafe:activeCollection', () => null);
  const isLoading = useState<boolean>('kafe:collectionsLoading', () => false);

  /** Fetches collections visible to the current user (optionally filtered to own or place membership). */
  async function loadCollections(options?: { mine?: boolean; placeId?: string }): Promise<CollectionSummary[]> {
    isLoading.value = true;
    try {
      const params = new URLSearchParams();
      if (options?.mine) params.set('mine', 'true');
      if (options?.placeId) params.set('placeId', options.placeId);
      const query = params.toString();
      const res = await api<ApiResponse<CollectionSummary[]>>(
        `/collections${query ? `?${query}` : ''}`,
      );
      if (!options?.placeId) {
        collections.value = res.data;
      }
      return res.data;
    } finally {
      isLoading.value = false;
    }
  }

  /** Fetches a single collection and its visible places and sets it as active. */
  async function openCollection(id: string): Promise<CollectionDetail> {
    isLoading.value = true;
    try {
      const res = await api<ApiResponse<CollectionDetail>>(`/collections/${id}`);
      activeCollection.value = res.data;
      return res.data;
    } finally {
      isLoading.value = false;
    }
  }

  /** Clears the currently selected collection detail. */
  function clearActiveCollection() {
    activeCollection.value = null;
  }

  /** Creates a new collection and prepends it to the list. */
  async function createCollection(payload: CreateCollectionPayload): Promise<CollectionSummary> {
    const res = await api<ApiResponse<CollectionSummary>>('/collections', {
      method: 'POST',
      body: payload,
    });
    collections.value = [res.data, ...collections.value];
    return res.data;
  }

  /** Updates a collection and syncs local state. */
  async function updateCollection(
    id: string,
    payload: UpdateCollectionPayload,
  ): Promise<CollectionSummary> {
    const res = await api<ApiResponse<CollectionSummary>>(`/collections/${id}`, {
      method: 'PATCH',
      body: payload,
    });
    collections.value = collections.value.map((item) => (item.id === id ? res.data : item));
    if (activeCollection.value?.id === id) {
      activeCollection.value = {
        ...activeCollection.value,
        ...res.data,
      };
    }
    return res.data;
  }

  /** Deletes a collection and clears it if currently active. */
  async function deleteCollection(id: string): Promise<void> {
    await api<ApiResponse<{ id: string }>>(`/collections/${id}`, {
      method: 'DELETE',
    });
    collections.value = collections.value.filter((item) => item.id !== id);
    if (activeCollection.value?.id === id) {
      activeCollection.value = null;
    }
  }

  /** Adds a place to a collection and updates local counts. */
  async function addPlaceToCollection(collectionId: string, placeId: string): Promise<void> {
    await api<ApiResponse<{ collectionId: string; placeId: string; added: true }>>(
      `/collections/${collectionId}/places/${placeId}`,
      { method: 'POST' },
    );
    collections.value = collections.value.map((item) =>
      item.id === collectionId ? { ...item, placeCount: item.placeCount + 1 } : item,
    );
    if (activeCollection.value?.id === collectionId) {
      await openCollection(collectionId);
    }
  }

  /** Removes a place from a collection and updates local state. */
  async function removePlaceFromCollection(collectionId: string, placeId: string): Promise<void> {
    await api<ApiResponse<{ collectionId: string; placeId: string; removed: true }>>(
      `/collections/${collectionId}/places/${placeId}`,
      { method: 'DELETE' },
    );
    collections.value = collections.value.map((item) =>
      item.id === collectionId
        ? { ...item, placeCount: Math.max(0, item.placeCount - 1) }
        : item,
    );
    if (activeCollection.value?.id === collectionId) {
      activeCollection.value = {
        ...activeCollection.value,
        placeCount: Math.max(0, activeCollection.value.placeCount - 1),
        places: activeCollection.value.places.filter((p) => p.id !== placeId),
      };
    }
  }

  /** Copies the shareable deep link for a collection to the clipboard. */
  async function copyCollectionLink(collectionId: string): Promise<boolean> {
    if (!import.meta.client || !navigator.clipboard) {
      return false;
    }
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('collection', collectionId);
    await navigator.clipboard.writeText(url.toString());
    return true;
  }

  return {
    collections,
    activeCollection,
    isLoading,
    loadCollections,
    openCollection,
    clearActiveCollection,
    createCollection,
    updateCollection,
    deleteCollection,
    addPlaceToCollection,
    removePlaceFromCollection,
    copyCollectionLink,
  };
}
