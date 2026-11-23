"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Save, Stethoscope, UserRound } from "lucide-react";
import { updateOwnProfile } from "../../../../../action/profile";
import useFetch from "../../../../../hooks/use-fetch";
import { SPECIALTIES } from "@/lib/specialities";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function ProfileEditor({ profile }) {
  const router = useRouter();
  const { loading, data, fn: saveProfile } = useFetch(updateOwnProfile);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: profile.name || "",
      specialty: profile.specialty || "",
      experience: profile.experience ?? 0,
      credentialUrl: profile.credentialUrl || "",
      description: profile.description || "",
    },
  });

  useEffect(() => {
    if (data?.success) {
      toast.success(
        data.requiresReview
          ? "Profile saved. Your specialty or credential change was sent for review."
          : "Your profile has been updated."
      );
      router.refresh();
    }
  }, [data, router]);

  const onSubmit = async (values) => {
    await saveProfile(values);
  };

  return (
    <Card className="border-emerald-900/20 bg-card/80">
      <CardHeader className="border-b border-border px-6 pb-5">
        <CardTitle className="flex items-center gap-2 text-xl text-white">
          {profile.role === "DOCTOR" ? (
            <Stethoscope className="h-5 w-5 text-emerald-400" />
          ) : (
            <UserRound className="h-5 w-5 text-emerald-400" />
          )}
          Personal details
        </CardTitle>
        <CardDescription>
          Update the information shown on your EasyClinic account.
        </CardDescription>
      </CardHeader>

      <CardContent className="p-6">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="profileName">Full name</Label>
            <Input
              id="profileName"
              autoComplete="name"
              placeholder="Your first and last name"
              {...register("name", {
                required: "Your name is required",
                minLength: { value: 2, message: "Enter at least 2 characters" },
                maxLength: { value: 100, message: "Name must be under 100 characters" },
              })}
              className="border-emerald-900/30 bg-background"
            />
            {errors.name && <p className="text-sm text-red-400">{errors.name.message}</p>}
            <p className="text-xs text-muted-foreground">
              This name appears on your profile and appointment details.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="profileEmail">Email address</Label>
            <Input
              id="profileEmail"
              value={profile.email || ""}
              readOnly
              aria-describedby="email-help"
              className="border-emerald-900/20 bg-muted/30 text-muted-foreground"
            />
            <p id="email-help" className="text-xs text-muted-foreground">
              To change your email or password, use your account menu in the top navigation.
            </p>
          </div>

          {profile.role === "DOCTOR" && (
            <div className="space-y-5 border-t border-border pt-6">
              <div>
                <h3 className="font-semibold text-white">Professional profile</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  These details help patients understand your experience and care focus.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="specialty">Medical specialty</Label>
                <select
                  id="specialty"
                  {...register("specialty", { required: "Choose your specialty" })}
                  className="flex h-10 w-full rounded-md border border-emerald-900/30 bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <option value="">Select a specialty</option>
                  {SPECIALTIES.map(({ name }) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                  {profile.specialty && !SPECIALTIES.some(({ name }) => name === profile.specialty) && (
                    <option value={profile.specialty}>{profile.specialty}</option>
                  )}
                </select>
                {errors.specialty && <p className="text-sm text-red-400">{errors.specialty.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="experience">Years of experience</Label>
                <Input
                  id="experience"
                  type="number"
                  min="0"
                  max="80"
                  {...register("experience", {
                    valueAsNumber: true,
                    required: "Experience is required",
                    min: { value: 0, message: "Experience cannot be negative" },
                    max: { value: 80, message: "Enter a value under 80 years" },
                  })}
                  className="border-emerald-900/30 bg-background"
                />
                {errors.experience && <p className="text-sm text-red-400">{errors.experience.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="credentialUrl">Credential document link</Label>
                <Input
                  id="credentialUrl"
                  type="url"
                  placeholder="https://example.com/credential.pdf"
                  {...register("credentialUrl", { required: "Credential link is required" })}
                  className="border-emerald-900/30 bg-background"
                />
                {errors.credentialUrl && <p className="text-sm text-red-400">{errors.credentialUrl.message}</p>}
                <p className="text-xs text-muted-foreground">
                  Specialty or credential changes are reviewed before your verified profile is updated.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Professional introduction</Label>
                <Textarea
                  id="description"
                  rows={5}
                  maxLength={2000}
                  placeholder="Share your approach to care and what patients can expect..."
                  {...register("description", {
                    required: "Add a short professional introduction",
                    maxLength: { value: 2000, message: "Keep your introduction under 2,000 characters" },
                  })}
                  className="border-emerald-900/30 bg-background"
                />
                {errors.description && <p className="text-sm text-red-400">{errors.description.message}</p>}
              </div>
            </div>
          )}

          <div className="flex justify-end border-t border-border pt-5">
            <Button type="submit" disabled={loading} className="bg-emerald-600 text-white hover:bg-emerald-700">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {loading ? "Saving changes..." : "Save changes"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
