import {
  buildPaginationMeta,
  sendError,
  sendList,
  sendPaginatedResponse,
  sendResponse,
  sendSuccess,
} from './api-response.js';

describe('api-response utils', () => {
  it('sendSuccess and sendResponse wrap data with success and message', () => {
    const expected = {
      success: true,
      message: 'Created',
      data: { id: '1' },
    };

    expect(sendSuccess({ id: '1' }, 'Created')).toEqual(expected);
    expect(sendResponse({ id: '1' }, 'Created')).toEqual(expected);
  });

  it('buildPaginationMeta computes pages and navigation flags', () => {
    expect(buildPaginationMeta(45, 2, 20)).toEqual({
      page: 2,
      limit: 20,
      total: 45,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true,
    });
  });

  it('sendList and sendPaginatedResponse return data array with meta', () => {
    const expected = {
      success: true,
      message: 'Listed',
      data: ['a', 'b'],
      meta: {
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    };

    expect(sendList(['a', 'b'], 2, 1, 10, 'Listed')).toEqual(expected);
    expect(sendPaginatedResponse(['a', 'b'], 2, 1, 10, 'Listed')).toEqual(expected);
  });

  it('sendError returns standard error envelope with optional errors', () => {
    expect(sendError('Not found')).toEqual({
      success: false,
      message: 'Not found',
      data: null,
    });

    expect(sendError('Validation failed', ['email must be an email'])).toEqual({
      success: false,
      message: 'Validation failed',
      data: null,
      errors: ['email must be an email'],
    });
  });
});
