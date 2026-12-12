import { type ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RATE_LIMIT_KEY,
  type RateLimitOptions,
  SKIP_RATE_LIMIT_KEY,
} from '../decorators/rate-limit.decorator.js';
import { RateLimitGuard } from './rate-limit.guard.js';

interface MockContextOptions {
  ip?: string;
  controllerName?: string;
  handlerName?: string;
}

function createHttpContext(options: MockContextOptions = {}) {
  const headers = new Map<string, string>();
  const request = {
    ip: options.ip ?? '127.0.0.1',
    socket: { remoteAddress: options.ip ?? '127.0.0.1' },
  };
  const response = {
    setHeader: vi.fn((key: string, value: string) => {
      headers.set(key, value);
    }),
  };

  const controllerClass = { name: options.controllerName ?? 'AuthController' };
  const handlerFn = { name: options.handlerName ?? 'login' };

  const context = {
    getType: () => 'http',
    getClass: () => controllerClass,
    getHandler: () => handlerFn,
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ExecutionContext;

  return { context, headers, response };
}

describe('RateLimitGuard', () => {
  const reflectorMock = {
    getAllAndOverride: vi.fn(),
  };

  let guard: RateLimitGuard;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T00:00:00.000Z'));
    reflectorMock.getAllAndOverride.mockReturnValue(undefined);
    guard = new RateLimitGuard(reflectorMock as unknown as Reflector);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows requests under the limit and sets rate-limit headers', () => {
    const { context, headers } = createHttpContext();

    expect(guard.canActivate(context)).toBe(true);
    expect(headers.get('X-RateLimit-Limit')).toBe('100');
    expect(headers.get('X-RateLimit-Remaining')).toBe('99');
    expect(headers.get('X-RateLimit-Reset')).toBeDefined();
  });

  it('blocks requests exceeding the custom route limit with 429 and Retry-After', () => {
    const customLimit: RateLimitOptions = { limit: 2, ttlMs: 60_000 };
    reflectorMock.getAllAndOverride.mockImplementation((key: string) =>
      key === RATE_LIMIT_KEY ? customLimit : undefined,
    );

    const { context, headers } = createHttpContext({ handlerName: 'register' });

    expect(guard.canActivate(context)).toBe(true);
    expect(headers.get('X-RateLimit-Remaining')).toBe('1');

    expect(guard.canActivate(context)).toBe(true);
    expect(headers.get('X-RateLimit-Remaining')).toBe('0');

    let caught: unknown;
    try {
      guard.canActivate(context);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(HttpException);
    expect((caught as HttpException).getStatus()).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );
    expect(headers.get('Retry-After')).toBe('60');
  });

  it('resets the counter after the time window expires', () => {
    const customLimit: RateLimitOptions = { limit: 1, ttlMs: 10_000 };
    reflectorMock.getAllAndOverride.mockImplementation((key: string) =>
      key === RATE_LIMIT_KEY ? customLimit : undefined,
    );

    const { context } = createHttpContext();

    expect(guard.canActivate(context)).toBe(true);
    expect(() => guard.canActivate(context)).toThrow(HttpException);

    vi.advanceTimersByTime(10_001);

    expect(guard.canActivate(context)).toBe(true);
  });

  it('isolates counters by client IP and handler', () => {
    const customLimit: RateLimitOptions = { limit: 1, ttlMs: 60_000 };
    reflectorMock.getAllAndOverride.mockImplementation((key: string) =>
      key === RATE_LIMIT_KEY ? customLimit : undefined,
    );

    const ip1Login = createHttpContext({ ip: '10.0.0.1', handlerName: 'login' });
    const ip2Login = createHttpContext({ ip: '10.0.0.2', handlerName: 'login' });
    const ip1Register = createHttpContext({
      ip: '10.0.0.1',
      handlerName: 'register',
    });

    expect(guard.canActivate(ip1Login.context)).toBe(true);
    expect(() => guard.canActivate(ip1Login.context)).toThrow(HttpException);

    expect(guard.canActivate(ip2Login.context)).toBe(true);
    expect(guard.canActivate(ip1Register.context)).toBe(true);
  });

  it('skips rate limiting when @SkipRateLimit is set', () => {
    reflectorMock.getAllAndOverride.mockImplementation((key: string) =>
      key === SKIP_RATE_LIMIT_KEY ? true : undefined,
    );

    const { context, response } = createHttpContext();

    expect(guard.canActivate(context)).toBe(true);
    expect(response.setHeader).not.toHaveBeenCalled();
  });
});
