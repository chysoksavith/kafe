<script setup lang="ts">
import type { ApiResponse, PlanSummary } from '~/types/auth';

const api = useApi();
const { token, user, isAdmin, fetchMe, logout } = useAuth();
const { usage, isPlaceLimitReached, fetchUsage, clearUsage } = useUsage();
const { planModeEnabled, fetchSettings } = useSettings();
const toast = useToast();
const { t } = useI18n();

const plans = ref<PlanSummary[]>([]);
const selectedUpgradePlan = ref<PlanSummary | null>(null);

const initials = computed(() => {
  const name = user.value?.name?.trim() || user.value?.email || 'U';
  return name.slice(0, 2).toUpperCase();
});

/** Formats plan price in cents into a human-readable monthly label. */
function formatPlanPrice(priceCents = 0): string {
  if (priceCents <= 0) {
    return t('admin.planFree');
  }
  const formatted = `$${(priceCents / 100).toFixed(priceCents % 100 === 0 ? 0 : 2)}`;
  return t('admin.planPerMonth', { price: formatted });
}

/** Loads active pricing plans for comparison. */
async function loadPlans() {
  try {
    const res = await api<ApiResponse<PlanSummary[]>>('/plans');
    plans.value = res.data;
  } catch {
    // Keep profile usable even if plans fail to load
  }
}

onMounted(async () => {
  if (!token.value) {
    await navigateTo('/login');
    return;
  }
  if (!user.value) {
    await fetchMe();
  }
  if (!user.value) {
    await navigateTo('/login');
    return;
  }
  await Promise.all([fetchUsage(), fetchSettings(), loadPlans()]);
});

/** Signs out and redirects to the login page. */
async function handleLogout() {
  clearUsage();
  logout();
  toast.info(t('auth.signedOut'));
  await navigateTo('/login');
}
</script>

