import type { ApiResponse } from '~/types/auth';
import type { CategoryItem } from '~/types/map';

const CATEGORY_CLIENT_TTL_MS = 5 * 60 * 1000;
let inFlightCategoriesFetch: Promise<void> | null = null;
let inFlightIncludeInactive = false;

/** Loads and manages dynamic map categories with localized EN/Khmer labels. */
export function useCategories() {
  const api = useApi();
  const { locale } = useI18n();

  const categories = useState<CategoryItem[]>('kafe_categories', () => []);
  const cacheMeta = useState<{ fetchedAt: number; includeInactive: boolean } | null>(
    'kafe_categories_meta',
    () => null,
  );
  const loading = ref(false);

  const defaultCategory = computed<CategoryItem | null>(
    () =>
      categories.value.find((c) => c.isDefault && c.isActive) ??
      categories.value.find((c) => c.isActive) ??
      null,
  );

  /** Fetches categories with client-side TTL caching and request deduplication. */
  async function loadCategories(includeInactive = false, force = false) {
    const isCacheFresh =
      !force &&
      !includeInactive &&
      cacheMeta.value !== null &&
      !cacheMeta.value.includeInactive &&
      categories.value.length > 0 &&
      Date.now() - cacheMeta.value.fetchedAt < CATEGORY_CLIENT_TTL_MS;

    if (isCacheFresh) {
      return;
    }

    if (inFlightCategoriesFetch && inFlightIncludeInactive === includeInactive) {
      return inFlightCategoriesFetch;
    }

    loading.value = true;
    inFlightIncludeInactive = includeInactive;
    inFlightCategoriesFetch = (async () => {
      try {
        const res = await api<ApiResponse<CategoryItem[]>>('/categories', {
          query: includeInactive ? { includeInactive: 'true' } : undefined,
        });
        categories.value = res.data;
        cacheMeta.value = { fetchedAt: Date.now(), includeInactive };
      } catch {
        // Keep existing categories if network fails
      } finally {
        loading.value = false;
        inFlightCategoriesFetch = null;
      }
    })();

    return inFlightCategoriesFetch;
  }

const ICON_ALIASES: Record<string, string> = {
  coffee: 'fa-solid fa-mug-hot',
  cake: 'fa-solid fa-cake-candles',
};

/** Returns the localized display label for a category based on the active locale. */
  function getCategoryLabel(category: Pick<CategoryItem, 'nameEn' | 'nameKm'>): string {
    return locale.value === 'km' ? category.nameKm : category.nameEn;
  }

  /** Normalizes a stored icon string into a Font Awesome class list. */
  function getCategoryIconClass(icon?: string | null): string | null {
    const raw = icon?.trim();
    if (!raw) {
      return null;
    }
    if (ICON_ALIASES[raw]) {
      return ICON_ALIASES[raw];
    }
    if (/^fa-(solid|regular|brands)\s+/.test(raw)) {
      return raw;
    }
    if (raw.startsWith('fa-')) {
      return `fa-solid ${raw}`;
    }
    return `fa-solid fa-${raw}`;
  }

  return {
    categories,
    defaultCategory,
    loading,
    loadCategories,
    getCategoryLabel,
    getCategoryIconClass,
  };
}
