import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException
} from '@nestjs/common';
import {
  DriverApplicationStatus,
  DriverProfileStatus,
  Role,
  UserStatus
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async listApplications(status?: 'PENDING' | 'APPROVED' | 'REJECTED') {
    return this.prisma.driverApplication.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' }
    });
  }

  async getApplication(id: number) {
    const application = await this.prisma.driverApplication.findUnique({ where: { id } });
    if (!application) {
      throw new NotFoundException('Solicitud no encontrada');
    }
    return application;
  }

  async approveApplication(id: number, adminId: number) {
    const application = await this.prisma.driverApplication.findUnique({ where: { id } });
    if (!application) {
      throw new NotFoundException('Solicitud no encontrada');
    }

    if (application.status !== DriverApplicationStatus.PENDING) {
      throw new BadRequestException('Solo se pueden aprobar solicitudes pendientes');
    }

    const usernameBase = this.slugify(application.fullName).slice(0, 14) || 'driver';
    const username = await this.nextUniqueUsername(usernameBase);
    const plainPassword = this.randomPassword();
    const passwordHash = await bcrypt.hash(plainPassword, 10);

    const result = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          role: Role.DRIVER,
          status: UserStatus.ACTIVE,
          username,
          passwordHash,
          passwordPlain: plainPassword,
          fullName: application.fullName,
          phone: application.phone
        }
      });

      const driverProfile = await tx.driverProfile.create({
        data: {
          userId: user.id,
          applicationId: application.id,
          cedula: application.cedula,
          licencia: application.licencia,
          placa: application.placa,
          vehicleType: application.vehicleType,
          seatCount: application.seatCount,
          vehicleDescription: application.vehicleDescription,
          driverPhotoUrl: application.driverPhotoUrl,
          vehiclePhotoUrl: application.vehiclePhotoUrl,
          cedulaFileUrl: application.cedulaFileUrl,
          licenciaFileUrl: application.licenciaFileUrl,
          status: DriverProfileStatus.APPROVED
        }
      });

      await tx.driverApplication.update({
        where: { id: application.id },
        data: {
          status: DriverApplicationStatus.APPROVED,
          reviewedAt: new Date(),
          reviewedByAdminId: adminId
        }
      });

      return { user, driverProfile };
    });

    return {
      message: 'Solicitud aprobada',
      credentials: {
        username,
        password: plainPassword
      },
      driver: {
        userId: result.user.id,
        fullName: result.user.fullName,
        phone: result.user.phone,
        placa: result.driverProfile.placa,
        vehicleType: result.driverProfile.vehicleType
      }
    };
  }

  async rejectApplication(id: number, adminId: number) {
    const application = await this.prisma.driverApplication.findUnique({ where: { id } });
    if (!application) {
      throw new NotFoundException('Solicitud no encontrada');
    }

    if (application.status !== DriverApplicationStatus.PENDING) {
      throw new BadRequestException('Solo se pueden rechazar solicitudes pendientes');
    }

    await this.prisma.driverApplication.update({
      where: { id },
      data: {
        status: DriverApplicationStatus.REJECTED,
        reviewedAt: new Date(),
        reviewedByAdminId: adminId
      }
    });

    return { message: 'Solicitud rechazada' };
  }

  async getActiveDrivers() {
    return this.prisma.user.findMany({
      where: { role: Role.DRIVER, status: UserStatus.ACTIVE },
      select: {
        id: true,
        fullName: true,
        phone: true,
        username: true,
        status: true,
        driverProfile: {
          select: {
            cedula: true,
            licencia: true,
            placa: true,
            vehicleType: true,
            seatCount: true,
            vehicleDescription: true,
            driverPhotoUrl: true,
            vehiclePhotoUrl: true,
            cedulaFileUrl: true,
            licenciaFileUrl: true,
            status: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async listUsers() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        role: true,
        status: true,
        username: true,
        passwordHash: true,
        passwordPlain: true,
        fullName: true,
        phone: true,
        createdAt: true,
        driverProfile: {
          select: {
            cedula: true,
            placa: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async updateUser(userId: number, dto: UpdateUserDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (dto.status === UserStatus.INACTIVE && user.role === Role.ADMIN) {
      throw new BadRequestException('No puedes desactivar un administrador');
    }

    if (dto.username && dto.username !== user.username) {
      const existing = await this.prisma.user.findUnique({ where: { username: dto.username } });
      if (existing) {
        throw new ConflictException('El username ya existe');
      }
    }

    const passwordHash = dto.password ? await bcrypt.hash(dto.password, 10) : undefined;

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        fullName: dto.fullName ?? undefined,
        phone: dto.phone ?? undefined,
        username: dto.username ?? undefined,
        role: dto.role ?? undefined,
        status: dto.status ?? undefined,
        passwordHash,
        passwordPlain: dto.password ?? undefined
      }
    });
  }

  async suspendUser(userId: number, adminId: number) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (user.id === adminId) {
      throw new BadRequestException('No puedes suspender tu propio usuario');
    }

    if (user.role === Role.ADMIN) {
      throw new BadRequestException('No puedes suspender otro administrador');
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: { status: UserStatus.INACTIVE }
    });
  }

  async activateUser(userId: number) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: { status: UserStatus.ACTIVE }
    });
  }

  async deleteUser(userId: number, adminId: number) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (user.id === adminId) {
      throw new BadRequestException('No puedes eliminar tu propio usuario');
    }

    if (user.role === Role.ADMIN) {
      throw new BadRequestException('No puedes eliminar otro administrador');
    }

    await this.prisma.$transaction(async (tx) => {
      if (user.role === Role.DRIVER) {
        const profile = await tx.driverProfile.findUnique({ where: { userId: user.id } });
        if (profile) {
          await tx.driverProfile.delete({ where: { userId: user.id } });
        }

        await tx.route.deleteMany({ where: { driverUserId: user.id } });
      }

      if (user.role === Role.STUDENT) {
        await tx.reservation.deleteMany({ where: { studentUserId: user.id } });
      }

      await tx.user.delete({ where: { id: user.id } });
    });

    return { message: 'Usuario eliminado' };
  }

  private randomPassword() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let randomPart = '';
    for (let i = 0; i < 8; i += 1) {
      randomPart += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
    }
    return `Drv${randomPart}`;
  }

  private slugify(input: string) {
    return input
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '')
      .trim();
  }

  private async nextUniqueUsername(base: string): Promise<string> {
    let candidate = base;
    let index = 1;

    while (await this.prisma.user.findUnique({ where: { username: candidate } })) {
      candidate = `${base}${index}`;
      index += 1;
    }

    return candidate;
  }
}
