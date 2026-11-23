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
import { Clock, Calendar, Coins, Loader2, CheckCircle2, User } from "lucide-react";
import { format } from "date-fns";
import { getAvailableTimeSlots, bookAppointment } from "../../action/appointments";
import useFetch from "../../hooks/use-fetch";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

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
  const currentDay = days[selectedDateIndex];
  const availableSlots = currentDay?.slots || [];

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

  // Format doctor's general schedule
  const getDoctorDailyHours = () => {
    if (!doctor?.availabilities || doctor.availabilities.length === 0) {
      return null;
    }
    const slot = doctor.availabilities[0];
    try {
      const start = format(new Date(slot.startTime), "h:mm a");
      const end = format(new Date(slot.endTime), "h:mm a");
      return `${start} - ${end}`;
    } catch (e) {
      return null;
    }
  };

  const dailyHours = getDoctorDailyHours();

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-background border-emerald-900/20 max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-full bg-emerald-900/20 flex items-center justify-center text-emerald-400 overflow-hidden shrink-0">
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
            <div>
              <DialogTitle className="text-xl font-bold text-white">
                Book Consultation
              </DialogTitle>
              <DialogDescription className="text-muted-foreground">
                Dr. {doctor?.name || "Doctor"} • {doctor?.specialty || "General"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Doctor Schedule Information */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-md bg-emerald-950/20 border border-emerald-900/20 text-sm">
            <div className="flex items-center text-emerald-400 font-medium">
              <Clock className="h-4 w-4 mr-1.5 shrink-0" />
              <span>
                Working Hours: {dailyHours ? dailyHours : "Not explicitly set"}
              </span>
            </div>
            <div className="flex items-center text-emerald-300 bg-emerald-900/30 px-2 py-0.5 rounded text-xs">
              <Coins className="h-3.5 w-3.5 mr-1" />
              2 Credits
            </div>
          </div>

          {/* Time Slot Selection Header */}
          <div>
            <Label className="text-white font-medium mb-2 flex items-center">
              <Calendar className="h-4 w-4 mr-1.5 text-emerald-400" />
              Select Date & Available Slot
            </Label>

            {fetchingSlots ? (
              <div className="flex flex-col items-center justify-center py-8 text-muted-foreground space-y-2">
                <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
                <p className="text-sm">Fetching real-time availability...</p>
              </div>
            ) : days.length === 0 || fetchError ? (
              <div className="text-center py-6 text-muted-foreground bg-muted/10 rounded-md border border-emerald-900/10 p-4">
                <p className="text-sm">
                  {fetchError
                    ? fetchError.message || "Failed to load time slots"
                    : "No availability set by doctor."}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Date Selection Tabs/Buttons */}
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
                  {days.map((dayObj, index) => {
                    const isSelected = selectedDateIndex === index;
                    const count = dayObj.slots?.length || 0;
                    return (
                      <button
                        key={dayObj.date}
                        type="button"
                        onClick={() => {
                          setSelectedDateIndex(index);
                          setSelectedSlot(null);
                        }}
                        className={`flex-1 min-w-[100px] p-2 rounded-md border text-center transition-all ${
                          isSelected
                            ? "bg-emerald-600 text-white border-emerald-500 font-medium"
                            : "bg-muted/20 border-emerald-900/20 text-muted-foreground hover:bg-muted/40 hover:text-white"
                        }`}
                      >
                        <p className="text-xs uppercase font-semibold">
                          {format(new Date(dayObj.slots[0].startTime), "EEE, MMM d")}
                        </p>
                        <p className="text-[10px] mt-0.5 opacity-80">
                          {count === 0 ? "No slots" : `${count} available`}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Available Slots Grid */}
                {availableSlots.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center bg-muted/10 rounded border border-emerald-900/10">
                    No available time slots on this day.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                    {availableSlots.map((slot, idx) => {
                      const isSelected =
                        selectedSlot?.startTime === slot.startTime;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          className={`p-2 rounded-md text-xs font-medium border flex items-center justify-center transition-all ${
                            isSelected
                              ? "bg-emerald-500 text-white border-emerald-400 shadow-md shadow-emerald-900/40"
                              : "bg-background border-emerald-900/30 text-emerald-100 hover:border-emerald-500/50 hover:bg-emerald-950/30"
                          }`}
                        >
                          {isSelected && (
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                          )}
                          {format(new Date(slot.startTime), "h:mm a")} - {format(new Date(slot.endTime), "h:mm a")}
                        </button>
                      );
                    })}
                  </div>
                )}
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
