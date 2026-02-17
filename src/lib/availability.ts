import type { WixClient } from "./wix-client.js";
import type { DaySlot } from "../types/multibooker.js";

function dateOnly(iso: string): string {
  return iso.slice(0, 10);
}

/**
 * Fetch class session time slots from Wix using the SDK (one session per day in range).
 */
export async function fetchEventTimeSlots(
  wix: WixClient,
  params: {
    serviceId: string;
    startDate: string; // YYYY-MM-DD
    endDate: string;
    timeZone?: string;
    showRemainingCapacity: boolean;
  }
): Promise<{ slotsByDate: Record<string, DaySlot[]>; unavailableDates: string[] }> {
  const fromLocal = `${params.startDate}T00:00:00`;
  const toLocal = `${params.endDate}T23:59:59`;

  const allSlots: Array<{
    sessionId?: string;
    scheduleId?: string;
    startDate?: string;
    endDate?: string;
    localStartDate?: string;
    localEndDate?: string;
    remainingCapacity?: number;
    eventInfo?: { eventId?: string };
  }> = [];
  let cursor: string | undefined;

  do {
    const result = await wix.eventTimeSlots.listEventTimeSlots({
      fromLocalDate: fromLocal,
      toLocalDate: toLocal,
      serviceIds: [params.serviceId],
      includeNonBookable: false,
      maxSlotsPerDay: 1,
      cursorPaging: cursor ? { limit: 100, cursor } : { limit: 100 },
      ...(params.timeZone ? { timeZone: params.timeZone } : {}),
    });
    const list = result.timeSlots ?? [];
    allSlots.push(...list);
    cursor = result.pagingMetadata?.nextCursor;
  } while (cursor);

  const slotsByDate: Record<string, DaySlot[]> = {};
  const datesInRange = datesBetween(params.startDate, params.endDate);
  const availableDates = new Set<string>();

  for (const slot of allSlots) {
    const start = slot.localStartDate ?? slot.startDate ?? "";
    const date = dateOnly(start);
    if (!date) continue;
    const spotsLeft =
      params.showRemainingCapacity && typeof slot.remainingCapacity === "number"
        ? Math.max(0, slot.remainingCapacity)
        : undefined;
    const daySlot: DaySlot = {
      date,
      scheduleId: slot.scheduleId ?? "",
      sessionId: slot.eventInfo?.eventId ?? slot.sessionId,
      startDate: slot.localStartDate ?? slot.startDate ?? start,
      endDate: slot.localEndDate ?? slot.endDate ?? "",
      spotsLeft,
    };
    if (!slotsByDate[date]) slotsByDate[date] = [];
    slotsByDate[date].push(daySlot);
    availableDates.add(date);
  }

  const unavailableDates = datesInRange.filter((d) => !availableDates.has(d));
  return { slotsByDate, unavailableDates };
}

function datesBetween(start: string, end: string): string[] {
  const out: string[] = [];
  const a = new Date(start + "T00:00:00Z");
  const b = new Date(end + "T00:00:00Z");
  for (let d = new Date(a); d <= b; d.setUTCDate(d.getUTCDate() + 1)) {
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

/**
 * Split a list of dates into contiguous ranges.
 */
export function toContiguousRanges(dates: string[]): Array<{ startDate: string; endDate: string }> {
  if (dates.length === 0) return [];
  const sorted = [...dates].sort();
  const ranges: Array<{ startDate: string; endDate: string }> = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];
    const prevDay = new Date(prev + "T00:00:00Z");
    const currDay = new Date(curr + "T00:00:00Z");
    const diffDays = (currDay.getTime() - prevDay.getTime()) / (24 * 60 * 60 * 1000);
    if (diffDays > 1) {
      ranges.push({ startDate: start, endDate: prev });
      start = curr;
    }
    prev = curr;
  }
  ranges.push({ startDate: start, endDate: prev });
  return ranges;
}
