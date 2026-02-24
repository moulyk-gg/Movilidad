import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException
} from '@nestjs/common';
import { ReservationStatus, RouteStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateDriverRouteDto, RouteWeekScheduleDto } from './dto/create-route.dto';
import { UpdateDriverRouteDto } from './dto/update-route.dto';

type Weekday = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY';
type WeekSchedule = { day: Weekday; time: string };

@Injectable()
export class DriverService {
  constructor(private readonly prisma: PrismaService) {}

  async getApplicationStatusByCedula(cedula: string) {
    const app = await this.prisma.driverApplication.findFirst({
      where: { cedula },
      orderBy: { createdAt: 'desc' }
    });

    if (!app) {
      throw new NotFoundException('No existe solicitud para esa cedula');
    }

    return { id: app.id, status: app.status, createdAt: app.createdAt };
  }

  async getApplicationStatusByUser(userId: number) {
    const profile = await this.prisma.driverProfile.findUnique({
      where: { userId },
      include: { application: true }
    });

    if (!profile) {
      throw new NotFoundException('Perfil de conductor no encontrado');
    }

    return {
      profileStatus: profile.status,
      profile: {
        vehicleType: profile.vehicleType,
        seatCount: profile.seatCount
      },
      application: profile.application
        ? {
            id: profile.application.id,
            status: profile.application.status,
            createdAt: profile.application.createdAt
          }
        : null
    };
  }

  async getDriverConfig(driverUserId: number) {
    const profile = await this.ensureDriverProfile(driverUserId);
    return {
      maxSeatsAllowed: Math.max(1, profile.seatCount)
    };
  }

  async getDriverRoutes(driverUserId: number) {
    const routes = await this.prisma.route.findMany({
      where: { driverUserId },
      orderBy: { dayDate: 'asc' }
    });
    return routes.map((route) => this.serializeRoute(route));
  }

  async createRoute(driverUserId: number, dto: CreateDriverRouteDto) {
    const profile = await this.ensureDriverProfile(driverUserId);
    const schedules = this.normalizeWeekSchedules(dto.weekdaySchedules);
    const nextRun = this.nextOccurrenceDateTime(schedules);
    this.validateCapacityByProfile(profile.seatCount, dto.capacityMax);

    const created = await this.prisma.route.create({
      data: {
        driverUserId,
        origin: dto.origin,
        destination: dto.destination,
        dayDate: nextRun,
        time: this.encodeWeekSchedules(schedules),
        description: dto.description,
        capacityMax: dto.capacityMax,
        seatsAvailable: dto.capacityMax,
        status: RouteStatus.AVAILABLE
      }
    });

    return this.serializeRoute(created);
  }

  async updateRoute(driverUserId: number, routeId: number, dto: UpdateDriverRouteDto) {
    const route = await this.ensureOwnedRoute(driverUserId, routeId);
    const profile = await this.ensureDriverProfile(driverUserId);
    const activeReservations = await this.countActiveReservations(routeId);

    const data: Record<string, unknown> = {};

    if (dto.origin !== undefined) data.origin = dto.origin;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.destination !== undefined) {
      data.destination = dto.destination;
    }

    if (dto.weekdaySchedules !== undefined) {
      const schedules = this.normalizeWeekSchedules(dto.weekdaySchedules);
      data.time = this.encodeWeekSchedules(schedules);
      data.dayDate = this.nextOccurrenceDateTime(schedules);
    }

    if (dto.capacityMax !== undefined) {
      this.validateCapacityByProfile(profile.seatCount, dto.capacityMax);

      if (dto.capacityMax < activeReservations) {
        throw new ConflictException('La capacidad no puede ser menor a reservas activas');
      }

      if (route.seatsAvailable > dto.capacityMax) {
        data.seatsAvailable = dto.capacityMax;
      }
      data.capacityMax = dto.capacityMax;
    }

    const updated = await this.prisma.route.update({
      where: { id: routeId },
      data
    });

