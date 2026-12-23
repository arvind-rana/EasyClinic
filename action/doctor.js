
"use server";

import { db } from "@/lib/prisma";
import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";

/**
 * Set doctor's availability slots
 */
export async function setAvailabilitySlots(formData) {
  const { userId } = await auth();

  if (!userId) {
    throw new Error("Unauthorized");
  }

  try {
    // Get the doctor
    const doctor = await db.user.findUnique({
      where: {
        clerkUserId: userId,
        role: "DOCTOR",
      },
    });

    if (!doctor) {
      throw new Error("Doctor not found");
    }

    // Get form data
    const startTimeValue = formData.get("startTime");
    const endTimeValue = formData.get("endTime");

    // Validate input
    if (!startTimeValue || !endTimeValue) {
      throw new Error("Start time and end time are required");
    }

    const startTime = new Date(startTimeValue);
    const endTime = new Date(endTimeValue);
    if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime())) {
      throw new Error("Please provide a valid availability date and time");
    }

    if (startTime <= new Date()) {
      throw new Error("Availability must start in the future");
    }

    if (startTime >= endTime) {
      throw new Error("Start time must be before end time");
    }

    const overlappingAvailability = await db.availability.findFirst({
      where: {
        doctorId: doctor.id,
        status: { in: ["AVAILABLE", "BOOKED"] },
        startTime: { lt: endTime },
        endTime: { gt: startTime },
      },
    });

    if (overlappingAvailability) {
      throw new Error("This time overlaps availability you already added");
    }

    // Create new availability slot
    const newSlot = await db.availability.create({
      data: {
        doctorId: doctor.id,
        startTime,
        endTime,
        status: "AVAILABLE",
      },
    });

    revalidatePath("/doctor");
    revalidatePath("/doctors", "layout");
    revalidatePath("/admin");
    return { success: true, slot: newSlot };
  } catch (error) {
    console.error("Failed to set availability slots:", error);
    throw new Error("Failed to set availability: " + error.message);
  }
}

/**
 * Delete an availability slot only if no appointments are booked inside it
 */
export async function deleteAvailabilitySlot(formData) {
  const { userId } = await auth();

  if (!userId) {
    throw new Error("Unauthorized");
  }

  try {
    const doctor = await db.user.findUnique({
      where: {
        clerkUserId: userId,
        role: "DOCTOR",
      },
    });

    if (!doctor) {
      throw new Error("Doctor not found");
    }

    const slotId =
      typeof formData === "string" ? formData : formData?.get?.("slotId");

    if (!slotId) {
      throw new Error("Availability ID is required");
    }

    await db.$transaction(async (tx) => {
      const slot = await tx.availability.findFirst({
        where: {
          id: slotId,
          doctorId: doctor.id,
        },
      });

      if (!slot) {
        throw new Error("Availability time period not found");
      }

      if (slot.status === "BOOKED") {
        throw new Error(
          "Cannot delete availability because an appointment has already been booked"
        );
      }

      const bookedAppointment = await tx.appointment.findFirst({
        where: {
          doctorId: doctor.id,
          status: { in: ["SCHEDULED", "COMPLETED"] },
          startTime: { lt: slot.endTime },
          endTime: { gt: slot.startTime },
        },
      });

      if (bookedAppointment) {
        throw new Error(
          "Cannot delete availability because an appointment has already been booked for this time period"
        );
      }

      await tx.availability.delete({
        where: {
          id: slot.id,
        },
      });
    });

    revalidatePath("/doctor");
    revalidatePath("/doctors", "layout");
    revalidatePath("/admin");
    return { success: true, deletedSlotId: slotId };
  } catch (error) {
    console.error("Failed to delete availability slot:", error);
    throw new Error(error?.message || "Failed to delete availability slot");
  }
}

/**
 * Get doctor's current availability slots along with booking status
 */
