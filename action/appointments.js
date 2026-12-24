"use server";

import { db } from "@/lib/prisma";
import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { deductCreditsForAppointment } from "./credits";
import { Vonage } from "@vonage/server-sdk";
import { addMinutes, isBefore } from "date-fns";
import { Auth } from "@vonage/auth";
import { createPrivateKey } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

// Helper to format multiline RSA private keys from environment variables or file paths
function formatPrivateKey(key) {
  if (!key) return "";
  let formatted = key.trim();
  if (
    (formatted.startsWith('"') && formatted.endsWith('"')) ||
    (formatted.startsWith("'") && formatted.endsWith("'"))
  ) {
    formatted = formatted.slice(1, -1);
  }

  // Support pointing VONAGE_PRIVATE_KEY to a .key file path (e.g. src/lib/private.key)
  if (!formatted.includes("BEGIN") && !formatted.includes("\\n") && !formatted.includes("\n")) {
    const resolvedPath = path.isAbsolute(formatted)
      ? formatted
      : path.resolve(process.cwd(), formatted);
    if (existsSync(resolvedPath)) {
      formatted = readFileSync(resolvedPath, "utf8");
    }
  }

  formatted = formatted.replace(/\\n/g, "\n").replace(/\r\n/g, "\n").trim();

  // Normalize PEM body whitespace so values split across .env lines remain valid.
  const pemMatch = formatted.match(/^(-----BEGIN [^-]+-----)([\s\S]*?)(-----END [^-]+-----)$/);
  if (pemMatch) {
    formatted = `${pemMatch[1]}\n${pemMatch[2].replace(/\s+/g, "")}\n${pemMatch[3]}`;
  }

  // Detect truncated multiline PEM keys from unquoted .env entries
  if (
    (formatted.includes("BEGIN PRIVATE KEY") && !formatted.includes("END PRIVATE KEY")) ||
    (formatted.includes("BEGIN RSA PRIVATE KEY") && !formatted.includes("END RSA PRIVATE KEY"))
  ) {
    throw new Error(
      "VONAGE_PRIVATE_KEY in .env is truncated (missing END PRIVATE KEY). Wrap multi-line keys in double quotes or replace line breaks with \\n on a single line."
    );
  }

  // If missing standard PEM header/footer, wrap key automatically
  if (
    !formatted.includes("BEGIN PRIVATE KEY") &&
    !formatted.includes("BEGIN RSA PRIVATE KEY")
  ) {
    formatted = `-----BEGIN PRIVATE KEY-----\n${formatted}\n-----END PRIVATE KEY-----`;
  }
  return formatted;
}

