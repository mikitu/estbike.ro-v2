import { ArgumentsHost, Catch, HttpException, HttpStatus, type ExceptionFilter } from '@nestjs/common';

type ErrorResponse = { status(code: number): { json(body: unknown): void } };

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<ErrorResponse>();
    if (error instanceof HttpException) {
      const statusCode = error.getStatus();
      const body = error.getResponse();
      response.status(statusCode).json(typeof body === 'string' ? { statusCode, message: body } : body);
      return;
    }
    // Express body-parsing errors can carry their original body. Only expose the status.
    const statusCode = error instanceof Error && 'status' in error && [400, 413, 415].includes(Number(error.status))
      ? Number(error.status) : HttpStatus.INTERNAL_SERVER_ERROR;
    const messages: Record<number, string> = {
      400: 'Malformed request', 413: 'Payload too large', 415: 'Unsupported media type', 500: 'Internal server error',
    };
    response.status(statusCode).json({ statusCode, message: messages[statusCode] });
  }
}
