import { afterEach, describe, expect, it } from 'vitest';
import { isQueryProfilerEnabled, summarizeQueryProfile } from './query-profiler.js';

describe('summarizeQueryProfile', () => {
  it('computes total queries, duplicate count, and total DB duration', () => {
    const summary = summarizeQueryProfile([
      { sql: 'SELECT * FROM "Place" WHERE id = $1', durationMs: 4.2 },
      { sql: 'SELECT * FROM "Category"', durationMs: 2.1 },
      { sql: 'SELECT * FROM "Place" WHERE id = $1', durationMs: 3.7 },
    ]);

    expect(summary.totalQueries).toBe(3);
    expect(summary.duplicateQueries).toBe(1);
    expect(summary.totalDbMs).toBe(10);
    expect(summary.duplicates).toEqual([
      { sql: 'SELECT * FROM "Place" WHERE id = $1', count: 2 },
    ]);
  });

  it('returns zero duplicates when all queries are unique', () => {
    const summary = summarizeQueryProfile([
      { sql: 'SELECT 1', durationMs: 1.5 },
      { sql: 'SELECT 2', durationMs: 2.5 },
    ]);

    expect(summary.totalQueries).toBe(2);
    expect(summary.duplicateQueries).toBe(0);
    expect(summary.duplicates).toEqual([]);
  });
});

describe('isQueryProfilerEnabled', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalFlag = process.env.ENABLE_QUERY_PROFILER;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalFlag === undefined) {
      delete process.env.ENABLE_QUERY_PROFILER;
    } else {
      process.env.ENABLE_QUERY_PROFILER = originalFlag;
    }
  });

  it('respects ENABLE_QUERY_PROFILER=false in development and always disables in production/test', () => {
    process.env.NODE_ENV = 'development';
    process.env.ENABLE_QUERY_PROFILER = 'true';
    expect(isQueryProfilerEnabled()).toBe(true);

    process.env.ENABLE_QUERY_PROFILER = 'false';
    expect(isQueryProfilerEnabled()).toBe(false);

    process.env.NODE_ENV = 'production';
    process.env.ENABLE_QUERY_PROFILER = 'true';
    expect(isQueryProfilerEnabled()).toBe(false);
  });
});
