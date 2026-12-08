/**
 * API Service
 * Centralized API client for making HTTP requests
 */

import { API_BASE_URL } from "@/lib/constants";

import type { ApiResponse } from "@/types";

/**
 * HTTP request methods
 */
type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/**
 * Request options
 */
interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  headers?: HeadersInit;
}

/**
 * Makes an API request
 */
async function request<T>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<ApiResponse<T>> {
  const { method = "GET", body, headers } = options;

  const config: RequestInit = {
    method,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
  };

  if (body) {
    config.body = JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, config);

  if (!response.ok) {
    throw new Error(`API Error: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as T;

  return {
    data,
    success: true,
  };
}

/**
 * GET request
 */
export async function get<T>(endpoint: string): Promise<ApiResponse<T>> {
  return request<T>(endpoint, { method: "GET" });
}

/**
 * POST request
 */
export async function post<T>(
  endpoint: string,
  body: unknown,
): Promise<ApiResponse<T>> {
  return request<T>(endpoint, { method: "POST", body });
}

/**
 * PUT request
 */
export async function put<T>(
  endpoint: string,
  body: unknown,
): Promise<ApiResponse<T>> {
  return request<T>(endpoint, { method: "PUT", body });
}

/**
 * PATCH request
 */
export async function patch<T>(
  endpoint: string,
  body: unknown,
): Promise<ApiResponse<T>> {
  return request<T>(endpoint, { method: "PATCH", body });
}

/**
 * DELETE request
 */
export async function del<T>(endpoint: string): Promise<ApiResponse<T>> {
  return request<T>(endpoint, { method: "DELETE" });
}

export { dreamsApi } from "./dreams";
// ─── Domain API modules ────────────────────────────────────────────────────────
export { eventsApi } from "./events";
export { givesApi } from "./gives";
export { matchesApi } from "./matches";
