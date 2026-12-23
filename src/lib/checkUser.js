import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "./prisma";

const currentMonthTransactionInclude = () => ({
  transactions: {
    where: {
      type: "CREDIT_PURCHASE",
      // Only get transactions from current month
      createdAt: {
        gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
      },
    },
    orderBy: {
      createdAt: "desc",
    },
    take: 1,
  },
});

export const checkUser = async () => {
  try {
    const { userId } = await auth();

    if (!userId) {
      return null;
    }

    const transactionInclude = currentMonthTransactionInclude();

    const loggedInUser = await db.user.findUnique({
      where: {
        clerkUserId: userId,
      },
      include: transactionInclude,
    });

    if (loggedInUser) {
      return loggedInUser;
    }

    const user = await currentUser();

    if (!user) {
      return null;
    }

    const primaryEmail =
      user.emailAddresses?.find(
        (address) => address.id === user.primaryEmailAddressId
      ) || user.emailAddresses?.[0];
    const email = primaryEmail?.emailAddress;

    if (!email) {
      console.error("Failed to check user: Clerk user has no email address");
      return null;
    }

    const name =
      [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
      user.username ||
      null;

    // If a verified email already exists in the DB (e.g. from a previous Clerk setup),
    // link it to the active Clerk user ID rather than failing on unique email constraint.
    const existingByEmail = await db.user.findUnique({
      where: { email },
      include: transactionInclude,
    });

    if (existingByEmail) {
      if (primaryEmail?.verification?.status === "verified") {
        return await db.user.update({
          where: { id: existingByEmail.id },
          data: {
            clerkUserId: user.id,
            imageUrl: user.imageUrl || existingByEmail.imageUrl,
          },
          include: transactionInclude,
        });
      }

      return null;
    }

    try {
      const newUser = await db.user.create({
        data: {
          clerkUserId: user.id,
          name,
          imageUrl: user.imageUrl,
          email,
          transactions: {
            create: {
              type: "CREDIT_PURCHASE",
              packageId: "free_user",
              amount: 0,
            },
          },
        },
        include: transactionInclude,
      });

      return newUser;
    } catch (createError) {
      if (createError?.code === "P2002") {
        const concurrentUser = await db.user.findUnique({
          where: { clerkUserId: user.id },
          include: transactionInclude,
        });
        if (concurrentUser) {
          return concurrentUser;
        }
      }
      throw createError;
    }
  } catch (error) {
    if (
      error?.digest === "DYNAMIC_SERVER_USAGE" ||
      String(error?.digest || "").startsWith("NEXT_")
    ) {
      throw error;
    }
    console.error("Failed to check user:", error);
    return null;
  }
};
