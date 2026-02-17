import type { APIRoute } from "astro";
import { createWixClient } from "../../lib/wix-client.js";
import { corsHeaders } from "../../lib/cors.js";

export const OPTIONS: APIRoute = async ({ request }) => {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
};

export const GET: APIRoute = async ({ request }) => {
  const respHeaders = corsHeaders(request);
  try {
    const wix = createWixClient(request);
    const result = await wix.services.queryServices({
      query: {
        filter: { type: "CLASS" },
      },
    }).find();
    const services = (result.items ?? []).map((s) => ({
      id: s.id ?? "",
      name: s.name ?? "",
      description: s.description ?? "",
    }));
    return new Response(JSON.stringify({ services }), {
      status: 200,
      headers: respHeaders,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to list services";
    return new Response(
      JSON.stringify({ error: "Failed to list services", details: message }),
      { status: 500, statusText: "Internal Server Error", headers: respHeaders }
    );
  }
};
