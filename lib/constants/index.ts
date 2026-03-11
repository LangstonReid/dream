/**
 * Application Constants
 * Use SCREAMING_SNAKE_CASE for all constants
 */

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

export const DEFAULT_PAGE_SIZE = 10;

export const MAX_RETRY_COUNT = 3;

export const STALE_TIME_MS = 60 * 1000; // 1 minute

export const CACHE_TIME_MS = 5 * 60 * 1000; // 5 minutes
