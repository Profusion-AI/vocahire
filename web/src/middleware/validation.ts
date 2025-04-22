import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthenticatedRequest } from './auth';

/**
 * Validation result interface
 */
export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  error?: NextResponse;
}

/**
 * Validation options
 */
export interface ValidationOptions {
  source?: 'body' | 'query' | 'params';
  stripUnknown?: boolean;
}

/**
 * Default validation options
 */
const defaultOptions: ValidationOptions = {
  source: 'body',
  stripUnknown: true
};

/**
 * Validates request data against a Zod schema
 * @param req The request to validate
 * @param schema The Zod schema to validate against
 * @param options Validation options
 * @returns ValidationResult containing the parsed data or error
 */
export async function validateRequest<T>(
  req: NextRequest,
  schema: z.ZodType<T>,
  options: ValidationOptions = defaultOptions
): Promise<ValidationResult<T>> {
  try {
    const mergedOptions = { ...defaultOptions, ...options };
<<<<<<< HEAD
    let dataToValidate: any;
=======
    let dataToValidate: unknown;
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

    // Extract data based on source
    switch (mergedOptions.source) {
      case 'body':
        // For JSON body, parse the request
        try {
          dataToValidate = await req.json();
<<<<<<< HEAD
        } catch (error) {
=======
        } catch {
          // intentionally ignore error variable to avoid unused var lint
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
          return {
            success: false,
            error: NextResponse.json(
              { message: 'Invalid JSON in request body' },
              { status: 400 }
            )
          };
        }
        break;

      case 'query':
        // For query parameters, use URL search params
        const url = new URL(req.url);
        dataToValidate = Object.fromEntries(url.searchParams.entries());
        break;

      case 'params':
        // For URL parameters - this would typically be handled by the route handler
        // Here for completeness, but likely to be used differently
        dataToValidate = {}; // This would come from context or route params
        break;

      default:
        dataToValidate = await req.json();
    }

    // Validate against schema
    const parseResult = schema.safeParse(dataToValidate);

    if (!parseResult.success) {
      // Format error messages
      const formattedErrors = parseResult.error.format();
      
      return {
        success: false,
        error: NextResponse.json(
          { 
            message: 'Validation failed',
            errors: formattedErrors
          },
          { status: 400 }
        )
      };
    }

    // Return successful validation result
    return {
      success: true,
      data: parseResult.data
    };
<<<<<<< HEAD
  } catch (error: any) {
    console.error('Validation error:', error.message);
=======
  } catch (error) {
    console.error('Validation error:', (error as Error).message);
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
    
    return {
      success: false,
      error: NextResponse.json(
        { message: 'Error validating request' },
        { status: 500 }
      )
    };
  }
}

/**
 * Higher-order function to add validation to a route handler
 * @param schema The Zod schema to validate against
 * @param options Validation options
 * @returns A handler wrapper that validates the request
 */
export function withValidation<T>(
  schema: z.ZodType<T>,
  options: ValidationOptions = defaultOptions
) {
<<<<<<< HEAD
  return function(handler: (req: NextRequest, data: T, ...args: any[]) => Promise<NextResponse>) {
    return async function(req: NextRequest, ...args: any[]): Promise<NextResponse> {
=======
  return function(handler: (req: NextRequest, data: T, ...args: unknown[]) => Promise<NextResponse>) {
    /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
    return async function(req: NextRequest, ...args: unknown[]): Promise<NextResponse> {
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      // Validate the request
      const validationResult = await validateRequest(req, schema, options);
      
      if (!validationResult.success) {
        return validationResult.error as NextResponse;
      }
      
      // Execute the original handler with validated data
      return handler(req, validationResult.data as T, ...args);
    };
  };
}

/**
 * Higher-order function to add validation to an authenticated route handler
 * @param schema The Zod schema to validate against
 * @param options Validation options
 * @returns A handler wrapper that validates the request
 */
export function withAuthValidation<T>(
  schema: z.ZodType<T>,
  options: ValidationOptions = defaultOptions
) {
<<<<<<< HEAD
  return function(handler: (req: AuthenticatedRequest, data: T, ...args: any[]) => Promise<NextResponse>) {
    return async function(req: AuthenticatedRequest, ...args: any[]): Promise<NextResponse> {
=======
  return function(handler: (req: AuthenticatedRequest, data: T, ...args: unknown[]) => Promise<NextResponse>) {
    /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
    return async function(req: AuthenticatedRequest, ...args: unknown[]): Promise<NextResponse> {
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      // Validate the request
      const validationResult = await validateRequest(req, schema, options);
      
      if (!validationResult.success) {
        return validationResult.error as NextResponse;
      }
      
      // Execute the original handler with validated data
      return handler(req, validationResult.data as T, ...args);
    };
  };
}

/**
 * Common validation schemas for reuse across API routes
 */
export const ValidationSchemas = {
  // File upload request schema
  fileUpload: z.object({
    fileType: z.string().min(1, "File type is required"),
    fileSize: z.number().positive("File size must be positive"),
    fileName: z.string().min(1, "File name is required")
  }),

  // File metadata schema
  fileMetadata: z.object({
    filename: z.string().min(1, "Filename is required"),
    original_filename: z.string().min(1, "Original filename is required"),
    file_size: z.number().positive("File size must be positive"),
    file_type: z.string().min(1, "File type is required"),
    file_path: z.string().min(1, "File path is required"),
    tags: z.array(z.string()).optional()
  }),

  // User profile schema
  userProfile: z.object({
    name: z.string().optional(),
    bio: z.string().optional(),
    job_title: z.string().optional(),
    company: z.string().optional(), 
    industry: z.string().optional(),
    years_experience: z.number().nonnegative().optional(),
    interview_goals: z.string().optional(),
    profile_complete: z.boolean().optional()
  }).strict(),

  // ID parameter schema
  idParam: z.object({
    id: z.string().uuid("Invalid ID format")
  }),

  // Pagination parameters
  pagination: z.object({
    page: z.string().regex(/^\d+$/).transform(Number).optional(),
    limit: z.string().regex(/^\d+$/).transform(Number).optional(),
    sort: z.string().optional()
  })
};