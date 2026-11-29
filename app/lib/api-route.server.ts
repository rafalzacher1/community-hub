/**
 * Server-only headers for /api/* JSON routes.
 */

export const API_ROUTE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

export function apiRouteHeaders(): HeadersInit {
  return API_ROUTE_HEADERS;
}