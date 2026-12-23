"use client";

import { Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatAvailabilityRange, sortAvailabilities } from "@/lib/availability";

export function DoctorAvailabilityList({
  availabilities = [],
  label = "Availability",
  emptyText = "No availability set",
  badgeClassName = "border-emerald-900/30 bg-emerald-950/30 text-emerald-300",
}) {
  const sortedSlots = sortAvailabilities(availabilities);

  if (sortedSlots.length === 0) {
    return (
      <div className="flex items-center text-xs text-muted-foreground">
        <Clock className="mr-1.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
        <span>{emptyText}</span>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center text-xs font-medium text-emerald-400">
        <Clock className="mr-1.5 h-3.5 w-3.5 shrink-0" />
        <span>
          {label} ({sortedSlots.length})
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {sortedSlots.map((slot, index) => {
          const formatted = formatAvailabilityRange(slot);
          if (!formatted) return null;

          return (
            <Badge
              key={slot.id || `${slot.startTime}-${index}`}
              variant="outline"
              className={`text-xs font-normal ${badgeClassName}`}
            >
              {formatted}
            </Badge>
          );
        })}
      </div>
    </div>
  );
}