export async function getDoctorAvailability() {
  const { userId } = await auth();

  if (!userId) {
    throw new Error("Unauthorized");
  }

  try {
    const doctor = await db.user.findUnique({
      where: {
        clerkUserId: userId,
        role: "DOCTOR",
      },
    });

    if (!doctor) {
      throw new Error("Doctor not found");
    }

    const now = new Date();
    const availabilitySlots = await db.availability.findMany({
      where: {
        doctorId: doctor.id,
        endTime: { gt: now },
      },
      orderBy: {
        startTime: "asc",
      },
    });

    if (availabilitySlots.length === 0) {
      return { slots: [] };
    }

    const minStart = availabilitySlots[0].startTime;
    const maxEnd = availabilitySlots.reduce(
      (latest, slot) => (slot.endTime > latest ? slot.endTime : latest),
      availabilitySlots[0].endTime
    );

    const appointments = await db.appointment.findMany({
      where: {
        doctorId: doctor.id,
        status: { in: ["SCHEDULED", "COMPLETED"] },
        startTime: { lt: maxEnd },
        endTime: { gt: minStart },
      },
      select: {
        id: true,
        startTime: true,
        endTime: true,
      },
    });

    const slotsWithBookingInfo = availabilitySlots.map((slot) => {
      const bookedCount = appointments.filter(
        (appointment) =>
          appointment.startTime < slot.endTime &&
          appointment.endTime > slot.startTime
      ).length;

      return {
        ...slot,
        bookedCount,
        hasBookedAppointments: slot.status === "BOOKED" || bookedCount > 0,
      };
    });

    return { slots: slotsWithBookingInfo };
  } catch (error) {
    throw new Error("Failed to fetch availability slots " + error.message);
  }
}

/**
 * Get doctor's upcoming appointments
 */

export async function getDoctorAppointments() {
  const { userId } = await auth();

  if (!userId) {
    throw new Error("Unauthorized");
  }

  try {
    const doctor = await db.user.findUnique({
      where: {
        clerkUserId: userId,
        role: "DOCTOR",
      },
    });

    if (!doctor) {
      throw new Error("Doctor not found");
    }

    const appointments = await db.appointment.findMany({
      where: {
        doctorId: doctor.id,
        status: {
          in: ["SCHEDULED"],
        },
      },
      include: {
        patient: true,
      },
      orderBy: {
        startTime: "asc",
      },
    });

    return { appointments };
  } catch (error) {
    throw new Error("Failed to fetch appointments " + error.message);
  }
}

/**
 * Cancel an appointment (can be done by both doctor and patient)
 */
export async function cancelAppointment(formData) {
  const { userId } = await auth();

  if (!userId) {
    throw new Error("Unauthorized");
  }

  try {
    const user = await db.user.findUnique({
      where: {
        clerkUserId: userId,
      },
    });

    if (!user) {
      throw new Error("User not found");
    }

    const appointmentId = formData.get("appointmentId");

    if (!appointmentId) {
      throw new Error("Appointment ID is required");
    }

    // Find the appointment with both patient and doctor details
    const appointment = await db.appointment.findUnique({
      where: {
        id: appointmentId,
      },
      include: {
        patient: true,
        doctor: true,
      },
    });

    if (!appointment) {
      throw new Error("Appointment not found");
    }

    // Verify the user is either the doctor or the patient for this appointment
    if (appointment.doctorId !== user.id && appointment.patientId !== user.id) {
      throw new Error("You are not authorized to cancel this appointment");
    }

    // Perform cancellation in a transaction
    if (appointment.status !== "SCHEDULED") {
      throw new Error("Only scheduled appointments can be cancelled");
    }

    await db.$transaction(async (tx) => {
      // Update the appointment status to CANCELLED
      await tx.appointment.update({
        where: {
          id: appointmentId,
        },
        data: {
          status: "CANCELLED",
        },
      });

      // Always refund credits to patient and deduct from doctor
      // Create credit transaction for patient (refund)
      await tx.creditTransaction.create({
        data: {
          userId: appointment.patientId,
          amount: 2,
          type: "APPOINTMENT_DEDUCTION",
        },
      });

      // Create credit transaction for doctor (deduction)
      await tx.creditTransaction.create({
        data: {
          userId: appointment.doctorId,
          amount: -2,
          type: "APPOINTMENT_DEDUCTION",
        },
      });

      // Update patient's credit balance (increment)
      await tx.user.update({
        where: {
          id: appointment.patientId,
        },
        data: {
          credits: {
            increment: 2,
          },
        },
      });

      // Update doctor's credit balance (decrement)
      await tx.user.update({
        where: {
          id: appointment.doctorId,
        },
        data: {
          credits: {
            decrement: 2,
          },
        },
      });
    });

    revalidatePath("/doctor");
    revalidatePath("/appointments");
    revalidatePath("/doctors", "layout");

    return { success: true };
  } catch (error) {
    console.error("Failed to cancel appointment:", error);
    throw new Error("Failed to cancel appointment: " + error.message);
  }
}

