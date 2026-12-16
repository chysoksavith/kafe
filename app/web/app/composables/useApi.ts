/** Returns an API fetch client that attaches auth tokens and notifies on rate limits. */
export const useApi = () => {
  const config = useRuntimeConfig();
  const token = useCookie<string | null>('kafe_token');
  const toast = useToast();
  const { t } = useI18n();
  const queryDebug = import.meta.dev && config.public.queryDebug ? useQueryDebug() : null;

  return $fetch.create({
    baseURL: config.public.apiBase,
    onRequest({ options }) {
      if (!token.value) {
        return;
      }
      const headers = new Headers(options.headers);
      headers.set('Authorization', `Bearer ${token.value}`);
      options.headers = headers;
    },
    onResponse({ request, options, response }) {
      if (import.meta.dev && import.meta.client && queryDebug) {
        queryDebug.recordResponse(request, options.method ?? 'GET', response);
      }
    },
    onResponseError({ response }) {
      if (!import.meta.client || response.status !== 429) {
        return;
      }

      const retryAfterRaw = response.headers.get('Retry-After');
      const retryAfterSeconds = retryAfterRaw ? Number.parseInt(retryAfterRaw, 10) : NaN;
      const message =
        Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
          ? t('common.rateLimitedWithRetry', { seconds: retryAfterSeconds })
          : t('common.rateLimited');

      toast.warning(message, 5000);
    },
  });
};
