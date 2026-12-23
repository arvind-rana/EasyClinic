"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Clock,
  Plus,
  Loader2,
  AlertCircle,
  CalendarDays,
  Trash2,
  Lock,
} from "lucide-react";
import { format } from "date-fns";
import {
  setAvailabilitySlots,
  deleteAvailabilitySlot,
} from "../../../../../action/doctor";
import useFetch from "../../../../../hooks/use-fetch";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

export function AvailabilitySettings({ slots }) {
  const [showForm, setShowForm] = useState(false);
  const [deletingSlotId, setDeletingSlotId] = useState(null);
  const router = useRouter();

  const {
    loading,
    fn: submitSlots,
    data,
    setData: setCreateData,
  } = useFetch(setAvailabilitySlots);

  const {
    loading: deleting,
    fn: removeSlot,
    data: deleteData,
    error: deleteError,
    setData: setDeleteData,
  } = useFetch(deleteAvailabilitySlot);

  const today = format(new Date(), "yyyy-MM-dd");

  // React Hook Form
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      date: today,
      startTime: "",
      endTime: "",
    },
  });

  const selectedDate = watch("date");

  function createLocalDateFromDateAndTime(dateStr, timeStr) {
    const [year, month, day] = dateStr.split("-").map(Number);
    const [hours, minutes] = timeStr.split(":").map(Number);
    return new Date(year, month - 1, day, hours, minutes);
  }

  // Handle slot submission
  const onSubmit = async (formValues) => {
    if (loading) return;

    const formData = new FormData();

    const startDate = createLocalDateFromDateAndTime(
      formValues.date,
      formValues.startTime
    );
    const endDate = createLocalDateFromDateAndTime(
      formValues.date,
      formValues.endTime
    );

    if (formValues.date < today || startDate <= new Date()) {
      toast.error("Choose a future date and a start time that has not passed");
      return;
    }

    if (startDate >= endDate) {
      toast.error("End time must be after start time");
      return;
    }

    // Add to form data
    formData.append("startTime", startDate.toISOString());
    formData.append("endTime", endDate.toISOString());

    await submitSlots(formData);
  };

  // Handle deleting an unbooked slot
  const handleDeleteSlot = async (slot) => {
    if (deleting || slot.hasBookedAppointments || slot.status === "BOOKED") {
      return;
    }

    setDeletingSlotId(slot.id);
    const formData = new FormData();
    formData.append("slotId", slot.id);
    await removeSlot(formData);
  };

  useEffect(() => {
    if (data?.success) {
      setCreateData(undefined);
      reset({
        date: format(new Date(), "yyyy-MM-dd"),
        startTime: "",
        endTime: "",
      });
      setShowForm(false);
      router.refresh();
      toast.success("Availability slots updated successfully");
    }
  }, [data, reset, router, setCreateData]);

  useEffect(() => {
    if (deleteData?.success) {
      setDeleteData(undefined);
      setDeletingSlotId(null);
      router.refresh();
      toast.success("Availability time period removed");
    }
  }, [deleteData, router, setDeleteData]);

  useEffect(() => {
    if (deleteError) {
      setDeletingSlotId(null);
    }
  }, [deleteError]);

  // Format time string for display
  const formatTimeString = (dateString) => {
    try {
      return format(new Date(dateString), "h:mm a");
    } catch {
      return "Invalid time";
    }
  };

  return (
    <Card className="border-emerald-900/20">
      <CardHeader>
        <CardTitle className="text-xl font-bold text-white flex items-center">
          <Clock className="h-5 w-5 mr-2 text-emerald-400" />
          Availability Settings
        </CardTitle>
        <CardDescription>
          Choose the exact dates and hours patients can book
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* Current Availability Display */}
        {!showForm ? (
          <>
            <div className="mb-6">
              <h3 className="text-lg font-medium text-white mb-3">
                Current Availability {slots.length > 0 ? `(${slots.length})` : ""}
              </h3>

              {slots.length === 0 ? (
                <p className="text-muted-foreground">
                  You haven&apos;t set any availability slots yet. Add your
                  availability to start accepting appointments.
                </p>
              ) : (
                <div className="space-y-3">
                  {slots.map((slot) => {
                    const isBooked =
                      slot.hasBookedAppointments || slot.status === "BOOKED";
                    const isDeletingThis = deleting && deletingSlotId === slot.id;

                    return (
                      <div
                        key={slot.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-md bg-muted/20 border border-emerald-900/20"
                      >
                        <div className="flex items-start sm:items-center gap-3">
                          <div className="bg-emerald-900/20 p-2 rounded-full shrink-0">
                            <Clock className="h-4 w-4 text-emerald-400" />
                          </div>
                          <div>
                            <p className="text-white font-medium">
                              {format(
                                new Date(slot.startTime),
                                "EEE, MMM d, yyyy"
                              )}{" "}
                              · {formatTimeString(slot.startTime)} -{" "}
                              {formatTimeString(slot.endTime)}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              {isBooked ? (
                                <>
                                  <Badge
                                    variant="outline"
                                    className="bg-amber-900/20 border-amber-900/30 text-amber-400 text-xs"
                                  >
                                    Booked
                                  </Badge>
                                  <span className="text-xs text-muted-foreground">
                                    {slot.bookedCount > 0
                                      ? `${slot.bookedCount} ${
                                          slot.bookedCount === 1
                                            ? "appointment"
                                            : "appointments"
                                        } booked — cannot be removed`
                                      : "Appointment booked — cannot be removed"}
                                  </span>
                                </>
                              ) : (
                                <span className="text-xs text-emerald-400/90">
                                  Available for booking
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-end shrink-0">
                          {isBooked ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled
                              title="Cannot remove because an appointment has already been booked"
                              className="border-emerald-900/20 text-muted-foreground cursor-not-allowed"
                            >
                              <Lock className="h-3.5 w-3.5 mr-1.5" />
                              Locked
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteSlot(slot)}
                              disabled={deleting}
                              className="border-red-900/30 text-red-400 hover:bg-red-900/10 hover:text-red-300"
                            >
                              {isDeletingThis ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                  Removing...
                                </>
                              ) : (
                                <>
                                  <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                                  Remove
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <Button
              onClick={() => setShowForm(true)}
              className="w-full bg-emerald-600 hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Date & Time
            </Button>
          </>
        ) : (
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-4 border border-emerald-900/20 rounded-md p-4"
          >
            <h3 className="text-lg font-medium text-white mb-2">
              Add Availability
            </h3>

            <p className="text-sm text-muted-foreground">
              Add a specific appointment window. You can create availability for
              multiple dates and time periods.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="availabilityDate">Date</Label>
                <div className="relative">
                  <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-400" />
                  <Input
                    id="availabilityDate"
                    type="date"
                    min={today}
                    {...register("date", { required: "Date is required" })}
                    className="bg-background border-emerald-900/20 pl-10"
                  />
                </div>
                {errors.date && (
                  <p className="text-sm font-medium text-red-500">
                    {errors.date.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="startTime">Start Time</Label>
                <Input
                  id="startTime"
                  type="time"
                  {...register("startTime", {
                    required: "Start time is required",
                  })}
                  className="bg-background border-emerald-900/20"
                />
                {errors.startTime && (
                  <p className="text-sm font-medium text-red-500">
                    {errors.startTime.message}
                  </p>
                )}
                {selectedDate === today && (
                  <p className="text-xs text-muted-foreground">
                    For today, choose a time later than now.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="endTime">End Time</Label>
                <Input
                  id="endTime"
                  type="time"
                  {...register("endTime", { required: "End time is required" })}
                  className="bg-background border-emerald-900/20"
                />
                {errors.endTime && (
                  <p className="text-sm font-medium text-red-500">
                    {errors.endTime.message}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end space-x-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowForm(false)}
                disabled={loading}
                className="border-emerald-900/30"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Availability"
                )}
              </Button>
            </div>
          </form>
        )}

        <div className="mt-6 p-4 bg-muted/10 border border-emerald-900/10 rounded-md">
          <h4 className="font-medium text-white mb-2 flex items-center">
            <AlertCircle className="h-4 w-4 mr-2 text-emerald-400" />
            How Availability Works
          </h4>
          <p className="text-muted-foreground text-sm">
            Patients can book 30-minute appointments inside each date and time
            window you add. You can remove an availability period only if no
            patient has booked an appointment during that time.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
