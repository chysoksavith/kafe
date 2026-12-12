import type { ApiResponse } from '~/types/auth';
import type { PlaceShareItem } from '~/types/map';

/** Manages place link copying, email sharing, and share revocation. */
export function usePlaceShare() {
  const api = useApi();

  /** Copies the canonical deep link (/?spot=<id>) for a place to the clipboard. */
  async function copyPlaceLink(placeId: string): Promise<boolean> {
    if (!import.meta.client || !navigator.clipboard) {
      return false;
    }

    const url = `${window.location.origin}/?spot=${encodeURIComponent(placeId)}`;
    await navigator.clipboard.writeText(url);
    return true;
  }

  /** Shares a place with another user by email (author-only). */
  async function sharePlaceByEmail(placeId: string, email: string): Promise<void> {
    await api<ApiResponse<{ shared: true }>>(`/places/${placeId}/share`, {
      method: 'POST',
      body: { email },
    });
  }

  /** Lists users with whom a place has been shared (author-only). */
  async function listShares(placeId: string): Promise<PlaceShareItem[]> {
    const res = await api<ApiResponse<PlaceShareItem[]>>(`/places/${placeId}/shares`);
    return res.data;
  }

  /** Revokes a place share for a specific recipient user (author-only). */
  async function revokeShare(placeId: string, userId: string): Promise<void> {
    await api<ApiResponse<{ placeId: string; userId: string; revoked: true }>>(
      `/places/${placeId}/share/${userId}`,
      { method: 'DELETE' },
    );
  }

  return {
    copyPlaceLink,
    sharePlaceByEmail,
    listShares,
    revokeShare,
  };
}