    const recalculated = await this.recalculateRouteStatus(updated.id);
    return this.serializeRoute(recalculated);
  }

  async updateRouteStatus(driverUserId: number, routeId: number, status: RouteStatus) {
    await this.ensureOwnedRoute(driverUserId, routeId);
    const route = await this.prisma.route.update({
      where: { id: routeId },
      data: { status }
    });

    if (route.seatsAvailable <= 0) {
      const full = await this.prisma.route.update({
        where: { id: routeId },
        data: { status: RouteStatus.FULL }
      });
      return this.serializeRoute(full);
    }

    return this.serializeRoute(route);
  }

  async updateSeats(
    driverUserId: number,
    routeId: number,
    action: 'increment' | 'decrement',
    amount: number
  ) {
    const route = await this.ensureOwnedRoute(driverUserId, routeId);
    const activeReservations = await this.countActiveReservations(routeId);

    let nextSeats = route.seatsAvailable;
    if (action === 'increment') {
      nextSeats += amount;
      if (nextSeats > route.capacityMax) {
        throw new ConflictException('No puede superar la capacidad maxima');
      }
    } else {
      nextSeats -= amount;
      if (nextSeats < 0) {
        throw new ConflictException('No puede quedar en negativo');
      }
      if (nextSeats < activeReservations) {
        throw new ConflictException('No puede ser menor a reservas activas');
      }
    }

    await this.prisma.route.update({
      where: { id: routeId },
      data: { seatsAvailable: nextSeats }
    });

    const recalculated = await this.recalculateRouteStatus(routeId);
    return this.serializeRoute(recalculated);
  }

  async getRouteReservations(driverUserId: number, routeId: number) {
    await this.ensureOwnedRoute(driverUserId, routeId);

    return this.prisma.reservation.findMany({
      where: { routeId },
      include: {
        student: {
          select: {
            id: true,
            fullName: true,
            phone: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async removeReservationFromRoute(
    driverUserId: number,
    routeId: number,
    reservationId: number
  ) {
    await this.ensureOwnedRoute(driverUserId, routeId);

    return this.prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.findUnique({
        where: { id: reservationId },
        include: { route: true }
      });

      if (!reservation || reservation.routeId !== routeId) {
        throw new NotFoundException('Reserva no encontrada para esta ruta');
      }

      if (reservation.status === ReservationStatus.CANCELLED) {
        throw new BadRequestException('La reserva ya estaba cancelada');
      }

      await tx.reservation.update({
        where: { id: reservation.id },
        data: {
          status: ReservationStatus.CANCELLED,
          cancelledAt: new Date()
        }
      });

      const currentRoute = await tx.route.findUnique({ where: { id: routeId } });
      if (!currentRoute) {
        throw new NotFoundException('Ruta no encontrada');
      }

      const nextSeats = Math.min(currentRoute.capacityMax, currentRoute.seatsAvailable + 1);
      const nextStatus =
        currentRoute.status === RouteStatus.NOT_AVAILABLE
          ? RouteStatus.NOT_AVAILABLE
          : nextSeats > 0
            ? RouteStatus.AVAILABLE
            : RouteStatus.FULL;

      const updatedRoute = await tx.route.update({
        where: { id: routeId },
        data: {
          seatsAvailable: nextSeats,
          status: nextStatus
        }
      });

      return {
        message: 'Reserva removida por el conductor',
        reservationId: reservation.id,
        route: this.serializeRoute(updatedRoute)
      };
    });
  }

  private async ensureDriverProfile(userId: number) {
    const profile = await this.prisma.driverProfile.findUnique({ where: { userId } });
    if (!profile) {
      throw new ForbiddenException('Conductor no aprobado');
    }
    return profile;
  }

  private async ensureOwnedRoute(driverUserId: number, routeId: number) {
    const route = await this.prisma.route.findUnique({ where: { id: routeId } });
    if (!route) {
      throw new NotFoundException('Ruta no encontrada');
    }
    if (route.driverUserId !== driverUserId) {
      throw new ForbiddenException('La ruta no pertenece al conductor');
    }
    return route;
  }

  private countActiveReservations(routeId: number) {
    return this.prisma.reservation.count({
      where: {
        routeId,
        status: ReservationStatus.ACTIVE
      }
    });
  }

  private async recalculateRouteStatus(routeId: number) {
    const route = await this.prisma.route.findUnique({ where: { id: routeId } });
    if (!route) {
      throw new BadRequestException('Ruta no encontrada');
    }

    let status = route.status;
    if (route.seatsAvailable <= 0) {
      status = RouteStatus.FULL;
    } else if (route.status === RouteStatus.FULL) {
      status = RouteStatus.AVAILABLE;
    }

    return this.prisma.route.update({
      where: { id: routeId },
      data: { status }
    });
  }

  private normalizeWeekSchedules(input: RouteWeekScheduleDto[]): WeekSchedule[] {
    if (!input || input.length === 0) {
      throw new BadRequestException('Debes seleccionar al menos un dia con hora');
    }

    const normalized = input.map((it) => ({ day: it.day as Weekday, time: it.time }));
    const uniqueDays = new Set(normalized.map((it) => it.day));
    if (uniqueDays.size !== normalized.length) {
      throw new BadRequestException('No puedes repetir dias en el horario');
    }
    return normalized;
  }

  private encodeWeekSchedules(schedules: WeekSchedule[]) {
    return schedules.map((it) => `${it.day}@${it.time}`).join('|');
  }

  private decodeWeekSchedules(encoded: string, dayDate: Date): WeekSchedule[] {
    if (!encoded.includes('@')) {
      const fallbackDay = this.jsDayToWeekday(dayDate.getDay());
      return [{ day: fallbackDay, time: encoded }];
    }

    return encoded
      .split('|')
      .map((token) => {
        const [day, time] = token.split('@');
        return { day: day as Weekday, time };
      })
      .filter((it) => it.day && it.time);
  }

  private nextOccurrenceDateTime(schedules: WeekSchedule[]) {
    const now = new Date();
    let best: Date | null = null;

    for (const schedule of schedules) {
      const [hh, mm] = schedule.time.split(':').map(Number);
      const targetDay = this.weekdayToJsDay(schedule.day);
      const candidate = new Date(now);
      candidate.setSeconds(0, 0);
      candidate.setHours(hh, mm, 0, 0);

      let delta = targetDay - candidate.getDay();
      if (delta < 0) delta += 7;
      candidate.setDate(candidate.getDate() + delta);

      if (candidate.getTime() <= now.getTime()) {
        candidate.setDate(candidate.getDate() + 7);
      }

      if (!best || candidate.getTime() < best.getTime()) {
        best = candidate;
      }
    }

    if (!best) {
      throw new BadRequestException('No fue posible calcular el proximo horario');
    }
    return best;
  }

  private validateCapacityByProfile(seatCount: number, capacity: number) {
    const maxSeats = Math.max(1, seatCount);
    if (capacity < 1 || capacity > maxSeats) {
      throw new BadRequestException(
        `Los cupos permitidos para este conductor son de 1 a ${maxSeats}`
      );
    }
  }

  private serializeRoute(route: {
    id: number;
    driverUserId: number;
    origin: string;
    destination: string;
    dayDate: Date;
    time: string;
    description: string;
    capacityMax: number;
    seatsAvailable: number;
    status: RouteStatus;
    createdAt: Date;
    updatedAt: Date;
  }) {
    const weekdaySchedules = this.decodeWeekSchedules(route.time, route.dayDate);
    return {
      ...route,
      weekdaySchedules,
      isActive: route.status === RouteStatus.AVAILABLE
    };
  }

  private weekdayToJsDay(day: Weekday) {
    const map: Record<Weekday, number> = {
      MONDAY: 1,
      TUESDAY: 2,
      WEDNESDAY: 3,
      THURSDAY: 4,
      FRIDAY: 5,
      SATURDAY: 6
    };
    return map[day];
  }

  private jsDayToWeekday(day: number): Weekday {
    const map: Record<number, Weekday> = {
      1: 'MONDAY',
      2: 'TUESDAY',
      3: 'WEDNESDAY',
      4: 'THURSDAY',
      5: 'FRIDAY',
      6: 'SATURDAY'
    };
    return map[day] ?? 'MONDAY';
  }
}
