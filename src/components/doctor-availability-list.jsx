"use client";

import { CalendarDays, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { groupAvailabilitiesByDate } from "@/lib/availability";

export function DoctorAvailabilityList({
  availabilities = [],
  label = "Availability",
  emptyText = "No availability set",
  badgeClassName = "border-emerald-800/40 bg-emerald-950/50 text-emerald-200",
  onSelectDate,
}) {
  const groupedDays = groupAvailabilitiesByDate(availabilities);
  const totalWindows = groupedDays.reduce(
    (sum, day) => sum + day.slots.length,
    0
  );

  if (groupedDays.length === 0) {
    return (
      <div className="flex items-center rounded-md border border-dashed border-emerald-900/25 bg-muted/10 px-3 py-2 text-xs text-muted-foreground">
        <Clock className="mr-1.5 h-3.5 w-3.5 shrink-0 text-emerald-400/70" />
        <span>{emptyText}</span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center text-xs font-medium text-emerald-400">
          <CalendarDays className="mr-1.5 h-3.5 w-3.5 shrink-0" />
          <span>{label}</span>
        </div>
        <span className="text-[11px] text-muted-foreground">
          {totalWindows} {totalWindows === 1 ? "slot" : "slots"} ·{" "}
          {groupedDays.length} {groupedDays.length === 1 ? "day" : "days"}
        </span>
      </div>

      <div className="divide-y divide-emerald-900/20 overflow-y-auto max-h-48 rounded-lg border border-emerald-900/25 bg-emerald-950/15">
        {groupedDays.map((day) => {
          const isInteractive = typeof onSelectDate === "function";
          const RowWrapper = isInteractive ? "button" : "div";

          return (
            <RowWrapper
              key={day.dateKey}
              {...(isInteractive
                ? {
                    type: "button",
                    onClick: () => onSelectDate(day.dateKey),
                  }
                : {})}
              className={`w-full px-3 py-2 text-left flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 ${
                isInteractive
                  ? "hover:bg-emerald-900/20 transition-colors cursor-pointer"
                  : ""
              }`}
            >
              <div className="flex items-center gap-1.5 sm:w-32 shrink-0">
                <span
                  className={`text-xs font-semibold ${
                    day.isTodayDate
                      ? "text-emerald-300"
                      : day.isTomorrowDate
                      ? "text-emerald-200"
                      : "text-white"
                  }`}
                >
                  {day.dateLabel}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 flex-1">
                {day.slots.map((slot, index) => (
                  <Badge
                    key={slot.id || `${slot.startTime}-${index}`}
                    variant="outline"
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-normal ${badgeClassName}`}
                  >
                    <Clock className="h-3 w-3 shrink-0 text-emerald-400" />
                    <span>{slot.timeRange}</span>
                  </Badge>
                ))}
              </div>
            </RowWrapper>
          );
        })}
      </div>
    </div>
  );
}
