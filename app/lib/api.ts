/** Helpers for API routes: consistent JSON responses. */

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function jsonError(message: string, status: number): Response {
  return jsonResponse({ error: message }, status);
}

export function jsonMessage(message: string, status = 200): Response {
  return jsonResponse({ message }, status);
}