<template>
  <div class="h-screen overflow-y-auto bg-base-200/70 flex flex-col">
    <!-- Top Header -->
    <header class="navbar h-16 min-h-16 bg-base-100 border-b border-base-300 px-4 lg:px-6 sticky top-0 z-20">
      <div class="flex-1 flex items-center gap-2.5">
        <NuxtLink to="/" class="flex items-center gap-2.5">
          <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-base-200/70 p-1">
            <img src="/images/favicon.ico" :alt="t('brand.name')" class="h-full w-full rounded-md object-contain" />
          </span>
          <span class="font-bold text-base-content">{{ t('brand.name') }}</span>
        </NuxtLink>
      </div>

      <div class="flex-none flex items-center gap-2">
        <UiLanguageSwitcher />
        <UiButton to="/" variant="ghost" size="sm">
          <i class="fa-solid fa-map-location-dot text-xs" />
          <span class="hidden sm:inline">{{ t('common.backToMap') }}</span>
        </UiButton>
        <UiButton v-if="isAdmin" to="/admin" variant="outline" size="sm">
          <i class="fa-solid fa-gauge-high text-xs" />
          <span class="hidden sm:inline">{{ t('auth.admin') }}</span>
        </UiButton>
        <AuthUserMenu />
      </div>
    </header>

    <!-- Main Profile Content -->
    <main class="flex-1 px-4 py-8 lg:py-12">
      <div class="max-w-3xl mx-auto flex flex-col gap-6">
        <div>
          <h1 class="text-2xl font-bold text-base-content">{{ t('auth.profile') }}</h1>
          <p class="text-sm text-base-content/65 mt-0.5">
            {{ t('auth.profileSubtitle') }}
          </p>
        </div>

        <section
          v-if="user"
          class="bg-base-100 rounded-2xl border border-base-300/80 shadow-xs overflow-hidden"
        >
          <!-- Profile Identity Banner -->
          <div class="p-6 flex items-center gap-4 border-b border-base-200 bg-base-200/30">
            <div class="avatar placeholder shrink-0">
              <div v-if="user.avatarUrl" class="w-16 rounded-full ring-2 ring-base-300">
                <img :src="user.avatarUrl" :alt="user.name" />
              </div>
              <div
                v-else
                class="w-16 rounded-full bg-primary text-primary-content text-xl font-bold flex items-center justify-center"
              >
                <span>{{ initials }}</span>
              </div>
            </div>

            <div class="min-w-0">
              <h2 class="text-xl font-bold text-base-content truncate">{{ user.name }}</h2>
              <p class="text-sm text-base-content/65 truncate">{{ user.email }}</p>
            </div>
          </div>

          <!-- Account Details List -->
          <dl class="divide-y divide-base-200 px-6">
            <div class="py-4 flex items-center justify-between gap-4">
              <dt class="text-sm text-base-content/65">{{ t('auth.fullName') }}</dt>
              <dd class="text-sm font-medium text-base-content">{{ user.name }}</dd>
            </div>

            <div class="py-4 flex items-center justify-between gap-4">
              <dt class="text-sm text-base-content/65">{{ t('auth.emailAddress') }}</dt>
              <dd class="text-sm font-medium text-base-content">{{ user.email }}</dd>
            </div>

            <div v-if="usage" class="py-4 flex flex-col gap-2">
              <div class="flex items-center justify-between gap-4">
                <dt class="text-sm text-base-content/65">{{ t('place.quota.title') }}</dt>
                <dd class="flex items-center gap-2 text-sm font-medium text-base-content">
                  <span
                    v-if="planModeEnabled"
                    class="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary"
                  >
                    {{ t('place.quota.planLabel', { plan: usage.plan.name }) }}
                  </span>
                  <span class="tabular-nums">
                    {{
                      usage.maxPlaces === null
                        ? t('place.quota.unlimited', { used: usage.usedPlaces })
                        : t('place.quota.usedOfMax', { used: usage.usedPlaces, max: usage.maxPlaces })
                    }}
                  </span>
                </dd>
              </div>
              <progress
                v-if="usage.maxPlaces !== null"
                class="progress w-full"
                :class="isPlaceLimitReached ? 'progress-warning' : 'progress-primary'"
                :value="usage.usedPlaces"
                :max="usage.maxPlaces"
              />
              <p
                v-if="isPlaceLimitReached && usage.maxPlaces !== null"
                class="rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning-content"
              >
                {{ t('place.quota.limitNotice', { limit: usage.maxPlaces, plan: usage.plan.name }) }}
              </p>
            </div>
          </dl>

          <!-- Footer Actions -->
          <div class="px-6 py-4 bg-base-200/30 border-t border-base-200 flex items-center justify-between gap-3">
            <UiButton to="/" variant="ghost" size="sm">
              <i class="fa-solid fa-arrow-left text-xs" />
              <span>{{ t('common.backToMap') }}</span>
            </UiButton>
            <UiButton variant="error" outline size="sm" @click="handleLogout">
              <i class="fa-solid fa-right-from-bracket text-xs" />
              <span>{{ t('auth.signOut') }}</span>
            </UiButton>
          </div>
        </section>

        <!-- Plan Comparison & Upgrade -->
        <section
          v-if="user && planModeEnabled && plans.length > 0"
          class="bg-base-100 rounded-2xl border border-base-300/80 shadow-xs p-6 space-y-4"
        >
          <div>
            <h2 class="text-lg font-bold text-base-content">{{ t('profile.plansTitle') }}</h2>
            <p class="text-sm text-base-content/65 mt-0.5">{{ t('profile.plansSubtitle') }}</p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div
              v-for="plan in plans"
              :key="plan.id"
              class="rounded-2xl border p-4 flex flex-col justify-between gap-4 transition"
              :class="
                usage?.plan.slug === plan.slug
                  ? 'border-primary bg-primary/5 shadow-xs'
                  : 'border-base-300/80 bg-base-100'
              "
            >
              <div class="space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <h3 class="font-bold text-base-content">{{ plan.name }}</h3>
                  <span
                    v-if="usage?.plan.slug === plan.slug"
                    class="badge badge-xs badge-primary"
                  >
                    {{ t('profile.currentPlan') }}
                  </span>
                </div>

                <p class="text-2xl font-bold text-base-content tabular-nums">
                  {{ formatPlanPrice(plan.priceCents ?? 0) }}
                </p>

                <ul class="space-y-1.5 text-xs text-base-content/75">
                  <li class="flex items-center gap-2">
                    <i class="fa-solid fa-location-dot text-primary w-3.5 text-center" />
                    <span>
                      {{
                        plan.maxPlaces === null
                          ? t('profile.unlimitedPlaces')
                          : t('profile.placesLimit', { count: plan.maxPlaces })
                      }}
                    </span>
                  </li>
                  <li class="flex items-center gap-2">
                    <i class="fa-solid fa-images text-primary w-3.5 text-center" />
                    <span>{{ t('profile.photosPerPlace', { count: plan.maxAttachmentsPerPlace }) }}</span>
                  </li>
                </ul>
              </div>

              <UiButton
                v-if="usage?.plan.slug !== plan.slug"
                variant="primary"
                outline
                size="sm"
                class="w-full"
                @click="selectedUpgradePlan = plan"
              >
                {{ t('profile.upgradePlan') }}
              </UiButton>
              <UiButton
                v-else
                variant="ghost"
                size="sm"
                class="w-full"
                disabled
              >
                {{ t('profile.currentPlan') }}
              </UiButton>
            </div>
          </div>
        </section>
      </div>
    </main>

    <!-- Upgrade / Payment Provider Placeholder Modal -->
    <dialog class="modal" :class="{ 'modal-open': selectedUpgradePlan !== null }">
      <div v-if="selectedUpgradePlan" class="modal-box max-w-md space-y-4">
        <div class="flex items-center gap-2.5">
          <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <i class="fa-solid fa-credit-card text-sm" />
          </span>
          <h3 class="text-lg font-bold text-base-content">{{ t('profile.paymentModalTitle') }}</h3>
        </div>

        <p class="text-sm text-base-content/80 leading-relaxed">
          {{
            t('profile.paymentModalBody', {
              plan: selectedUpgradePlan.name,
              price: formatPlanPrice(selectedUpgradePlan.priceCents ?? 0),
            })
          }}
        </p>

        <p class="rounded-xl border border-base-300 bg-base-200/50 px-3 py-2.5 text-xs text-base-content/75">
          {{ t('profile.paymentProviderNote', { email: user?.email ?? '' }) }}
        </p>

        <div class="modal-action">
          <UiButton type="button" variant="primary" @click="selectedUpgradePlan = null">
            {{ t('common.close') }}
          </UiButton>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop" @click="selectedUpgradePlan = null">
        <button type="button">{{ t('common.close') }}</button>
      </form>
    </dialog>
  </div>
</template>
