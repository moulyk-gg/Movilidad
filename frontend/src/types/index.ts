export type Role = 'STUDENT' | 'DRIVER' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'INACTIVE';

export interface AuthUser {
  id: number;
  role: Role;
  status?: UserStatus;
  username: string;
  fullName: string;
  phone: string;
}

export interface LoginResponse {
  accessToken: string;
  user: AuthUser;
}

export interface DriverApplication {
  id: number;
  fullName: string;
  phone: string;
  cedula: string;
  licencia: string;
  placa: string;
  vehicleType: 'MOTO' | 'CARRO';
  seatCount: number;
  vehicleDescription: string;
  driverPhotoUrl: string;
  vehiclePhotoUrl: string;
  cedulaFileUrl: string;
  licenciaFileUrl: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
}

export interface AdminUserItem {
  id: number;
  role: Role;
  status: UserStatus;
  username: string | null;
  passwordHash: string | null;
  passwordPlain?: string | null;
  fullName: string;
  phone: string;
  createdAt: string;
  driverProfile?: {
    cedula: string;
    placa: string;
  } | null;
}

export interface RouteItem {
  id: number;
  origin: string;
  destination: string;
  dayDate: string;
  time: string;
  weekdaySchedules?: Array<{ day: string; time: string }>;
  isActive?: boolean;
  description: string;
  capacityMax: number;
  seatsAvailable: number;
  status: 'AVAILABLE' | 'NOT_AVAILABLE' | 'FULL';
  driver?: {
    fullName: string;
    phone: string;
    driverProfile?: {
      vehicleType: string;
      placa: string;
      vehicleDescription?: string;
    };
  };
}
