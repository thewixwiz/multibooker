import type { APIRoute } from "astro";
import { getConfig } from "../../lib/config-store.js";
import { runBookAndCheckout } from "../../lib/book-and-checkout.js";
import { corsHeaders } from "../../lib/cors.js";
import type { ContactDetails, SelectedSlot } from "../../types/multibooker.js";

function parseSiteId(request: Request): string | undefined {
  return request.headers.get("x-wix-site-id") ?? undefined;
}

function parseSlots(raw: unknown): SelectedSlot[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s): s is Record<string, unknown> => s != null && typeof s === "object")
    .map((s) => ({
      date: typeof s.date === "string" ? s.date : "",
      scheduleId: typeof s.scheduleId === "string" ? s.scheduleId : "",
      sessionId: typeof s.sessionId === "string" ? s.sessionId : undefined,
      startDate: typeof s.startDate === "string" ? s.startDate : "",
      endDate: typeof s.endDate === "string" ? s.endDate : "",
    }))
    .filter((s) => s.date && s.scheduleId && s.startDate && s.endDate);
}

function parseContactDetails(raw: unknown): ContactDetails | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const firstName = typeof o.firstName === "string" ? o.firstName : "";
  const lastName = typeof o.lastName === "string" ? o.lastName : "";
  const email = typeof o.email === "string" ? o.email : "";
  if (!firstName || !lastName || !email) return null;
  return {
    firstName,
    lastName,
    email,
    phone: typeof o.phone === "string" ? o.phone : undefined,
  };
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
    const b = body as Record<string, unknown>;
    const serviceId = typeof b.serviceId === "string" ? b.serviceId : "";
    if (!serviceId) {
      return new Response(JSON.stringify({ error: "serviceId is required" }), {
        status: 400,
        statusText: "Bad Request",
        headers,
      });
    }
    const slots = parseSlots(b.slots);
    if (slots.length === 0) {
      return new Response(JSON.stringify({ error: "At least one slot (date, scheduleId, startDate, endDate) is required" }), {
        status: 400,
        statusText: "Bad Request",
        headers,
      });
    }
    const contactDetails = parseContactDetails(b.contactDetails);
    if (!contactDetails) {
      return new Response(JSON.stringify({ error: "contactDetails with firstName, lastName, email is required" }), {
        status: 400,
        statusText: "Bad Request",
        headers,
      });
    }
    const siteId = parseSiteId(request);
    const config = getConfig(siteId);
    const allowPartialDateBooking =
      typeof b.allowPartialDateBooking === "boolean" ? b.allowPartialDateBooking : config.allowPartialDateBooking;

    const result = await runBookAndCheckout({
      request,
      serviceId,
      slots,
      contactDetails,
      allowPartialDateBooking,
      siteId,
    });

    return new Response(JSON.stringify(result), {
      status: 200,
      headers,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Book and checkout failed";
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      statusText: "Bad Request",
      headers,
    });
  }
};
