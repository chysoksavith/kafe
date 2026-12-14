import type { ApiResponse } from '~/types/auth';

export interface PublicSettings {
  planModeEnabled: boolean;
}

const SETTINGS_CACHE_TTL_MS = 5 * 60 * 1000;
let inFlightSettingsFetch: Promise<PublicSettings> | null = null;

/** Manages public application feature flags with TTL caching. */
export function useSettings() {
  const api = useApi();

  const settings = useState<PublicSettings>('kafe_public_settings', () => ({
    planModeEnabled: true,
  }));
  const fetchedAt = useState<number | null>('kafe_public_settings_fetched_at', () => null);
  const loading = ref(false);

  const planModeEnabled = computed(() => settings.value.planModeEnabled);

  /** Fetches public settings from the API with a 5-minute TTL cache. */
  async function fetchSettings(force = false): Promise<PublicSettings> {
    if (
      !force &&
      fetchedAt.value !== null &&
      Date.now() - fetchedAt.value < SETTINGS_CACHE_TTL_MS
    ) {
      return settings.value;
    }

    if (inFlightSettingsFetch && !force) {
      return inFlightSettingsFetch;
    }

    loading.value = true;
    inFlightSettingsFetch = (async () => {
      try {
        const res = await api<ApiResponse<PublicSettings>>('/settings/public');
        settings.value = res.data;
        fetchedAt.value = Date.now();
        return res.data;
      } catch {
        return settings.value;
      } finally {
        loading.value = false;
        inFlightSettingsFetch = null;
      }
    })();

    return inFlightSettingsFetch;
  }

  /** Updates application feature settings (admin) and refreshes local state. */
  async function updateSettings(patch: Partial<PublicSettings>): Promise<PublicSettings> {
    const res = await api<ApiResponse<PublicSettings>>('/settings', {
      method: 'PATCH',
      body: patch,
    });
    settings.value = res.data;
    fetchedAt.value = Date.now();
    return res.data;
  }

  return {
    settings,
    planModeEnabled,
    loading,
    fetchSettings,
    updateSettings,
  };
}
