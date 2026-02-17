/**
 * CORS headers so the site widget (on a Wix site origin) can call the app backend.
 * Reflects the request Origin when present to allow cross-origin requests from the site.
 */
export function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("Origin");
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (origin) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, x-wix-site-id";
    headers["Access-Control-Max-Age"] = "86400";
  }
  return headers;
}
