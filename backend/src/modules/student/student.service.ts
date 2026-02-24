import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException
} from '@nestjs/common';
import { ReservationStatus, RouteStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class StudentService {
  constructor(private readonly prisma: PrismaService) {}

  async getAvailableRoutes() {
    const now = new Date();
    const utcStartToday = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    );
    const routes = await this.prisma.route.findMany({
      where: {
        status: RouteStatus.AVAILABLE,
        seatsAvailable: { gt: 0 },
        dayDate: { gte: utcStartToday }
      },
      include: {
        driver: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            driverProfile: {
              select: {
                vehicleType: true,
                placa: true,
                vehicleDescription: true
              }
            }
          }
        }
      },
      orderBy: [{ dayDate: 'asc' }]
    });
    return routes.map((route) => this.serializeRoute(route));
  }

  async getRouteDetail(routeId: number) {
    const route = await this.prisma.route.findUnique({
      where: { id: routeId },
      include: {
        driver: {
          select: {
            fullName: true,
            phone: true,
            driverProfile: {
              select: {
                vehicleType: true,
                placa: true,
                vehicleDescription: true
              }
            }
          }
        }
      }
    });

    if (!route) {
      throw new NotFoundException('Ruta no encontrada');
    }

    return this.serializeRoute(route);
  }

  async reserveRoute(studentUserId: number, routeId: number) {
    return this.prisma.$transaction(async (tx) => {
      const duplicated = await tx.reservation.findFirst({
        where: {
          routeId,
          studentUserId,
          status: ReservationStatus.ACTIVE
        }
      });

      if (duplicated) {
        throw new ConflictException('Ya tienes una reserva activa en esta ruta');
      }

      const decremented = await tx.route.updateMany({
        where: {
          id: routeId,
          status: RouteStatus.AVAILABLE,
          seatsAvailable: { gt: 0 }
        },
        data: {
          seatsAvailable: {
            decrement: 1
          }
        }
      });

      if (decremented.count === 0) {
        throw new ConflictException('No hay cupos disponibles');
      }

      const reservation = await tx.reservation.create({
        data: {
          routeId,
          studentUserId,
          status: ReservationStatus.ACTIVE
        }
      });

      const updatedRoute = await tx.route.findUnique({ where: { id: routeId } });
      if (!updatedRoute) {
        throw new NotFoundException('Ruta no encontrada');
      }

      if (updatedRoute.seatsAvailable <= 0) {
        await tx.route.update({
          where: { id: routeId },
          data: { status: RouteStatus.FULL }
        });
      }

      return reservation;
    });
  }

  async getStudentReservations(studentUserId: number) {
    const reservations = await this.prisma.reservation.findMany({
      where: { studentUserId },
      include: {
        route: {
          include: {
            driver: {
              select: {
                fullName: true,
                phone: true,
                driverProfile: {
                  select: {
                    vehicleType: true,
                    placa: true
                  }
                }
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return reservations.map((item) => ({
      ...item,
      route: this.serializeRoute(item.route),
      cancellationNote:
        item.status === ReservationStatus.CANCELLED
          ? item.route.status === RouteStatus.AVAILABLE
            ? 'Cancelaste esta ruta'
            : 'El conductor canceló esta ruta'
          : null
    }));
  }

  async cancelReservation(studentUserId: number, reservationId: number) {
    return this.prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.findUnique({
        where: { id: reservationId },
        include: { route: true }
      });

      if (!reservation) {
        throw new NotFoundException('Reserva no encontrada');
      }

      if (reservation.studentUserId !== studentUserId) {
        throw new ForbiddenException('La reserva no pertenece al estudiante');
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

      const seats = Math.min(
        reservation.route.capacityMax,
        reservation.route.seatsAvailable + 1
      );

      await tx.route.update({
        where: { id: reservation.routeId },
        data: {
          seatsAvailable: seats,
          status:
            reservation.route.status === RouteStatus.NOT_AVAILABLE
              ? RouteStatus.NOT_AVAILABLE
              : seats > 0
                ? RouteStatus.AVAILABLE
                : RouteStatus.FULL
        }
      });

      return { message: 'Reserva cancelada', reservationId: reservation.id };
    });
  }

  async deleteCancelledReservation(studentUserId: number, reservationId: number) {
    const reservation = await this.prisma.reservation.findUnique({
      where: { id: reservationId }
    });

    if (!reservation) {
      throw new NotFoundException('Reserva no encontrada');
    }

    if (reservation.studentUserId !== studentUserId) {
      throw new ForbiddenException('La reserva no pertenece al estudiante');
    }

    if (reservation.status !== ReservationStatus.CANCELLED) {
      throw new BadRequestException('Solo puedes eliminar reservas canceladas');
    }

    await this.prisma.reservation.delete({ where: { id: reservationId } });
    return { message: 'Reserva eliminada', reservationId };
  }

  private serializeRoute(route: {
    id: number;
    origin: string;
    destination: string;
    dayDate: Date;
    time: string;
    description: string;
    capacityMax: number;
    seatsAvailable: number;
    status: RouteStatus;
    driver?: unknown;
  }) {
    const weekdaySchedules = this.decodeWeekSchedules(route.time, route.dayDate);
    return {
      ...route,
      weekdaySchedules
    };
  }

  private decodeWeekSchedules(encoded: string, dayDate: Date) {
    if (!encoded.includes('@')) {
      const day = this.jsDayToWeekday(dayDate.getDay());
      return [{ day, time: encoded }];
    }
    return encoded
      .split('|')
      .map((token) => {
        const [day, time] = token.split('@');
        return { day, time };
      })
      .filter((it) => it.day && it.time);
  }

  private jsDayToWeekday(day: number) {
    const map: Record<number, string> = {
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

