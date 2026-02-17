/**
 * Create a Wix JavaScript SDK client that uses the incoming request's
 * Authorization header. Use this in API routes instead of calling REST APIs directly.
 * All modules are elevated via @wix/essentials so backend calls use Wix app identity.
 */
import { createClient } from "@wix/sdk";
import { auth } from "@wix/essentials";
import { services, eventTimeSlots, bookings } from "@wix/bookings";
import { checkout } from "@wix/ecom";

/** Recursively elevate a module: wrap each leaf method with auth.elevate() so the SDK sees the same shape. */
function elevateModule<T>(module: T): T {
  if (typeof module === "function") {
    return auth.elevate(module as Parameters<typeof auth.elevate>[0]) as T;
  }
  if (module != null && typeof module === "object" && !Array.isArray(module)) {
    return Object.fromEntries(
      Object.entries(module).map(([k, v]) => [k, elevateModule(v)])
    ) as T;
  }
  return module;
}

export function createWixClient(request: Request) {
  const authHeader = request.headers.get("Authorization") ?? "";
  return createClient({
    auth: {
      getAuthHeaders: async () => ({
        headers: {
          "Content-Type": "application/json",
          ...(authHeader ? { Authorization: authHeader } : {}),
        },
      }),
    },
    modules: {
      services: elevateModule(services),
      eventTimeSlots: elevateModule(eventTimeSlots),
      bookings: elevateModule(bookings),
      checkout: elevateModule(checkout),
    },
  });
}

export type WixClient = ReturnType<typeof createWixClient>;
