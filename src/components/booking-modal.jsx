"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Calendar,
  Coins,
  Loader2,
  CheckCircle2,
  User,
  Sunrise,
  Sun,
  Sunset,
  Clock,
} from "lucide-react";
import { format } from "date-fns";
import { getAvailableTimeSlots, bookAppointment } from "../../action/appointments";
import useFetch from "../../hooks/use-fetch";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { DoctorAvailabilityList } from "@/components/doctor-availability-list";
import {
  formatSmartDateLabel,
  getTimeOfDayPeriod,
  sortAvailabilities,
} from "@/lib/availability";

const PERIOD_META = {
  Morning: { icon: Sunrise, label: "Morning" },
  Afternoon: { icon: Sun, label: "Afternoon" },
  Evening: { icon: Sunset, label: "Evening" },
};

export function BookingModal({ doctor, isOpen, onClose }) {
  const router = useRouter();
  const [selectedDateIndex, setSelectedDateIndex] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [description, setDescription] = useState("");

  // Fetch available slots server action
  const {
    loading: fetchingSlots,
    data: slotsData,
    fn: fetchSlots,
    error: fetchError,
  } = useFetch(getAvailableTimeSlots);

  // Book appointment server action
  const {
    loading: booking,
    data: bookingData,
    fn: submitBooking,
    error: bookingError,
  } = useFetch(bookAppointment);

  // Fetch slots whenever modal opens for a doctor
  useEffect(() => {
    if (isOpen && doctor?.id) {
      setSelectedSlot(null);
      setSelectedDateIndex(0);
      setDescription("");
      fetchSlots(doctor.id);
    }
  }, [isOpen, doctor?.id]);

  // Handle successful booking
  useEffect(() => {
    if (bookingData && bookingData.success) {
      toast.success("Appointment booked successfully!");
      onClose();
      router.push("/appointments");
    }
  }, [bookingData]);

  // Handle errors
  useEffect(() => {
    if (bookingError) {
      toast.error(bookingError.message || "Failed to book appointment");
    }
  }, [bookingError]);

  const daysByDate = (slotsData?.slots || []).reduce((groups, slot) => {
    const slotDate = new Date(slot.startTime);
    const date = format(slotDate, "yyyy-MM-dd");
    if (!groups[date]) {
      groups[date] = {
        date,
        slots: [],
      };
    }
    groups[date].slots.push(slot);
    return groups;
  }, {});
  const days = Object.values(daysByDate);
  const safeDateIndex =
    selectedDateIndex >= 0 && selectedDateIndex < days.length
      ? selectedDateIndex
      : 0;
  const currentDay = days[safeDateIndex];
  const availableSlots = currentDay?.slots || [];

  // Group 30-min slots on the selected date into Morning / Afternoon / Evening
  const slotsByPeriod = availableSlots.reduce(
    (acc, slot) => {
      const period = getTimeOfDayPeriod(slot.startTime);
      acc[period].push(slot);
      return acc;
    },
    { Morning: [], Afternoon: [], Evening: [] }
  );

  const handleSelectDateFromOverview = (dateKey) => {
    const matchingIndex = days.findIndex((day) => day.date === dateKey);
    if (matchingIndex !== -1) {
      setSelectedDateIndex(matchingIndex);
      setSelectedSlot(null);
    }
  };

  const handleBook = async () => {
    if (!selectedSlot) {
      toast.error("Please select a time slot");
      return;
    }

    const formData = new FormData();
    formData.append("doctorId", doctor.id);
    formData.append("startTime", selectedSlot.startTime);
    formData.append("endTime", selectedSlot.endTime);
    if (description.trim()) {
      formData.append("description", description.trim());
    }

    await submitBooking(formData);
  };

  const doctorAvailabilities = sortAvailabilities(doctor?.availabilities);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-background border-emerald-900/20 max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between gap-3 pr-6">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-12 w-12 rounded-full border border-emerald-800/40 bg-emerald-900/20 flex items-center justify-center text-emerald-400 overflow-hidden shrink-0">
                {doctor?.imageUrl ? (
                  <img
                    src={doctor.imageUrl}
                    alt={doctor.name || "Doctor"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User className="h-6 w-6 text-emerald-400" />
                )}
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-xl font-bold text-white truncate">
                  Book Consultation
                </DialogTitle>
                <DialogDescription className="text-muted-foreground truncate">
                  Dr. {doctor?.name || "Doctor"} • {doctor?.specialty || "General"}
                </DialogDescription>
              </div>
            </div>

            <div className="flex items-center text-emerald-300 bg-emerald-900/30 border border-emerald-800/40 px-2.5 py-1 rounded-full text-xs font-medium shrink-0">
              <Coins className="h-3.5 w-3.5 mr-1 text-emerald-400" />
              2 Credits
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Doctor Schedule Overview */}
          <DoctorAvailabilityList
            availabilities={doctorAvailabilities}
            label="Doctor Availability Windows"
            emptyText="Working Hours: Not explicitly set"
            onSelectDate={days.length > 0 ? handleSelectDateFromOverview : undefined}
          />

          {/* Time Slot Selection Header */}
          <div className="space-y-3">
            <Label className="text-white font-medium flex items-center">
              <Calendar className="h-4 w-4 mr-1.5 text-emerald-400" />
              Choose Date &amp; 30-Minute Slot
            </Label>

            {fetchingSlots ? (
              <div className="flex flex-col items-center justify-center py-8 text-muted-foreground space-y-2 rounded-lg border border-emerald-900/20 bg-muted/10">
                <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
                <p className="text-sm">Fetching real-time availability...</p>
              </div>
            ) : days.length === 0 || fetchError ? (
              <div className="text-center py-6 text-muted-foreground bg-muted/10 rounded-lg border border-emerald-900/15 p-4">
                <p className="text-sm">
                  {fetchError
                    ? fetchError.message || "Failed to load time slots"
                    : doctorAvailabilities.length > 0
                    ? "All slots in the doctor's availability periods are currently booked."
                    : "No availability set by doctor."}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Date Selection Tabs */}
                <div className="flex flex-wrap gap-2">
                  {days.map((dayObj, index) => {
                    const isSelected = safeDateIndex === index;
                    const count = dayObj.slots?.length || 0;
                    const firstStart = dayObj.slots[0]?.startTime;
                    return (
                      <button
                        key={dayObj.date}
                        type="button"
                        onClick={() => {
                          setSelectedDateIndex(index);
                          setSelectedSlot(null);
                        }}
                        className={`min-w-[115px] flex-1 px-3 py-2 rounded-lg border text-left transition-all ${
                          isSelected
                            ? "bg-emerald-600 text-white border-emerald-500 shadow-sm shadow-emerald-950/50"
                            : "bg-muted/20 border-emerald-900/25 text-muted-foreground hover:bg-muted/40 hover:text-white"
                        }`}
                      >
                        <p className="text-xs font-semibold">
                          {formatSmartDateLabel(firstStart) ||
                            format(new Date(firstStart), "EEE, MMM d")}
                        </p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            isSelected ? "text-emerald-100" : "text-emerald-400/80"
                          }`}
                        >
                          {count} {count === 1 ? "slot" : "slots"} open
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Available Slots Grouped by Time of Day */}
                {availableSlots.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center bg-muted/10 rounded-lg border border-emerald-900/15">
                    No available time slots on this day.
                  </p>
                ) : (
                  <div className="space-y-3 max-h-56 overflow-y-auto pr-1 rounded-lg border border-emerald-900/20 bg-muted/10 p-3">
                    {Object.entries(slotsByPeriod).map(([period, slots]) => {
                      if (slots.length === 0) return null;
                      const PeriodIcon = PERIOD_META[period].icon;

                      return (
                        <div key={period} className="space-y-2">
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span className="flex items-center font-medium text-emerald-300">
                              <PeriodIcon className="h-3.5 w-3.5 mr-1.5 text-emerald-400" />
                              {PERIOD_META[period].label}
                            </span>
                            <span>{slots.length} available</span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {slots.map((slot) => {
                              const isSelected =
                                selectedSlot?.startTime === slot.startTime;
                              return (
                                <button
                                  key={slot.startTime}
                                  type="button"
                                  onClick={() => setSelectedSlot(slot)}
                                  className={`px-2.5 py-2 rounded-md text-xs font-medium border flex items-center justify-center transition-all ${
                                    isSelected
                                      ? "bg-emerald-500 text-white border-emerald-400 shadow-md shadow-emerald-900/40"
                                      : "bg-background border-emerald-900/30 text-emerald-100 hover:border-emerald-500/60 hover:bg-emerald-950/30"
                                  }`}
                                >
                                  {isSelected && (
                                    <CheckCircle2 className="h-3.5 w-3.5 mr-1 shrink-0" />
                                  )}
                                  <span>
                                    {format(new Date(slot.startTime), "h:mm a")} –{" "}
                                    {format(new Date(slot.endTime), "h:mm a")}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {selectedSlot && (
              <div className="flex items-center justify-between rounded-md border border-emerald-700/40 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-200">
                <span className="flex items-center font-medium">
                  <Clock className="h-3.5 w-3.5 mr-1.5 text-emerald-400" />
                  Selected:{" "}
                  {formatSmartDateLabel(selectedSlot.startTime)} ·{" "}
                  {format(new Date(selectedSlot.startTime), "h:mm a")} –{" "}
                  {format(new Date(selectedSlot.endTime), "h:mm a")}
                </span>
              </div>
            )}
          </div>

          {/* Reason / Notes */}
          <div className="space-y-2">
            <Label htmlFor="description" className="text-white text-sm">
              Reason for Visit / Symptoms (Optional)
            </Label>
            <Textarea
              id="description"
              placeholder="Briefly describe your medical concerns..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="bg-background border-emerald-900/20 text-white placeholder:text-muted-foreground text-sm"
              rows={3}
            />
          </div>
        </div>

        <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={booking}
            className="border-emerald-900/30"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleBook}
            disabled={booking || !selectedSlot || fetchingSlots}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {booking ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Booking...
              </>
            ) : (
              "Confirm & Book (2 Credits)"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
