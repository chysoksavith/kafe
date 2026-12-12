import type { ApiResponse } from '~/types/auth';
import type { CategoryItem } from '~/types/map';

/** Loads and manages dynamic map categories with localized EN/Khmer labels. */
export function useCategories() {
  const api = useApi();
  const { locale } = useI18n();

  const categories = useState<CategoryItem[]>('kafe_categories', () => []);
  const loading = ref(false);

  const defaultCategory = computed<CategoryItem | null>(
    () =>
      categories.value.find((c) => c.isDefault && c.isActive) ??
      categories.value.find((c) => c.isActive) ??
      null,
  );

  /** Fetches categories from the API; includes inactive categories when requested. */
  async function loadCategories(includeInactive = false) {
    loading.value = true;
    try {
      const res = await api<ApiResponse<CategoryItem[]>>('/categories', {
        query: includeInactive ? { includeInactive: 'true' } : undefined,
      });
      categories.value = res.data;
    } catch {
      // Keep existing categories if network fails
    } finally {
      loading.value = false;
    }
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
