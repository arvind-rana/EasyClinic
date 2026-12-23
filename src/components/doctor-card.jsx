"use client";

import { useState } from "react";
import { Award, Coins, Stethoscope, UserRound, Calendar } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookingModal } from "@/components/booking-modal";
import { DoctorAvailabilityList } from "@/components/doctor-availability-list";

export function DoctorCard({ doctor }) {
  const [isBookingOpen, setIsBookingOpen] = useState(false);

  return (
    <>
      <Card className="border-emerald-900/20 bg-card/80 hover:border-emerald-700/40 transition-all flex flex-col">
        <CardContent className="p-5 flex-1 flex flex-col">
          <div className="flex items-start gap-4">
            <div className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 overflow-hidden rounded-full border border-emerald-800/40 bg-emerald-900/20 flex items-center justify-center">
              {doctor.imageUrl ? (
                <img
                  src={doctor.imageUrl}
                  alt={doctor.name ? `Dr. ${doctor.name}` : "Doctor"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserRound className="h-7 w-7 text-emerald-400" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Dr. {doctor.name || "Unnamed Doctor"}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-muted-foreground">
                    <span className="flex items-center">
                      <Stethoscope className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
                      {doctor.specialty}
                    </span>
                    <span className="flex items-center">
                      <Award className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
                      {doctor.experience ?? 0} yrs experience
                    </span>
                  </div>
                </div>

                <Badge
                  variant="outline"
                  className="border-emerald-900/30 bg-emerald-900/20 text-emerald-400 shrink-0"
                >
                  Verified
                </Badge>
              </div>

              {doctor.description && (
                <p className="mt-2.5 line-clamp-2 text-sm text-muted-foreground">
                  {doctor.description}
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 flex-1">
            <DoctorAvailabilityList
              availabilities={doctor?.availabilities}
              label="Available Schedule"
              emptyText="No upcoming availability set"
            />
          </div>

          <div className="mt-4 pt-3 border-t border-emerald-900/20 flex items-center justify-between gap-2">
            <div className="flex items-center text-xs text-muted-foreground">
              <Coins className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
              <span>2 credits / session</span>
            </div>
            <Button
              onClick={() => setIsBookingOpen(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-4"
              size="sm"
            >
              <Calendar className="h-3.5 w-3.5 mr-1.5" />
              Book Appointment
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Booking Modal */}
      <BookingModal
        doctor={doctor}
        isOpen={isBookingOpen}
        onClose={() => setIsBookingOpen(false)}
      />
    </>
  );
}
