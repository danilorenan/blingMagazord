import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { ApplicationError } from '../errors/application-error';
import { ApiErrorResponse } from '../types/api-response';
import { maskSensitiveData } from '../utils/mask-sensitive-data';
import { RequestWithId } from '../interceptors/request-id.middleware';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost;
    const context = host.switchToHttp();
    const request = context.getRequest<RequestWithId>();

    const statusCode = this.resolveStatusCode(exception);
    const responseBody: ApiErrorResponse = {
      success: false,
      error: {
        code: this.resolveErrorCode(exception),
        message: this.resolveMessage(exception),
        details: maskSensitiveData(this.resolveDetails(exception)),
      },
      meta: {
        requestId: request.requestId,
        timestamp: new Date().toISOString(),
      },
    };

    httpAdapter.reply(context.getResponse(), responseBody, statusCode);
  }

  private resolveStatusCode(exception: unknown): number {
    if (exception instanceof ApplicationError) {
      return exception.statusCode;
    }

    if (exception instanceof HttpException) {
      return exception.getStatus();
    }

    return HttpStatus.INTERNAL_SERVER_ERROR;
  }

  private resolveErrorCode(exception: unknown): string {
    if (exception instanceof ApplicationError) {
      return exception.code;
    }

    if (exception instanceof HttpException) {
      return exception.name.toUpperCase().replaceAll('EXCEPTION', 'ERROR');
    }

    return 'INTERNAL_ERROR';
  }

  private resolveMessage(exception: unknown): string {
    if (exception instanceof ApplicationError || exception instanceof HttpException) {
      return exception.message;
    }

    return 'Internal server error';
  }

  private resolveDetails(exception: unknown): unknown {
    if (exception instanceof ApplicationError) {
      return exception.details;
    }

    if (exception instanceof HttpException) {
      return exception.getResponse();
    }

    return undefined;
  }
}
