import { format } from "date-fns";

/**
 * Returns availability periods sorted chronologically by startTime,
 * filtering out malformed or missing date entries.
 */
export function sortAvailabilities(availabilities) {
  if (!Array.isArray(availabilities)) return [];

  return availabilities
    .filter((slot) => {
      if (!slot?.startTime || !slot?.endTime) return false;
      const start = new Date(slot.startTime);
      const end = new Date(slot.endTime);
      return !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime());
    })
    .slice()
    .sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
}

/**
 * Formats an availability window as "EEE, MMM d · h:mm a - h:mm a"
 * (including the year if it differs from the current year).
 */
export function formatAvailabilityRange(slot) {
  try {
    const startDate = new Date(slot.startTime);
    const endDate = new Date(slot.endTime);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      return null;
    }

    const currentYear = new Date().getFullYear();
    const datePattern =
      startDate.getFullYear() === currentYear ? "EEE, MMM d" : "EEE, MMM d, yyyy";

    return `${format(startDate, datePattern)} · ${format(startDate, "h:mm a")} - ${format(endDate, "h:mm a")}`;
  } catch {
    return null;
  }
}
