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
      <Card className="border-emerald-900/20 hover:border-emerald-700/40 transition-all">
        <CardContent className="p-5">
          <div className="flex gap-4">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-emerald-900/20 flex items-center justify-center">
              {doctor.imageUrl ? (
                <img
                  src={doctor.imageUrl}
                  alt={doctor.name ? `Dr. ${doctor.name}` : "Doctor"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserRound className="h-8 w-8 text-emerald-400" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-white">
                    Dr. {doctor.name || "Unnamed Doctor"}
                  </h3>
                  <p className="mt-1 flex items-center text-sm text-muted-foreground">
                    <Stethoscope className="mr-1.5 h-4 w-4 text-emerald-400" />
                    {doctor.specialty}
                  </p>
                </div>

                <Badge
                  variant="outline"
                  className="border-emerald-900/30 bg-emerald-900/20 text-emerald-400"
                >
                  Verified
                </Badge>
              </div>

              <div className="mt-4 space-y-2.5 text-sm text-muted-foreground">
                <div className="flex items-center">
                  <Award className="mr-1.5 h-4 w-4 text-emerald-400" />
                  {doctor.experience ?? 0} years experience
                </div>

                <DoctorAvailabilityList
                  availabilities={doctor?.availabilities}
                  label="Available Times"
                  emptyText="No upcoming slots"
                />
              </div>

              {doctor.description && (
                <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">
                  {doctor.description}
                </p>
              )}

              <div className="mt-4 pt-3 border-t border-emerald-900/20 flex items-center justify-between gap-2">
                <div className="flex items-center text-xs text-muted-foreground">
                  <Coins className="mr-1 h-3.5 w-3.5 text-emerald-400" />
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
            </div>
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
