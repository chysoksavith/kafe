import type { ApiResponse } from '~/types/auth';
import type { UserUsage } from '~/types/map';

/** Manages the authenticated user's plan quota and current place usage. */
export function useUsage() {
  const api = useApi();
  const { user } = useAuth();
  const usage = useState<UserUsage | null>('kafe-user-usage', () => null);
  const isLoading = useState<boolean>('kafe-user-usage-loading', () => false);

  const isPlaceLimitReached = computed(
    () =>
      usage.value !== null &&
      usage.value.maxPlaces !== null &&
      usage.value.usedPlaces >= usage.value.maxPlaces,
  );

  /** Fetches the current user's place quota usage from the API. */
  async function fetchUsage(): Promise<UserUsage | null> {
    if (!user.value) {
      usage.value = null;
      return null;
    }

    isLoading.value = true;
    try {
      const res = await api<ApiResponse<UserUsage>>('/users/me/usage');
      usage.value = res.data;
      return res.data;
    } catch {
      return usage.value;
    } finally {
      isLoading.value = false;
    }
  }

  /** Clears cached usage state (e.g. on sign-out). */
  function clearUsage() {
    usage.value = null;
  }

  return {
    usage,
    isLoading,
    isPlaceLimitReached,
    fetchUsage,
    clearUsage,
  };
}
