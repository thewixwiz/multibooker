/**
 * App configuration persisted by site owner in dashboard.
 */
export interface MultibookerConfig {
  /** Wix Bookings service IDs enabled for multi-day booking (CLASS type). One chosen per customer booking. */
  serviceIds: string[];
  /** If true, customer can book available days in a range when some days are full; if false, only first contiguous available range is bookable per request. */
  allowPartialDateBooking: boolean;
  /** If true, show remaining capacity (e.g. "3 spots left") per session; if false, binary available/full. */
  showRemainingCapacity: boolean;
}

/**
 * One slot per day from availability (for CLASS: one session per day).
 */
export interface DaySlot {
  date: string; // ISO date YYYY-MM-DD
  scheduleId: string;
  /** Class session ID from Wix (required for CLASS Create Booking). */
  sessionId?: string;
  startDate: string; // ISO datetime
  endDate: string;
  /** Present when showRemainingCapacity is true. */
  spotsLeft?: number;
}

/**
 * Response from availability API: per-day slots and which days have no availability.
 */
export interface AvailabilityResponse {
  /** Slots by date (key = YYYY-MM-DD). Days with no slots are omitted or in unavailableDates. */
  slotsByDate: Record<string, DaySlot[]>;
  /** Dates in the requested range that have no availability. */
  unavailableDates: string[];
}

/**
 * Contact details for booking.
 */
export interface ContactDetails {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
}

/**
 * One selected slot to book (from availability response).
 */
export interface SelectedSlot {
  date: string;
  scheduleId: string;
  /** Class session ID (required for CLASS Create Booking). */
  sessionId?: string;
  startDate: string;
  endDate: string;
}

/**
 * Request body for book-and-checkout API.
 */
export interface BookAndCheckoutRequest {
  serviceId: string;
  slots: SelectedSlot[];
  contactDetails: ContactDetails;
  /** If not provided, server uses saved config. */
  allowPartialDateBooking?: boolean;
}

/**
 * Response from book-and-checkout API when partial prohibited and range had unavailable days.
 */
export interface RemainingRange {
  startDate: string;
  endDate: string;
}

export interface BookAndCheckoutResponse {
  checkoutUrl: string;
  bookingIds: string[];
  /** When partial prohibited and some days were full: the ranges still available to book separately. */
  remainingRanges?: RemainingRange[];
  /** When partial allowed: dates that were unavailable and not booked. */
  unavailableDatesInRange?: string[];
}
