import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Global Next.js middleware 
 * This applies security headers and CORS policies to all responses
 */
export function middleware(request: NextRequest) {
  // Get response from the next middleware or the destination page
  const response = NextResponse.next();

  // Set security headers
  const securityHeaders = {
    // Prevent browsers from performing MIME type sniffing
    'X-Content-Type-Options': 'nosniff',
    
    // Only send the referrer header when navigating to same origin
    'Referrer-Policy': 'same-origin',
    
    // Prevent embedding in iframes on other domains
    'X-Frame-Options': 'SAMEORIGIN',
    
    // Strict Content Security Policy 
    // This is an example - adjust based on application needs
    'Content-Security-Policy': 
      "default-src 'self'; " +
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
      "style-src 'self' 'unsafe-inline'; " +
      "img-src 'self' data: blob:; " +
      "font-src 'self'; " +
      "connect-src 'self' wss: https:;",
    
    // Strict Transport Security - force HTTPS
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
    
    // Permissions policy - control browser features
    'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()'
  };

  // Apply security headers to all responses
  Object.entries(securityHeaders).forEach(([key, value]) => {
    response.headers.set(key, value);
  });

  // Handle CORS for API routes
  if (request.nextUrl.pathname.startsWith('/api')) {
    response.headers.set('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGINS || '*');
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    response.headers.set('Access-Control-Max-Age', '86400');

    // Handle preflight requests
    if (request.method === 'OPTIONS') {
      return new NextResponse(null, { 
        status: 204,
        headers: response.headers
      });
    }
  }

  return response;
}

/**
 * Specify which paths this middleware should run on
 * Here we're applying it to all paths except for static files and _next paths
 */
export const config = {
  matcher: [
    // Apply to all routes except for static files, Next.js internals, and public files
    '/((?!_next/static|_next/image|favicon.ico|public).*)'
  ],
};