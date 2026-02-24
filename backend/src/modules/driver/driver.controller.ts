import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { DriverService } from './driver.service';
import { CreateDriverRouteDto } from './dto/create-route.dto';
import { UpdateDriverRouteDto } from './dto/update-route.dto';
import { UpdateRouteStatusDto } from './dto/update-route-status.dto';
import { UpdateSeatsDto } from './dto/update-seats.dto';

@Controller('driver')
export class DriverController {
  constructor(private readonly driverService: DriverService) {}

  @Get('application/status/:cedula')
  applicationStatus(@Param('cedula') cedula: string) {
    return this.driverService.getApplicationStatusByCedula(cedula);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.DRIVER)
  @Get('application/me')
  applicationMe(@Req() req: { user: { sub: number } }) {
    return this.driverService.getApplicationStatusByUser(req.user.sub);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.DRIVER)
  @Get('routes')
  routes(@Req() req: { user: { sub: number } }) {
    return this.driverService.getDriverRoutes(req.user.sub);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.DRIVER)
  @Get('config')
  config(@Req() req: { user: { sub: number } }) {
    return this.driverService.getDriverConfig(req.user.sub);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.DRIVER)
  @Post('routes')
  createRoute(@Req() req: { user: { sub: number } }, @Body() dto: CreateDriverRouteDto) {
    return this.driverService.createRoute(req.user.sub, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.DRIVER)
  @Patch('routes/:id')
  updateRoute(
    @Req() req: { user: { sub: number } },
    @Param('id') id: string,
    @Body() dto: UpdateDriverRouteDto
  ) {
    return this.driverService.updateRoute(req.user.sub, Number(id), dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.DRIVER)
  @Patch('routes/:id/status')
  updateStatus(
    @Req() req: { user: { sub: number } },
    @Param('id') id: string,
    @Body() dto: UpdateRouteStatusDto
  ) {
    return this.driverService.updateRouteStatus(req.user.sub, Number(id), dto.status);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.DRIVER)
  @Patch('routes/:id/seats')
  updateSeats(
    @Req() req: { user: { sub: number } },
    @Param('id') id: string,
    @Body() dto: UpdateSeatsDto
  ) {
    return this.driverService.updateSeats(req.user.sub, Number(id), dto.action, dto.amount);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.DRIVER)
  @Get('routes/:id/reservations')
  routeReservations(@Req() req: { user: { sub: number } }, @Param('id') id: string) {
    return this.driverService.getRouteReservations(req.user.sub, Number(id));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.DRIVER)
  @Post('routes/:routeId/reservations/:reservationId/remove')
  removeReservation(
    @Req() req: { user: { sub: number } },
    @Param('routeId') routeId: string,
    @Param('reservationId') reservationId: string
  ) {
    return this.driverService.removeReservationFromRoute(
      req.user.sub,
      Number(routeId),
      Number(reservationId)
    );
  }
}

