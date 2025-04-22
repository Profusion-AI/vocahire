/**
 * Enhanced authentication and security utilities for WebSocket streaming server
 */

const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const crypto = require('crypto');

// Load environment variables
dotenv.config();

// Simple in-memory rate limiter implementation
class SimpleRateLimiter {
  constructor(maxRequests, windowMs) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.store = new Map(); // ip -> [{timestamp}]
  }

  consume(key) {
    const now = Date.now();
    const windowStart = now - this.windowMs;
    
    if (!this.store.has(key)) {
      this.store.set(key, []);
    }
    
    // Get request timestamps and filter out old ones
    const requests = this.store.get(key)
      .filter(timestamp => timestamp > windowStart);
    
    // Check if rate limit is exceeded
    if (requests.length >= this.maxRequests) {
      return Promise.reject(new Error('Rate limit exceeded'));
    }
    
    // Add current timestamp
    requests.push(now);
    this.store.set(key, requests);
    
    return Promise.resolve();
  }
}

// Get JWT secret from environment with fallback
const JWT_SECRET = process.env.JWT_SECRET || 'vocahire_streaming_secret';
const TOKEN_EXPIRY = process.env.TOKEN_EXPIRY || '1h';

// Cache of revoked tokens (would use Redis in production)
const revokedTokens = new Set();

// Rate limiters
const loginRateLimiter = new SimpleRateLimiter(10, 60 * 5 * 1000); // 10 attempts per 5 minutes
const wsConnectionRateLimiter = new SimpleRateLimiter(50, 60 * 1000); // 50 connections per minute
const apiRateLimiter = new SimpleRateLimiter(30, 60 * 1000); // 30 requests per minute

/**
 * Express middleware for API endpoint authentication
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
const authenticateApiRequest = async (req, res, next) => {
  try {
    // Check for rate limiting
    try {
      await apiRateLimiter.consume(req.ip);
    } catch (err) {
      return res.status(429).json({
        status: 'error',
        message: 'Too many requests, please try again later'
      });
    }

    // Get token from Authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        status: 'error',
        message: 'Missing or invalid authentication token'
      });
    }

    const token = authHeader.split(' ')[1];
    
    // Verify token
    const decoded = verifyAndValidateToken(token);
    if (!decoded) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid or expired authentication token'
      });
    }

    // Store user data in request for later use
    req.user = decoded;
    next();
  } catch (error) {
    console.error('API Authentication error:', error.message);
    return res.status(500).json({
      status: 'error',
      message: 'Authentication error'
    });
  }
};

/**
 * Check WebSocket connection rate limiting by IP
 * @param {string} ip - Client IP address
 * @returns {boolean} - True if allowed, false if rate limited
 */
const checkWsRateLimit = async (ip) => {
  try {
    await wsConnectionRateLimiter.consume(ip);
    return true;
  } catch (err) {
    console.warn(`Rate limit exceeded for IP: ${ip}`);
    return false;
  }
};

/**
 * Authenticate the connection using JWT token with enhanced security
 * @param {string} token - JWT token
 * @returns {Object|null} - Decoded token or null if invalid
 */
const authenticateToken = (token) => {
  return verifyAndValidateToken(token);
};

/**
 * Verify token and perform additional validation
 * @param {string} token - JWT token
 * @returns {Object|null} - Decoded token payload or null if invalid
 */
const verifyAndValidateToken = (token) => {
  try {
    // Check if token is in revoked list
    if (revokedTokens.has(token)) {
      console.warn('Token is revoked');
      return null;
    }

    // Verify the token
    const decoded = jwt.verify(token, JWT_SECRET);
    
    // Check if token is expired
    const now = Math.floor(Date.now() / 1000);
    if (decoded.exp && decoded.exp < now) {
      console.warn('Token is expired');
      return null;
    }

    // Check required claims
    if (!decoded.userId && !decoded.sub) {
      console.warn('Token missing required claims');
      return null;
    }

    return decoded;
  } catch (error) {
    console.error('Token verification error:', error.message);
    return null;
  }
};

/**
 * Generate a new JWT token with enhanced security
 * @param {Object} payload - Token payload
 * @param {Object} options - JWT sign options
 * @returns {string} - JWT token
 */
const generateToken = (payload, options = {}) => {
  // Add standard claims if not present
  const enhancedPayload = {
    iat: Math.floor(Date.now() / 1000),
    ...payload
  };

  // If no sub/userId is provided, reject token generation
  if (!enhancedPayload.userId && !enhancedPayload.sub) {
    throw new Error('Token must contain userId or sub claim');
  }

  const defaultOptions = {
    expiresIn: TOKEN_EXPIRY,
    ...options
  };
  
  return jwt.sign(enhancedPayload, JWT_SECRET, defaultOptions);
};

/**
 * Revoke a token (add to revoked tokens list)
 * @param {string} token - JWT token to revoke
 */
const revokeToken = (token) => {
  revokedTokens.add(token);
  // In production, this would be stored in Redis with an expiry
};

/**
 * Validate websocket message data against a schema
 * @param {Object} data - Message data to validate
 * @param {Object} schema - Validation schema (simple object with required fields)
 * @returns {Object} - Validation result {valid: boolean, errors: string[]}
 */
const validateMessageData = (data, schema) => {
  if (!data || typeof data !== 'object') {
    return { valid: false, errors: ['Invalid message format'] };
  }

  const errors = [];
  
  // Check required fields
  if (schema.required) {
    for (const field of schema.required) {
      if (data[field] === undefined) {
        errors.push(`Missing required field: ${field}`);
      }
    }
  }
  
  // Check field types
  if (schema.types) {
    for (const [field, type] of Object.entries(schema.types)) {
      if (data[field] !== undefined) {
        const actualType = Array.isArray(data[field]) ? 'array' : typeof data[field];
        if (actualType !== type) {
          errors.push(`Field ${field} must be of type ${type}, but got ${actualType}`);
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
};

// Define message schemas for validation
const messageSchemas = {
  auth: {
    required: ['token'],
    types: {
      token: 'string'
    }
  },
  'join-session': {
    required: ['sessionId', 'userRole'],
    types: {
      sessionId: 'string',
      userRole: 'string'
    }
  },
  'start-stream': {
    required: [],
    types: {}
  },
  'end-stream': {
    required: [],
    types: {}
  },
  'leave-session': {
    required: [],
    types: {}
  }
};

module.exports = {
  authenticateToken,
  generateToken,
  revokeToken,
  authenticateApiRequest,
  checkWsRateLimit,
  validateMessageData,
  messageSchemas
};