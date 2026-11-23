"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/prisma";

export async function updateOwnProfile(input) {
  const { userId } = await auth();
  if (!userId) throw new Error("You must be signed in to update your profile");

  const name = typeof input?.name === "string" ? input.name.trim() : "";
  if (name.length < 2 || name.length > 100) {
    throw new Error("Enter a name between 2 and 100 characters");
  }

  const user = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (!user) throw new Error("Your profile could not be found");

  const updateData = { name };
  let requiresReview = false;

  if (user.role === "DOCTOR") {
    const specialty = typeof input.specialty === "string" ? input.specialty.trim() : "";
    const credentialUrl = typeof input.credentialUrl === "string" ? input.credentialUrl.trim() : "";
    const description = typeof input.description === "string" ? input.description.trim() : "";
    if (input.experience === "" || input.experience === null || input.experience === undefined) {
      throw new Error("Enter your years of experience");
    }
    const experience = Number(input.experience);

    if (!specialty || specialty.length > 80) {
      throw new Error("Enter a valid medical specialty");
    }
    if (!Number.isInteger(experience) || experience < 0 || experience > 80) {
      throw new Error("Experience must be a whole number from 0 to 80");
    }
    if (!credentialUrl || credentialUrl.length > 500) {
      throw new Error("Enter a valid credential link");
    }
    try {
      const parsedCredentialUrl = new URL(credentialUrl);
      if (!['http:', 'https:'].includes(parsedCredentialUrl.protocol)) throw new Error();
    } catch {
      throw new Error("Credential link must start with https:// or http://");
    }
    if (!description || description.length > 2000) {
      throw new Error("Professional bio is required and must be under 2,000 characters");
    }

    requiresReview =
      specialty !== user.specialty || credentialUrl !== user.credentialUrl;
    Object.assign(updateData, {
      specialty,
      experience,
      credentialUrl,
      description,
      ...(requiresReview ? { verificationStatus: "PENDING" } : {}),
    });
  }

  const [firstName, ...lastNameParts] = name.split(/\s+/);
  const lastName = lastNameParts.join(" ");

  try {
    const clerk = await clerkClient();
    await clerk.users.updateUser(userId, { firstName, lastName });
    await db.user.update({ where: { clerkUserId: userId }, data: updateData });
  } catch (error) {
    console.error("Failed to update profile:", error);
    throw new Error(error?.message || "Your profile could not be updated");
  }

  revalidatePath("/profile");
  revalidatePath("/doctor");
  revalidatePath("/doctors");
  revalidatePath("/");

  return { success: true, requiresReview };
}
