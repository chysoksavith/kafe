/** Returns an API fetch client that automatically attaches the auth cookie token. */
export const useApi = () => {
  const config = useRuntimeConfig();
  const token = useCookie<string | null>('kafe_token');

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
  });
};
