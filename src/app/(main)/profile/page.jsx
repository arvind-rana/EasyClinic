import { redirect } from "next/navigation";
import Image from "next/image";
import { getCurrentUser } from "../../../../action/onboarding";
import { ProfileEditor } from "./_components/profile-editor";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CalendarDays, ShieldCheck, UserRound } from "lucide-react";
import { format } from "date-fns";

const roleLabels = {
  PATIENT: "Patient",
  DOCTOR: "Doctor",
  ADMIN: "Administrator",
  UNASSIGNED: "Profile not completed",
};

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  return (
    <div className="container mx-auto max-w-5xl px-4 pb-16 pt-24">
      <div className="mb-8">
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-400">
          Account
        </p>
        <h1 className="mt-2 text-3xl font-bold text-white sm:text-4xl">
          Your profile
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Keep your personal information current and review the details linked to your EasyClinic account.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(260px,0.8fr)]">
        <ProfileEditor profile={user} />

        <aside className="space-y-5">
          <Card className="border-emerald-900/20 bg-card/80">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-emerald-800/40 bg-emerald-950/50">
                  {user.imageUrl ? (
                    <Image src={user.imageUrl} alt="Your profile" width={64} height={64} className="h-full w-full object-cover" />
                  ) : (
                    <UserRound className="h-7 w-7 text-emerald-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-semibold text-white">{user.name || "Your profile"}</h2>
                  <p className="truncate text-sm text-muted-foreground">{user.email}</p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <Badge variant="outline" className="border-emerald-800/50 text-emerald-300">
                  {roleLabels[user.role] || "Member"}
                </Badge>
                {user.role === "DOCTOR" && user.verificationStatus && (
                  <Badge variant="outline" className="border-slate-700 text-slate-200">
                    <ShieldCheck className="mr-1 h-3 w-3" />
                    {user.verificationStatus === "VERIFIED" ? "Verified" : user.verificationStatus.toLowerCase()}
                  </Badge>
                )}
              </div>

              <div className="mt-6 space-y-4 border-t border-border pt-5 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Member since</span>
                  <span className="text-right text-white">{format(new Date(user.createdAt), "MMM d, yyyy")}</span>
                </div>
                {user.role !== "ADMIN" && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Credit balance</span>
                    <span className="text-right font-medium text-emerald-300">{user.credits} credits</span>
                  </div>
                )}
                {user.role === "DOCTOR" && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Specialty</span>
                    <span className="text-right text-white">{user.specialty || "Not set"}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-emerald-900/20 bg-emerald-950/20">
            <CardContent className="flex gap-3 p-5">
              <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div>
                <h3 className="font-medium text-white">Account security</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  Email, password, and profile photo are managed securely from the account menu in the top navigation.
                </p>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
