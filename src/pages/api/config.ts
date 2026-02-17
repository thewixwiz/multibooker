import type { APIRoute } from "astro";
import { getConfig, setConfig } from "../../lib/config-store.js";
import { corsHeaders } from "../../lib/cors.js";
import type { MultibookerConfig } from "../../types/multibooker.js";

function parseSiteId(request: Request): string | undefined {
  return request.headers.get("x-wix-site-id") ?? undefined;
}

export const OPTIONS: APIRoute = async ({ request }) => {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
};

export const GET: APIRoute = async ({ request }) => {
  const headers = corsHeaders(request);
  try {
    const siteId = parseSiteId(request);
    const config = getConfig(siteId);
    return new Response(JSON.stringify(config), { status: 200, headers });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "Failed to load config" }),
      { status: 500, statusText: "Internal Server Error", headers }
    );
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    if (request.headers.get("Content-Type")?.includes("application/json") !== true) {
      return new Response(JSON.stringify({ error: "Content-Type must be application/json" }), {
        status: 400,
        statusText: "Bad Request",
        headers: corsHeaders(request),
      });
    }
    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object") {
      return new Response(JSON.stringify({ error: "Invalid body" }), {
        status: 400,
        statusText: "Bad Request",
        headers: corsHeaders(request),
      });
    }
    const { serviceIds, allowPartialDateBooking, showRemainingCapacity } = body as Record<string, unknown>;
    const serviceIdsArr = Array.isArray(serviceIds) ? serviceIds.filter((s): s is string => typeof s === "string") : [];
    const config: MultibookerConfig = {
      serviceIds: serviceIdsArr,
      allowPartialDateBooking: typeof allowPartialDateBooking === "boolean" ? allowPartialDateBooking : true,
      showRemainingCapacity: typeof showRemainingCapacity === "boolean" ? showRemainingCapacity : false,
    };
    const siteId = parseSiteId(request);
    setConfig(config, siteId);
    return new Response(JSON.stringify(config), {
      status: 200,
      headers: corsHeaders(request),
    });
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      statusText: "Bad Request",
      headers: corsHeaders(request),
    });
  }
};
