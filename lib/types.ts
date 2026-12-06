export type ServiceType = "clinic" | "telehealth";
export type AppointmentStatus = "pending" | "confirmed" | "declined" | "done";

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
  city: string;
  area: string;
  facilityId: string;
  bio: string;
  experience: number;
  rating: number;
  reviews: number;
  services: ServiceType[];
  published: boolean;
}

export interface Facility {
  id: string;
  name: string;
  city: string;
  area: string;
  kind: string;
  published: boolean;
  latitude?: number;
  longitude?: number;
  locationVerified?: boolean;
}

export type ApplicationStatus = "pending" | "approved" | "declined";

export interface DoctorApplication {
  id: string;
  doctorName: string;
  specialty: string;
  facilityName: string;
  city: string;
  area: string;
  phone: string;
  licenseReference: string;
  bio: string;
  experience: number;
  services: ServiceType[];
  latitude: number;
  longitude: number;
  status: ApplicationStatus;
  submittedAt: string;
}

export interface ClinicLocation {
  id: string;
  name: string;
  city: string;
  area: string;
  kind: string;
  latitude: number;
  longitude: number;
  verified: boolean;
}

export interface Appointment {
  id: string;
  doctorId: string;
  patientName: string;
  phone: string;
  email: string;
  date: string;
  service: ServiceType;
  note: string;
  status: AppointmentStatus;
}

export interface DemoData {
  doctors: Doctor[];
  facilities: Facility[];
  appointments: Appointment[];
  applications: DoctorApplication[];
}
