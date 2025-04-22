export class ApiError extends Error {
  statusCode: number;
  message: string;
  details?: string;

  constructor(statusCode: number, message: string, details?: string) {
    super(message);
    this.statusCode = statusCode;
    this.message = message;
    this.details = details;
    this.name = 'ApiError';
  }
}

export function errorHandler(err: any, req: any, res: any, next: any) {
  console.error('Sentiment Service Error:', err);
  
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      error: {
        message: err.message,
        details: err.details
      }
    });
  }
  
  res.status(500).json({
    error: {
      message: 'Internal Server Error',
      details: process.env.NODE_ENV === 'development' ? err.message : undefined
    }
  });
}
