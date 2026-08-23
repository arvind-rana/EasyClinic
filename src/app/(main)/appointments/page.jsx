import { getPatientAppointments } from "../../../../action/patient";
import { getCurrentUser } from "../../../../action/onboarding";
import { redirect } from "next/navigation";
import { Calendar } from "lucide-react";
import { AppointmentCard } from "@/components/appointment-card";

export default async function PatientAppointmentsPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/sign-in");
  }

  const { appointments, error } = await getPatientAppointments();

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white tracking-tight">
          My Appointments
        </h1>
        <p className="text-muted-foreground mt-1">
          Manage your scheduled video consultations and view past appointment details.
        </p>
      </div>

      {error ? (
        <div className="rounded-md border border-red-500/20 bg-red-500/10 p-4 text-red-400">
          {error}
        </div>
      ) : !appointments || appointments.length === 0 ? (
        <div className="rounded-lg border border-border bg-card/40 p-12 text-center space-y-3">
          <Calendar className="mx-auto h-12 w-12 text-muted-foreground/60" />
          <h3 className="text-xl font-semibold text-white">No appointments found</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            You haven't scheduled any appointments yet. Browse verified doctors to book your consultation.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {appointments.map((appointment) => (
            <AppointmentCard
              key={appointment.id}
              appointment={appointment}
              userRole="PATIENT"
            />
          ))}
        </div>
      )}
    </div>
  );
}
