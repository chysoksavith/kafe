import type { ApiResponse } from '~/types/auth';

export interface SearchHistoryItem {
  id: string;
  query: string;
  updatedAt: string;
}

const LOCAL_STORAGE_KEY = 'kafe_recent_searches';
const MAX_HISTORY_ITEMS = 10;

/** Manages user search history synced to DB when signed in, with localStorage fallback for guests. */
export function useSearchHistory() {
  const api = useApi();
  const { user } = useAuth();

  const history = useState<SearchHistoryItem[]>('kafe_search_history', () => []);
  const loadedForUserId = useState<string | null>('kafe_search_history_user', () => null);

  /** Reads guest search history from localStorage. */
  function readLocalHistory(): SearchHistoryItem[] {
    if (!import.meta.client) {
      return [];
    }
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as SearchHistoryItem[]) : [];
      return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY_ITEMS) : [];
    } catch {
      return [];
    }
  }

  /** Persists guest search history to localStorage. */
  function writeLocalHistory(items: SearchHistoryItem[]): void {
    if (!import.meta.client) {
      return;
    }
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS)));
    } catch {
      // Ignore storage quota errors
    }
  }

  /** Loads recent searches from the API (authenticated) or localStorage (guest). */
  async function loadHistory(force = false): Promise<void> {
    const currentUserId = user.value?.id ?? 'guest';
    if (!force && loadedForUserId.value === currentUserId) {
      return;
    }

    if (!user.value) {
      history.value = readLocalHistory();
      loadedForUserId.value = 'guest';
      return;
    }

    try {
      const res = await api<ApiResponse<SearchHistoryItem[]>>('/search-history');
      history.value = res.data;
      loadedForUserId.value = currentUserId;
    } catch {
      // Keep existing list on network error
    }
  }

  /** Records or bumps a search query in history. */
  async function recordSearch(rawQuery: string): Promise<void> {
    const query = rawQuery.trim();
    if (!query) {
      return;
    }

    const tempId = `local-${Date.now()}`;
    const optimistic: SearchHistoryItem = {
      id: tempId,
      query,
      updatedAt: new Date().toISOString(),
    };
    history.value = [
      optimistic,
      ...history.value.filter((item) => item.query.toLowerCase() !== query.toLowerCase()),
    ].slice(0, MAX_HISTORY_ITEMS);

    if (!user.value) {
      writeLocalHistory(history.value);
      return;
    }

    try {
      const res = await api<ApiResponse<SearchHistoryItem>>('/search-history', {
        method: 'POST',
        body: { query },
      });
      history.value = [
        res.data,
        ...history.value.filter(
          (item) => item.id !== tempId && item.query.toLowerCase() !== res.data.query.toLowerCase(),
        ),
      ].slice(0, MAX_HISTORY_ITEMS);
    } catch {
      // Keep optimistic state if network fails
    }
  }

  /** Removes a single search history entry. */
  async function removeHistoryItem(id: string): Promise<void> {
    history.value = history.value.filter((item) => item.id !== id);

    if (!user.value) {
      writeLocalHistory(history.value);
      return;
    }

    try {
      await api(`/search-history/${id}`, { method: 'DELETE' });
    } catch {
      // Ignore network errors on delete
    }
  }

  /** Clears all search history entries. */
  async function clearHistory(): Promise<void> {
    history.value = [];

    if (!user.value) {
      if (import.meta.client) {
        window.localStorage.removeItem(LOCAL_STORAGE_KEY);
      }
      return;
    }

    try {
      await api('/search-history', { method: 'DELETE' });
    } catch {
      // Ignore network errors on clear
    }
  }

  return {
    history,
    loadHistory,
    recordSearch,
    removeHistoryItem,
    clearHistory,
  };
}
