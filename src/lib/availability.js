import { format, isToday, isTomorrow } from "date-fns";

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
 * Formats a date with relative Today / Tomorrow context when applicable.
 */
export function formatSmartDateLabel(dateInput) {
  try {
    const date = new Date(dateInput);
    if (Number.isNaN(date.getTime())) return null;

    if (isToday(date)) {
      return `Today, ${format(date, "MMM d")}`;
    }
    if (isTomorrow(date)) {
      return `Tomorrow, ${format(date, "MMM d")}`;
    }

    const currentYear = new Date().getFullYear();
    const pattern =
      date.getFullYear() === currentYear ? "EEE, MMM d" : "EEE, MMM d, yyyy";
    return format(date, pattern);
  } catch {
    return null;
  }
}

/**
 * Formats a start/end time range as "h:mm a – h:mm a".
 */
export function formatTimeRange(startInput, endInput) {
  try {
    const start = new Date(startInput);
    const end = new Date(endInput);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return null;
    }

    return `${format(start, "h:mm a")} – ${format(end, "h:mm a")}`;
  } catch {
    return null;
  }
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

/**
 * Groups availability periods chronologically by calendar date ("yyyy-MM-dd")
 * so multiple windows on the same day are displayed together cleanly.
 */
export function groupAvailabilitiesByDate(availabilities) {
  const sorted = sortAvailabilities(availabilities);
  const groups = new Map();

  for (const slot of sorted) {
    const startDate = new Date(slot.startTime);
    const dateKey = format(startDate, "yyyy-MM-dd");
    const timeRange = formatTimeRange(slot.startTime, slot.endTime);

    if (!groups.has(dateKey)) {
      groups.set(dateKey, {
        dateKey,
        dateLabel: formatSmartDateLabel(startDate) || dateKey,
        isTodayDate: isToday(startDate),
        isTomorrowDate: isTomorrow(startDate),
        slots: [],
      });
    }

    groups.get(dateKey).slots.push({
      ...slot,
      timeRange: timeRange || formatAvailabilityRange(slot),
    });
  }

  return Array.from(groups.values());
}

/**
 * Categorizes a date into Morning, Afternoon, or Evening.
 */
export function getTimeOfDayPeriod(dateInput) {
  const hour = new Date(dateInput).getHours();
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  return "Evening";
}