// Next.js dotenv parsing can stop at the first physical newline in a quoted
// PEM value. Recover the complete value from the env file in that case.
function getConfiguredPrivateKey() {
  const envValue = process.env.VONAGE_PRIVATE_KEY;
  if (envValue && envValue.includes("END PRIVATE KEY")) {
    return envValue;
  }

  for (const envFile of [".env", ".env.local"]) {
    const envPath = path.resolve(process.cwd(), envFile);
    if (!existsSync(envPath)) continue;

    const contents = readFileSync(envPath, "utf8");
    const match = contents.match(/^VONAGE_PRIVATE_KEY\s*=\s*["']([\s\S]*?)["']\s*$/m);
    if (match?.[1]?.includes("END PRIVATE KEY")) {
      return match[1];
    }
  }

  return envValue;
}

// Helper to initialize Vonage Video API client dynamically with env validation
function getVonageClient() {
  // Video authentication uses an Application ID + that application's private key.
  // Prefer the server-only name, but keep the existing public name for compatibility.
  const appId = (
    process.env.VONAGE_APPLICATION_ID ||
    process.env.NEXT_PUBLIC_VONAGE_APPLICATION_ID
  )?.trim();
  const rawPrivateKey = getConfiguredPrivateKey();

  if (
    !appId ||
    !rawPrivateKey ||
    appId === "your_vonage_application_id_here" ||
    rawPrivateKey === "your_vonage_private_key_here"
  ) {
    throw new Error(
      "Vonage Video API credentials are missing or unconfigured in .env file. Please set NEXT_PUBLIC_VONAGE_APPLICATION_ID and VONAGE_PRIVATE_KEY."
    );
  }

  const formattedPrivateKey = formatPrivateKey(rawPrivateKey);

  try {
    createPrivateKey(formattedPrivateKey);
  } catch (keyError) {
    throw new Error(
      `Invalid VONAGE_PRIVATE_KEY (${keyError.message}). Ensure you copied the full private key from your Vonage application and formatted it properly in .env.`
    );
  }

  const credentials = new Auth({
    applicationId: appId,
    privateKey: formattedPrivateKey,
  });

  return new Vonage(credentials);
}

function getVonageOperationError(error, operation) {
  if (error?.response?.status === 401) {
    return `Vonage rejected the credentials while ${operation} (401). Video requires a Vonage Application ID and the private key downloaded from that exact same Video application. The value must not be an account API key. Rotate the key if it was exposed.`;
  }

  return `${operation}: ${error?.message || "Unknown Vonage error"}`;
}

/**
 * Book a new appointment with a doctor
 */
export async function bookAppointment(formData) {
  const { userId } = await auth();

  if (!userId) {
    throw new Error("Unauthorized");
  }

  try {
    // Get the patient user
    const patient = await db.user.findUnique({
      where: {
        clerkUserId: userId,
        role: "PATIENT",
      },
    });

    if (!patient) {
      throw new Error("Patient not found");
    }

    // Parse form data
    const doctorId = formData.get("doctorId");
    const startTime = new Date(formData.get("startTime"));
    const endTime = new Date(formData.get("endTime"));
    const patientDescription = formData.get("description") || null;

    // Validate input
    if (
      !doctorId ||
      Number.isNaN(startTime.getTime()) ||
      Number.isNaN(endTime.getTime())
    ) {
      throw new Error("Doctor, start time, and end time are required");
    }

    if (startTime <= new Date() || endTime <= startTime) {
      throw new Error("Choose a future appointment time");
    }
    if (endTime.getTime() - startTime.getTime() !== 30 * 60 * 1000) {
      throw new Error("Appointments must be 30 minutes long");
    }

    // Check if the doctor exists and is verified
    const doctor = await db.user.findUnique({
      where: {
        id: doctorId,
        role: "DOCTOR",
        verificationStatus: "VERIFIED",
      },
    });

    if (!doctor) {
      throw new Error("Doctor not found or not verified");
    }

    const matchingAvailability = await db.availability.findFirst({
      where: {
        doctorId: doctor.id,
        status: "AVAILABLE",
        startTime: { lte: startTime },
        endTime: { gte: endTime },
      },
    });

    if (!matchingAvailability) {
      throw new Error("This time is no longer available. Please choose another slot.");
    }

    // Check if the patient has enough credits (2 credits per appointment)
    if (patient.credits < 2) {
      throw new Error("Insufficient credits to book an appointment");
    }

    // Check if the requested time slot is available
    const overlappingAppointment = await db.appointment.findFirst({
      where: {
        doctorId: doctorId,
        status: "SCHEDULED",
        OR: [
          {
            // New appointment starts during an existing appointment
            startTime: {
              lte: startTime,
            },
            endTime: {
              gt: startTime,
            },
          },
          {
            // New appointment ends during an existing appointment
            startTime: {
              lt: endTime,
            },
            endTime: {
              gte: endTime,
            },
          },
          {
            // New appointment completely overlaps an existing appointment
            startTime: {
              gte: startTime,
            },
            endTime: {
              lte: endTime,
            },
          },
        ],
      },
    });

    if (overlappingAppointment) {
      throw new Error("This time slot is already booked");
    }

    // Create a new Vonage Video API session
    const sessionId = await createVideoSession();

    // Atomically re-verify availability, check overlap, deduct credits, and create appointment
    const appointment = await db.$transaction(async (tx) => {
      const activeAvailability = await tx.availability.findFirst({
        where: {
          doctorId: doctor.id,
          status: "AVAILABLE",
          startTime: { lte: startTime },
          endTime: { gte: endTime },
        },
      });

      if (!activeAvailability) {
        throw new Error(
          "This time is no longer available. Please choose another slot."
        );
      }

      const concurrentBooking = await tx.appointment.findFirst({
        where: {
          doctorId: doctor.id,
          status: "SCHEDULED",
          startTime: { lt: endTime },
          endTime: { gt: startTime },
        },
      });

      if (concurrentBooking) {
        throw new Error("This time slot is already booked");
      }

      const { success, error } = await deductCreditsForAppointment(
        patient.id,
        doctor.id,
        tx
      );

      if (!success) {
        throw new Error(error || "Failed to deduct credits");
      }

      return tx.appointment.create({
        data: {
          patientId: patient.id,
          doctorId: doctor.id,
          startTime,
          endTime,
          patientDescription,
          status: "SCHEDULED",
          videoSessionId: sessionId, // Store the Vonage session ID
        },
      });
    });

    revalidatePath("/appointments");
    revalidatePath("/doctor");
    revalidatePath("/doctors", "layout");
    revalidatePath("/admin");
    return { success: true, appointment: appointment };
  } catch (error) {
    console.error("Failed to book appointment:", error);
    throw new Error("Failed to book appointment:" + error.message);
  }
}

/**
 * Generate a Vonage Video API session
 */
async function createVideoSession() {
  try {
    const vonage = getVonageClient();
    const session = await vonage.video.createSession({ mediaMode: "routed" });
    return session.sessionId;
  } catch (error) {
    throw new Error(getVonageOperationError(error, "creating a video session"));
  }
}

/**
 * Generate a token for a video session
 * This will be called when either doctor or patient is about to join the call
 */
export async function generateVideoToken(formData) {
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

    // Find the appointment and verify the user is part of it
    const appointment = await db.appointment.findUnique({
      where: {
        id: appointmentId,
      },
    });

    if (!appointment) {
      throw new Error("Appointment not found");
    }

    // Verify the user is either the doctor or the patient for this appointment
    if (appointment.doctorId !== user.id && appointment.patientId !== user.id) {
      throw new Error("You are not authorized to join this call");
    }

    // Verify the appointment is scheduled
    if (appointment.status !== "SCHEDULED") {
      throw new Error("This appointment is not currently scheduled");
    }

    // Verify the appointment is within a valid time range (e.g., starting 5 minutes before scheduled time)
    const now = new Date();
    const appointmentTime = new Date(appointment.startTime);
    const timeDifference = (appointmentTime - now) / (1000 * 60); // difference in minutes

    if (timeDifference > 30) {
      throw new Error(
        "The call will be available 30 minutes before the scheduled time"
      );
    }

    // Generate a token for the video session
    // Token expires 2 hours after the appointment start time
    const appointmentEndTime = new Date(appointment.endTime);
    const expirationTime =
      Math.floor(appointmentEndTime.getTime() / 1000) + 60 * 60; // 1 hour after end time

    // Use user's name and role as connection data
    const connectionData = JSON.stringify({
      name: user.name,
      role: user.role,
      userId: user.id,
    });

    // Ensure the appointment has a video session ID (create one if missing)
    const videoSessionId =
      appointment.videoSessionId || (await createVideoSession());

    // Generate the token with appropriate role and expiration
    const vonage = getVonageClient();
    const token = vonage.video.generateClientToken(videoSessionId, {
      role: "publisher", // Both doctor and patient can publish streams
      expireTime: expirationTime,
      data: connectionData,
    });

    // Update the appointment with the session ID and token
    await db.appointment.update({
      where: {
        id: appointmentId,
      },
      data: {
        videoSessionId,
        videoSessionToken: token,
      },
    });

    return {
      success: true,
      videoSessionId,
      token: token,
    };
  } catch (error) {
    console.error("Failed to generate video token:", error);
    throw new Error("Failed to generate video token:" + error.message);
  }
}

/**
 * Get doctor by ID
 */
export async function getDoctorById(doctorId) {
  try {
    const doctor = await db.user.findUnique({
      where: {
        id: doctorId,
        role: "DOCTOR",
        verificationStatus: "VERIFIED",
      },
    });

    if (!doctor) {
      throw new Error("Doctor not found");
    }

    return { doctor };
  } catch (error) {
    console.error("Failed to fetch doctor:", error);
    throw new Error("Failed to fetch doctor details");
  }
}

/**
 * Get available time slots from the doctor's dated availability windows
 */
export async function getAvailableTimeSlots(doctorId) {
  try {
    // Validate doctor existence and verification
    const doctor = await db.user.findUnique({
      where: {
        id: doctorId,
        role: "DOCTOR",
        verificationStatus: "VERIFIED",
      },
    });

    if (!doctor) {
      throw new Error("Doctor not found or not verified");
    }

    const now = new Date();
    const availabilities = await db.availability.findMany({
      where: {
        doctorId: doctor.id,
        status: "AVAILABLE",
        endTime: { gt: now },
      },
      orderBy: { startTime: "asc" },
    });

    if (availabilities.length === 0) {
      throw new Error("No availability set by doctor");
    }

    const lastAvailabilityEnd = availabilities[availabilities.length - 1].endTime;
    const existingAppointments = await db.appointment.findMany({
      where: {
        doctorId: doctor.id,
        status: "SCHEDULED",
        startTime: { lt: lastAvailabilityEnd },
        endTime: { gt: now },
      },
    });

    const availableSlots = [];

    for (const availability of availabilities) {
      const availabilityStart = new Date(availability.startTime);
      const end = new Date(availability.endTime);

      let current = new Date(availabilityStart);
      while (current <= now) {
        current = addMinutes(current, 30);
      }

      while (
        isBefore(addMinutes(current, 30), end) ||
        +addMinutes(current, 30) === +end
      ) {
        const next = addMinutes(current, 30);

        const overlaps = existingAppointments.some((appointment) => {
          const aStart = new Date(appointment.startTime);
          const aEnd = new Date(appointment.endTime);

          return (
            (current >= aStart && current < aEnd) ||
            (next > aStart && next <= aEnd) ||
            (current <= aStart && next >= aEnd)
          );
        });

        if (!overlaps) {
          availableSlots.push({
            startTime: current.toISOString(),
            endTime: next.toISOString(),
          });
        }

        current = next;
      }
    }

    return { slots: availableSlots };
  } catch (error) {
    console.error("Failed to fetch available slots:", error);
    throw new Error("Failed to fetch available time slots: " + error.message);
  }
}
