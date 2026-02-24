import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException
} from '@nestjs/common';
import {
  DriverApplicationStatus,
  DriverProfile,
  DriverProfileStatus,
  Role,
  User,
  UserStatus,
  VehicleType
} from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { RegisterStudentDto } from './dto/register-student.dto';
import { ApplyDriverDto } from './dto/apply-driver.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService
  ) {}

  async registerStudent(dto: RegisterStudentDto) {
    const existing = await this.prisma.user.findUnique({
      where: { username: dto.username }
    });
    if (existing) {
      throw new ConflictException('El nombre de usuario ya existe');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        role: Role.STUDENT,
        username: dto.username,
        passwordHash,
        passwordPlain: dto.password,
        fullName: dto.fullName,
        phone: dto.phone
      }
    });

    return { id: user.id, username: user.username, role: user.role };
  }

  async applyDriver(
    dto: ApplyDriverDto,
    files: {
      cedulaFile?: Array<{ filename: string }>;
      licenciaFile?: Array<{ filename: string }>;
      driverPhoto?: Array<{ filename: string }>;
      vehiclePhoto?: Array<{ filename: string }>;
    }
  ) {
    const hasPending = await this.prisma.driverApplication.findFirst({
      where: {
        OR: [{ cedula: dto.cedula }, { placa: dto.placa.toUpperCase() }],
        status: DriverApplicationStatus.PENDING
      }
    });

    if (hasPending) {
      throw new ConflictException('Ya existe una solicitud pendiente con esa cedula o placa');
    }

    const parsedSeats = Number(dto.seatCount);
    const vehicleType = dto.vehicleType as VehicleType;

    this.validateWhatsapp(dto.phone, dto.hasWhatsapp);
    this.validatePlate(vehicleType, dto.placa);
    this.validateSeats(vehicleType, parsedSeats);

    const cedulaFile = files.cedulaFile?.[0];
    const licenciaFile = files.licenciaFile?.[0];
    const driverPhoto = files.driverPhoto?.[0];
    const vehiclePhoto = files.vehiclePhoto?.[0];

    if (!cedulaFile || !licenciaFile || !driverPhoto || !vehiclePhoto) {
      throw new BadRequestException(
        'Debes adjuntar cedula, licencia, foto 3x4 del conductor y foto del vehiculo'
      );
    }

    const application = await this.prisma.driverApplication.create({
      data: {
        fullName: dto.fullName,
        phone: dto.phone,
        cedula: dto.cedula,
        licencia: dto.licencia,
        placa: dto.placa.toUpperCase(),
        vehicleType,
        seatCount: parsedSeats,
        vehicleDescription: dto.vehicleDescription,
        vehiclePhotoUrl: `/uploads/${vehiclePhoto.filename}`,
        driverPhotoUrl: `/uploads/${driverPhoto.filename}`,
        cedulaFileUrl: `/uploads/${cedulaFile.filename}`,
        licenciaFileUrl: `/uploads/${licenciaFile.filename}`
      }
    });

    return { id: application.id, status: application.status };
  }

  async login(dto: LoginDto) {
    const username = dto.username.trim();
    const password = dto.password.trim();
    const user = await this.prisma.user.findUnique({
      where: { username },
      include: { driverProfile: true }
    });

    if (!user?.passwordHash) {
      throw new UnauthorizedException('Credenciales invalidas');
    }

    if (user.status === UserStatus.INACTIVE) {
      if (user.role === Role.DRIVER) {
        throw new UnauthorizedException('Conductor suspendido por el admin');
      }
      throw new UnauthorizedException('Usuario inactivo');
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedException('Credenciales invalidas');
    }

    if (user.role === Role.DRIVER) {
      this.ensureDriverApproved(user, user.driverProfile);
    }

    const payload = { sub: user.id, role: user.role, username: user.username };

    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: {
        id: user.id,
        role: user.role,
        username: user.username,
        fullName: user.fullName,
        phone: user.phone
      }
    };
  }

  async me(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        driverProfile: true
      }
    });

    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado');
    }

    return {
      id: user.id,
      role: user.role,
      username: user.username,
      fullName: user.fullName,
      phone: user.phone,
      driverProfile: user.driverProfile
    };
  }

  private ensureDriverApproved(user: User, profile: DriverProfile | null) {
    if (user.role !== Role.DRIVER || !profile || profile.status !== DriverProfileStatus.APPROVED) {
      throw new UnauthorizedException('Conductor no aprobado');
    }
  }

  private validateWhatsapp(phone: string, hasWhatsapp: string) {
    if (hasWhatsapp !== 'true') {
      throw new BadRequestException('Debes confirmar que el numero tiene WhatsApp');
    }

    if (!/^\d{10}$/.test(phone)) {
      throw new BadRequestException('El celular debe tener 10 digitos');
    }
  }

  private validatePlate(vehicleType: VehicleType, plate: string) {
    const normalized = plate.toUpperCase();
    const carPattern = /^[A-Z]{3}\d{3}$/;
    const motoPattern = /^[A-Z]{3}\d{2}[A-Z]$/;

    if (vehicleType === VehicleType.CARRO && !carPattern.test(normalized)) {
      throw new BadRequestException('Placa de carro invalida. Ejemplo: ABC123');
    }

    if (vehicleType === VehicleType.MOTO && !motoPattern.test(normalized)) {
      throw new BadRequestException('Placa de moto invalida. Ejemplo: ABC12D');
    }
  }

  private validateSeats(vehicleType: VehicleType, seats: number) {
    if (!Number.isInteger(seats) || seats <= 0) {
      throw new BadRequestException('Debes ingresar un numero entero de asientos');
    }

    if (vehicleType === VehicleType.MOTO && seats !== 1) {
      throw new BadRequestException('Para moto, los asientos disponibles deben ser 1');
    }

    if (vehicleType === VehicleType.CARRO && seats > 4) {
      throw new BadRequestException('Para carro, el maximo de asientos disponibles es 4');
    }
  }
}
