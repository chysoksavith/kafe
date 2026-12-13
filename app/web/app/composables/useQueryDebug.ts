export interface QueryDebugEntry {
  id: number;
  method: string;
  path: string;
  status: number;
  queries: number;
  duplicates: number;
  dbMs: number;
  reqMs: number;
}

const MAX_ENTRIES = 25;

/** Tracks per-request API query metrics exposed by the dev query profiler. */
export function useQueryDebug() {
  const entries = useState<QueryDebugEntry[]>('kafe_dev_query_debug', () => []);
  const nextId = useState<number>('kafe_dev_query_debug_seq', () => 1);

  /** Records a completed API response's query profile headers. */
  function recordResponse(request: RequestInfo, method: string, response: Response): void {
    const rawQueries = response.headers.get('X-Debug-Queries');
    if (rawQueries === null) {
      return;
    }

    const rawUrl = typeof request === 'string' ? request : request.url;
    let path = rawUrl;
    try {
      const parsed = new URL(rawUrl, window.location.origin);
      path = `${parsed.pathname.replace(/^\/api\/v\d+/, '')}${parsed.search}`;
    } catch {
      // Keep raw URL fallback
    }

    const entry: QueryDebugEntry = {
      id: nextId.value++,
      method: method.toUpperCase(),
      path,
      status: response.status,
      queries: Number.parseInt(rawQueries, 10) || 0,
      duplicates: Number.parseInt(response.headers.get('X-Debug-Duplicate-Queries') ?? '0', 10) || 0,
      dbMs: Number.parseFloat(response.headers.get('X-Debug-Db-Ms') ?? '0') || 0,
      reqMs: Number.parseFloat(response.headers.get('X-Debug-Req-Ms') ?? '0') || 0,
    };

    entries.value = [entry, ...entries.value].slice(0, MAX_ENTRIES);
  }

  /** Clears recorded dev query entries. */
  function clear(): void {
    entries.value = [];
  }

  return {
    entries,
    recordResponse,
    clear,
  };
}
