/**
 * API Security Middleware Checker Utility
 * 
 * This script analyzes API routes to ensure they consistently
 * apply security middleware according to best practices.
 * 
 * Usage:
 * 1. Run: npx ts-node src/scripts/security-checker.ts
 * 2. Review the output to identify any routes missing security measures
 */

import fs from 'fs';
import path from 'path';
<<<<<<< HEAD
import { parse } from '@typescript-eslint/typescript-estree';
=======
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

// API routes directory
const API_DIR = path.join(process.cwd(), 'src/app/api');

// Security middleware to check for
const SECURITY_MIDDLEWARE = [
  'withAuth',           // Authentication
  'withRateLimit',      // Rate limiting
  'withValidation',     // Input validation
  'withAuthValidation', // Input validation with auth
  'withResourceOwnership' // Resource authorization
];

// Routes that might be exempt from certain security requirements
const EXEMPT_ROUTES = [
  '/api/auth/[...nextauth]', // NextAuth.js handles its own security
];

interface RouteSecurityReport {
  path: string;
  relativePath: string;
  securityMiddleware: string[];
  missing: string[];
  secure: boolean;
  recommendations: string[];
}

/**
 * Check if a file contains API route handlers (GET, POST, PUT, etc.)
 */
function isApiRouteFile(filePath: string): boolean {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    return /export\s+(const|let|var)\s+(GET|POST|PUT|PATCH|DELETE)\s*=/i.test(content);
  } catch (error) {
    console.error(`Error reading file ${filePath}:`, error);
    return false;
  }
}

/**
 * Find all API route files in the project
 */
function findApiRoutes(dir: string, routes: string[] = []): string[] {
  const files = fs.readdirSync(dir);
  
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    
    if (stat.isDirectory()) {
      findApiRoutes(filePath, routes);
    } else if (
      stat.isFile() && 
      (file === 'route.ts' || file === 'route.js' || file.endsWith('.api.ts') || file.endsWith('.api.js'))
    ) {
      routes.push(filePath);
    }
  }
  
  return routes;
}

/**
 * Analyze a route file to check for security middleware
 */
function analyzeRouteFile(filePath: string): RouteSecurityReport {
  const relativePath = filePath.replace(process.cwd(), '');
  const apiPath = relativePath
    .replace(/src\/app/, '')
    .replace(/\/route\.(ts|js)$/, '')
    .replace(/\[([^\]]+)\]/g, ':$1');
  
  const report: RouteSecurityReport = {
    path: filePath,
    relativePath: apiPath,
    securityMiddleware: [],
    missing: [],
    secure: false,
    recommendations: []
  };
  
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    
    // Check which middleware is used
    for (const middleware of SECURITY_MIDDLEWARE) {
      if (content.includes(middleware)) {
        report.securityMiddleware.push(middleware);
      } else {
        report.missing.push(middleware);
      }
    }
    
    // Check for HTTP methods
    const httpMethods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].filter(method => 
      new RegExp(`export\\s+(const|let|var)\\s+${method}\\s*=`, 'i').test(content)
    );
    
    // Check if the route is exempt
    const isExempt = EXEMPT_ROUTES.some(route => apiPath.includes(route));
    
    // Route is secure if it's exempt or if it has at least authentication and one other security measure
    report.secure = isExempt || (
      report.securityMiddleware.includes('withAuth') && 
      report.securityMiddleware.length >= 2
    );
    
    // Generate recommendations
    if (!isExempt) {
      if (!report.securityMiddleware.includes('withAuth')) {
        report.recommendations.push('Add authentication with withAuth middleware');
      }
      
      if (!report.securityMiddleware.some(m => m.includes('Validation'))) {
        report.recommendations.push('Add input validation with withValidation or withAuthValidation');
      }
      
      if (!report.securityMiddleware.includes('withRateLimit')) {
        report.recommendations.push('Add rate limiting with withRateLimit middleware');
      }
      
      if (httpMethods.some(m => ['POST', 'PUT', 'PATCH', 'DELETE'].includes(m)) && 
          !report.securityMiddleware.includes('withResourceOwnership')) {
        report.recommendations.push('Consider adding resource ownership checks for data modification endpoints');
      }
    }
    
    return report;
  } catch (error) {
    console.error(`Error analyzing file ${filePath}:`, error);
    report.recommendations.push('Error analyzing file, manual review required');
    return report;
  }
}

/**
 * Main function to check all API routes
 */
function checkApiSecurity() {
  console.log('🔍 Checking API routes for security middleware...\n');
  
  // Find all API routes
  const routes = findApiRoutes(API_DIR);
  console.log(`Found ${routes.length} API route files\n`);
  
  // Analyze each route
  const reports = routes
    .filter(route => isApiRouteFile(route))
    .map(route => analyzeRouteFile(route));
  
  // Print summary
  const secure = reports.filter(r => r.secure);
  const insecure = reports.filter(r => !r.secure);
  
  console.log('📊 SECURITY REPORT\n');
  console.log(`✅ Secure routes: ${secure.length}/${reports.length} (${Math.round((secure.length / reports.length) * 100)}%)`);
  
  if (insecure.length > 0) {
    console.log('\n⚠️ Routes that need attention:');
    insecure.forEach(report => {
      console.log(`\n  📄 ${report.relativePath}`);
      console.log(`  ✅ Used: ${report.securityMiddleware.join(', ') || 'None'}`);
      console.log(`  ❌ Missing: ${report.missing.join(', ')}`);
      console.log('  📝 Recommendations:');
      report.recommendations.forEach(rec => {
        console.log(`     - ${rec}`);
      });
    });
  }
  
  console.log('\n📋 Detailed report:');
  reports.forEach(report => {
    console.log(`\n  ${report.secure ? '✅' : '⚠️'} ${report.relativePath}`);
    console.log(`    Security middleware: ${report.securityMiddleware.join(', ') || 'None'}`);
  });
  
  return {
    total: reports.length,
    secure: secure.length,
    insecure: insecure.length,
    reports
  };
}

// Run the check if this script is executed directly
if (require.main === module) {
  checkApiSecurity();
}

export { checkApiSecurity };