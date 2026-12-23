"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, Ban, Loader2, User, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { updateDoctorActiveStatus } from "../../../../../action/admin";
import useFetch from "../../../../../hooks/use-fetch";
import { toast } from "sonner";
import { DoctorAvailabilityList } from "@/components/doctor-availability-list";

export function VerifiedDoctors({ doctors }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState("ALL");
  const [targetDoctor, setTargetDoctor] = useState(null);
  const [actionType, setActionType] = useState(null);

  const {
    loading,
    data,
    fn: submitStatusUpdate,
  } = useFetch(updateDoctorActiveStatus);

  const filteredDoctors = doctors.filter((doctor) => {
    const query = searchTerm.toLowerCase();
    const name = doctor.name ? doctor.name.toLowerCase() : "";
    const specialty = doctor.specialty ? doctor.specialty.toLowerCase() : "";
    const email = doctor.email ? doctor.email.toLowerCase() : "";
    const matchesSearch =
      name.includes(query) ||
      specialty.includes(query) ||
      email.includes(query);

    const hasSchedule = (doctor.availabilities?.length || 0) > 0;
    const matchesAvailability =
      availabilityFilter === "ALL" ||
      (availabilityFilter === "AVAILABLE" && hasSchedule) ||
      (availabilityFilter === "NONE" && !hasSchedule);

    return matchesSearch && matchesAvailability;
  });

  const handleStatusChange = async (doctor, suspend) => {
    const confirmed = window.confirm(
      `Are you sure you want to ${suspend ? "suspend" : "reinstate"} ${
        doctor.name
      }?`
    );
    if (!confirmed || loading) return;

    const formData = new FormData();
    formData.append("doctorId", doctor.id);
    formData.append("suspend", suspend ? "true" : "false");

    setTargetDoctor(doctor);
    setActionType(suspend ? "SUSPEND" : "REINSTATE");

    await submitStatusUpdate(formData);
  };

  useEffect(() => {
    if (data?.success && targetDoctor && actionType) {
      const actionVerb = actionType === "SUSPEND" ? "Suspended" : "Reinstated";
      toast.success(`${actionVerb} ${targetDoctor.name} successfully!`);
      setTargetDoctor(null);
      setActionType(null);
    }
  }, [data]);

  return (
    <div>
      <Card className="bg-muted/20 border-emerald-900/20">
        <CardHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-xl font-bold text-white">
                  Manage Doctors ({filteredDoctors.length})
                </CardTitle>
                <CardDescription>
                  View and manage verified doctors and their schedules
                </CardDescription>
              </div>
              <div className="relative w-full md:w-64">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search doctors..."
                  className="pl-8 bg-background border-emerald-900/20"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { key: "ALL", label: `All (${doctors.length})` },
                {
                  key: "AVAILABLE",
                  label: `With Schedule (${
                    doctors.filter((d) => (d.availabilities?.length || 0) > 0)
                      .length
                  })`,
                },
                {
                  key: "NONE",
                  label: `No Schedule (${
                    doctors.filter((d) => (d.availabilities?.length || 0) === 0)
                      .length
                  })`,
                },
              ].map((filter) => (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() => setAvailabilityFilter(filter.key)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                    availabilityFilter === filter.key
                      ? "bg-emerald-600 text-white border-emerald-500"
                      : "bg-background border-emerald-900/25 text-muted-foreground hover:text-white hover:border-emerald-700/40"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {filteredDoctors.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {searchTerm
                ? "No doctors match your search criteria."
                : "No verified doctors available."}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredDoctors.map((doctor) => {
                const isSuspended = doctor.verificationStatus === "REJECTED";
                return (
                  <Card
                    key={doctor.id}
                    className="bg-background border-emerald-900/20 hover:border-emerald-700/30 transition-all"
                  >
                    <CardContent className="p-4">
                      <div className="flex flex-col gap-4">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="bg-emerald-900/20 border border-emerald-800/30 rounded-full p-2.5 shrink-0">
                              <User className="h-5 w-5 text-emerald-400" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-semibold text-white truncate">
                                {doctor.name || "Unnamed Doctor"}
                              </h3>
                              <p className="text-sm text-muted-foreground">
                                {doctor.specialty || "General"} •{" "}
                                {doctor.experience ?? 0} years experience
                              </p>
                              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                                {doctor.email || "No email"}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
                            {isSuspended ? (
                              <>
                                <Badge
                                  variant="outline"
                                  className="bg-red-900/20 border-red-900/30 text-red-400"
                                >
                                  Suspended
                                </Badge>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    handleStatusChange(doctor, false)
                                  }
                                  disabled={loading}
                                  className="border-emerald-900/30 hover:bg-muted/80"
                                >
                                  {loading && targetDoctor?.id === doctor.id ? (
                                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                                  ) : (
                                    <Check className="h-4 w-4 mr-1" />
                                  )}
                                  Reinstate
                                </Button>
                              </>
                            ) : (
                              <>
                                <Badge
                                  variant="outline"
                                  className="bg-emerald-900/20 border-emerald-900/30 text-emerald-400"
                                >
                                  Active
                                </Badge>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleStatusChange(doctor, true)}
                                  disabled={loading}
                                  className="border-red-900/30 hover:bg-red-900/10 text-red-400"
                                >
                                  {loading && targetDoctor?.id === doctor.id ? (
                                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                                  ) : (
                                    <Ban className="h-4 w-4 mr-1" />
                                  )}
                                  Suspend
                                </Button>
                              </>
                            )}
                          </div>
                        </div>

                        <DoctorAvailabilityList
                          availabilities={doctor.availabilities}
                          label="Scheduled Availability"
                          emptyText="No upcoming availability set"
                        />
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}