import { createWixClient } from "./wix-client.js";
import { fetchEventTimeSlots } from "./availability.js";
import { toContiguousRanges } from "./availability.js";
import { WIX_BOOKINGS_APP_ID } from "./wix-auth.js";
import type { SelectedSlot, ContactDetails, BookAndCheckoutResponse, RemainingRange } from "../types/multibooker.js";

function dateInRange(date: string, range: { startDate: string; endDate: string }): boolean {
  return date >= range.startDate && date <= range.endDate;
}

/**
 * Create one Wix booking for a class slot using the SDK.
 */
async function createBooking(
  wix: ReturnType<typeof createWixClient>,
  params: { serviceId: string; slot: SelectedSlot; contactDetails: ContactDetails }
): Promise<string> {
  const slotPayload: Record<string, string> = {
    serviceId: params.serviceId,
    scheduleId: params.slot.scheduleId,
    startDate: params.slot.startDate,
    endDate: params.slot.endDate,
  };
  if (params.slot.sessionId) slotPayload.eventId = params.slot.sessionId;

  const result = await wix.bookings.createBooking({
    booking: {
      bookedEntity: {
        slot: slotPayload,
      },
      contactDetails: {
        firstName: params.contactDetails.firstName,
        lastName: params.contactDetails.lastName,
        email: params.contactDetails.email,
        phone: params.contactDetails.phone,
      },
      totalParticipants: 1,
      selectedPaymentOption: "ONLINE",
    },
  });
  const id = result.booking?.id;
  if (!id) throw new Error("Create booking returned no id");
  return id;
}

/**
 * Create checkout with booking IDs as line items and return checkout URL using the SDK.
 */
async function createCheckoutAndGetUrl(
  wix: ReturnType<typeof createWixClient>,
  bookingIds: string[]
): Promise<string> {
  const checkout = await wix.checkout.createCheckout({
    channelType: "WEB",
    lineItems: bookingIds.map((id) => ({
      quantity: 1,
      catalogReference: { appId: WIX_BOOKINGS_APP_ID, catalogItemId: id },
    })),
  });
  const checkoutId = checkout._id;
  if (!checkoutId) throw new Error("Create checkout returned no checkoutId");

  const urlResult = await wix.checkout.getCheckoutUrl(checkoutId);
  const checkoutUrl = urlResult.checkoutUrl;
  if (!checkoutUrl) throw new Error("Get checkout URL returned no checkoutUrl");
  return checkoutUrl;
}

export interface BookAndCheckoutParams {
  request: Request;
  serviceId: string;
  slots: SelectedSlot[];
  contactDetails: ContactDetails;
  allowPartialDateBooking: boolean;
  siteId?: string;
}

/**
 * Apply partial-booking rules, create bookings, create checkout; return checkout URL and optional remainingRanges/unavailableDatesInRange.
 */
export async function runBookAndCheckout(params: BookAndCheckoutParams): Promise<BookAndCheckoutResponse> {
  const { request, serviceId, slots, contactDetails, allowPartialDateBooking } = params;
  const wix = createWixClient(request);

  if (slots.length === 0) {
    throw new Error("No slots to book");
  }

  const dates = [...new Set(slots.map((s) => s.date))].sort();
  const startDate = dates[0];
  const endDate = dates[dates.length - 1];

  const { unavailableDates } = await fetchEventTimeSlots(wix, {
    serviceId,
    startDate,
    endDate,
    showRemainingCapacity: false,
  });
  const availableDatesSet = new Set(dates.filter((d) => !unavailableDates.includes(d)));
  const unavailableInRequest = dates.filter((d) => !availableDatesSet.has(d));

  let slotsToBook: SelectedSlot[];
  let remainingRanges: RemainingRange[] | undefined;
  let unavailableDatesInRange: string[] | undefined;

  if (allowPartialDateBooking) {
    slotsToBook = slots.filter((s) => availableDatesSet.has(s.date));
    if (unavailableInRequest.length > 0) unavailableDatesInRange = unavailableInRequest;
  } else {
    if (unavailableInRequest.length > 0) {
      const availableRequestedDates = dates.filter((d) => availableDatesSet.has(d));
      const ranges = toContiguousRanges(availableRequestedDates);
      const firstRange = ranges[0];
      if (!firstRange) {
        throw new Error("No available dates in the selected range; please choose different dates.");
      }
      slotsToBook = slots.filter((s) => dateInRange(s.date, firstRange));
      remainingRanges = ranges.slice(1);
    } else {
      slotsToBook = slots;
    }
  }

  if (slotsToBook.length === 0) {
    throw new Error("No slots available to book after applying availability check.");
  }

  const bookingIds: string[] = [];
  for (const slot of slotsToBook) {
    const id = await createBooking(wix, { serviceId, slot, contactDetails });
    bookingIds.push(id);
  }

  const checkoutUrl = await createCheckoutAndGetUrl(wix, bookingIds);

  return {
    checkoutUrl,
    bookingIds,
    remainingRanges,
    unavailableDatesInRange,
  };
}