/**
 * Add notes to an appointment
 */
export async function addAppointmentNotes(formData) {
  const { userId } = await auth();

  if (!userId) {
    throw new Error("Unauthorized");
  }

  try {
    const doctor = await db.user.findUnique({
      where: {
        clerkUserId: userId,
        role: "DOCTOR",
      },
    });

    if (!doctor) {
      throw new Error("Doctor not found");
    }

    const appointmentId = formData.get("appointmentId");
    const notes = formData.get("notes");

    if (!appointmentId || !notes) {
      throw new Error("Appointment ID and notes are required");
    }

    // Verify the appointment belongs to this doctor
    const appointment = await db.appointment.findUnique({
      where: {
        id: appointmentId,
        doctorId: doctor.id,
      },
    });

    if (!appointment) {
      throw new Error("Appointment not found");
    }

    // Update the appointment notes
    const updatedAppointment = await db.appointment.update({
      where: {
        id: appointmentId,
      },
      data: {
        notes,
      },
    });

    revalidatePath("/doctor");
    return { success: true, appointment: updatedAppointment };
  } catch (error) {
    console.error("Failed to add appointment notes:", error);
    throw new Error("Failed to update notes: " + error.message);
  }
}

/**
 * Mark an appointment as completed (only by doctor after end time)
 */
export async function markAppointmentCompleted(formData) {
  const { userId } = await auth();

  if (!userId) {
    throw new Error("Unauthorized");
  }

  try {
    const doctor = await db.user.findUnique({
      where: {
        clerkUserId: userId,
        role: "DOCTOR",
      },
    });

    if (!doctor) {
      throw new Error("Doctor not found");
    }

    const appointmentId = formData.get("appointmentId");

    if (!appointmentId) {
      throw new Error("Appointment ID is required");
    }

    // Find the appointment
    const appointment = await db.appointment.findUnique({
      where: {
        id: appointmentId,
        doctorId: doctor.id, // Ensure appointment belongs to this doctor
      },
      include: {
        patient: true,
      },
    });

    if (!appointment) {
      throw new Error("Appointment not found or not authorized");
    }

    // Check if appointment is currently scheduled
    if (appointment.status !== "SCHEDULED") {
      throw new Error("Only scheduled appointments can be marked as completed");
    }

    // Check if current time is after the appointment end time
    const now = new Date();
    const appointmentEndTime = new Date(appointment.endTime);

    if (now < appointmentEndTime) {
      throw new Error(
        "Cannot mark appointment as completed before the scheduled end time"
      );
    }

    // Update the appointment status to COMPLETED
    const updatedAppointment = await db.appointment.update({
      where: {
        id: appointmentId,
      },
      data: {
        status: "COMPLETED",
      },
    });

    revalidatePath("/doctor");
    return { success: true, appointment: updatedAppointment };
  } catch (error) {
    console.error("Failed to mark appointment as completed:", error);
    throw new Error(
      "Failed to mark appointment as completed: " + error.message
    );
  }
}
