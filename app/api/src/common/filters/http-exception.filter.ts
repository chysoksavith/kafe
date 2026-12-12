import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Optional,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ErrorLogsService } from '../../modules/error-logs/error-logs.service.js';
import { sendError } from '../utils/api-response.js';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(
    @Optional() private readonly errorLogsService?: ErrorLogsService,
  ) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errors: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();

      if (typeof body === 'string') {
        message = body;
      } else if (typeof body === 'object' && body !== null) {
        const record = body as Record<string, unknown>;
        if (Array.isArray(record.message)) {
          message = 'Validation failed';
          errors = record.message;
        } else if (typeof record.message === 'string') {
          message = record.message;
        }
      }
    } else if (exception instanceof Error) {
      message = exception.message || message;
    }

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR && this.errorLogsService) {
      const user = (request as { user?: { sub?: string } }).user;
      void this.errorLogsService
        .recordError({
          source: 'API',
          level: 'ERROR',
          statusCode: status,
          method: request.method,
          path: request.originalUrl ?? request.url,
          message,
          stack: exception instanceof Error ? exception.stack : undefined,
          userId: user?.sub,
        })
        .catch(() => undefined);
    }

    response.status(status).json(sendError(message, errors));
  }
}
