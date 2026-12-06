export type Role = 'PATIENT' | 'PROVIDER' | 'ADMIN'

export type AppointmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'NO_SHOW'

export interface User {
  id: number
  name: string
  role: Role
}

export interface AuthResponse {
  access_token: string
  user: User
}

export interface Specialty {
  id: number
  name: string
}

export interface Provider {
  id: number
  bio: string | null
  slotMinutes: number
  specialty: Specialty
  user: { id: number; name: string }
}

export interface Slot {
  startTime: string // ISO timestamp (UTC)
  endTime: string
}

export interface SlotsResponse {
  date: string
  providerId: number
  slotMinutes: number
  slots: Slot[]
}

export interface Appointment {
  id: number
  startTime: string
  endTime: string
  status: AppointmentStatus
  reason: string | null
  provider: { id: number; specialty: Specialty; user: { id: number; name: string } }
  patient: { id: number; name: string }
}

export interface AvailabilityWindow {
  id: number
  dayOfWeek: number
  startTime: string
  endTime: string
}

export interface Stats {
  days: number
  total: number
  byStatus: Record<AppointmentStatus, number>
  noShowRate: number | null
  perDay: { date: string; count: number }[]
  bySpecialty: { name: string; count: number }[]
  byHour: { hour: number; count: number }[]
}