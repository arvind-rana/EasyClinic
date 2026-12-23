"use client";

import { useMemo, useState } from "react";
import { Calendar, Stethoscope } from "lucide-react";
import { AppointmentCard } from "@/components/appointment-card";

const STATUS_TABS = [
  { key: "ALL", label: "All" },
  { key: "SCHEDULED", label: "Upcoming" },
  { key: "COMPLETED", label: "Completed" },
  { key: "CANCELLED", label: "Cancelled" },
];

export function PatientAppointmentsList({ appointments = [] }) {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [doctorFilter, setDoctorFilter] = useState("ALL");

  const statusCounts = useMemo(() => {
    const counts = {
      ALL: appointments.length,
      SCHEDULED: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };
    for (const appt of appointments) {
      if (counts[appt.status] !== undefined) {
        counts[appt.status] += 1;
      }
    }
    return counts;
  }, [appointments]);

  const doctorsList = useMemo(() => {
    const byDoctor = new Map();
    for (const appt of appointments) {
      if (!appt.doctor?.id) continue;
      if (!byDoctor.has(appt.doctor.id)) {
        byDoctor.set(appt.doctor.id, {
          id: appt.doctor.id,
          name: appt.doctor.name || "Doctor",
          count: 0,
        });
      }
      byDoctor.get(appt.doctor.id).count += 1;
    }
    return Array.from(byDoctor.values());
  }, [appointments]);

  const filteredAppointments = useMemo(() => {
    const statusPriority = { SCHEDULED: 0, COMPLETED: 1, CANCELLED: 2 };

    return appointments
      .filter((appt) => {
        const matchesStatus =
          statusFilter === "ALL" || appt.status === statusFilter;
        const matchesDoctor =
          doctorFilter === "ALL" || appt.doctor?.id === doctorFilter;
        return matchesStatus && matchesDoctor;
      })
      .slice()
      .sort((a, b) => {
        if (statusFilter === "ALL") {
          const priorityDiff =
            (statusPriority[a.status] ?? 9) - (statusPriority[b.status] ?? 9);
          if (priorityDiff !== 0) return priorityDiff;
        }
        return new Date(a.startTime) - new Date(b.startTime);
      });
  }, [appointments, doctorFilter, statusFilter]);

  return (
    <div className="space-y-5">
      {/* Status & Doctor Filters */}
      <div className="space-y-3 rounded-lg border border-emerald-900/20 bg-card/50 p-3.5">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => {
            const isActive = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                  isActive
                    ? "bg-emerald-600 text-white border-emerald-500"
                    : "bg-background border-emerald-900/25 text-muted-foreground hover:text-white hover:border-emerald-700/40"
                }`}
              >
                {tab.label} ({statusCounts[tab.key]})
              </button>
            );
          })}
        </div>

        {doctorsList.length > 0 && appointments.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-900/20">
            <span className="flex items-center text-xs text-muted-foreground mr-1">
              <Stethoscope className="h-3.5 w-3.5 mr-1 text-emerald-400" />
              Doctor:
            </span>
            <button
              type="button"
              onClick={() => setDoctorFilter("ALL")}
              className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                doctorFilter === "ALL"
                  ? "bg-emerald-950/60 text-emerald-300 border-emerald-700/60"
                  : "bg-background border-emerald-900/25 text-muted-foreground hover:text-white"
              }`}
            >
              All Doctors
            </button>
            {doctorsList.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => setDoctorFilter(doc.id)}
                className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                  doctorFilter === doc.id
                    ? "bg-emerald-950/60 text-emerald-300 border-emerald-700/60"
                    : "bg-background border-emerald-900/25 text-muted-foreground hover:text-white"
                }`}
              >
                Dr. {doc.name} ({doc.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Appointments List */}
      {filteredAppointments.length === 0 ? (
        <div className="rounded-lg border border-border bg-card/40 p-10 text-center space-y-2">
          <Calendar className="mx-auto h-10 w-10 text-muted-foreground/60" />
          <h3 className="text-base font-semibold text-white">
            No matching appointments
          </h3>
          <p className="text-xs text-muted-foreground">
            Try switching the status or doctor filter above.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAppointments.map((appointment) => (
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
