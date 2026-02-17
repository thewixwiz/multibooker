import type { APIRoute } from "astro";
import { createWixClient } from "../../lib/wix-client.js";
import { fetchEventTimeSlots } from "../../lib/availability.js";
import { getConfig } from "../../lib/config-store.js";
import { corsHeaders } from "../../lib/cors.js";
import type { AvailabilityResponse } from "../../types/multibooker.js";

function parseSiteId(request: Request): string | undefined {
  return request.headers.get("x-wix-site-id") ?? undefined;
}

export const OPTIONS: APIRoute = async ({ request }) => {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
};

export const POST: APIRoute = async ({ request }) => {
  const headers = corsHeaders(request);
  try {
    if (request.headers.get("Content-Type")?.includes("application/json") !== true) {
      return new Response(JSON.stringify({ error: "Content-Type must be application/json" }), {
        status: 400,
        statusText: "Bad Request",
        headers,
      });
    }
    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object") {
      return new Response(JSON.stringify({ error: "Invalid body" }), {
        status: 400,
        statusText: "Bad Request",
        headers,
      });
    }
    const { serviceId, startDate, endDate, timeZone } = body as Record<string, unknown>;
    if (typeof serviceId !== "string" || !serviceId) {
      return new Response(JSON.stringify({ error: "serviceId is required" }), {
        status: 400,
        statusText: "Bad Request",
        headers,
      });
    }
    const start = typeof startDate === "string" ? startDate.slice(0, 10) : "";
    const end = typeof endDate === "string" ? endDate.slice(0, 10) : "";
    if (!start || !end || start > end) {
      return new Response(JSON.stringify({ error: "startDate and endDate (YYYY-MM-DD) required, startDate <= endDate" }), {
        status: 400,
        statusText: "Bad Request",
        headers,
      });
    }
    const siteId = parseSiteId(request);
    const config = getConfig(siteId);
    const wix = createWixClient(request);
    const { slotsByDate, unavailableDates } = await fetchEventTimeSlots(wix, {
      serviceId,
      startDate: start,
      endDate: end,
      timeZone: typeof timeZone === "string" ? timeZone : undefined,
      showRemainingCapacity: config.showRemainingCapacity,
    });
    const response: AvailabilityResponse = { slotsByDate, unavailableDates };
    return new Response(JSON.stringify(response), {
      status: 200,
      headers,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Availability request failed";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      statusText: "Internal Server Error",
      headers,
    });
  }
};
