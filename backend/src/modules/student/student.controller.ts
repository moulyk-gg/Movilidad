import { Controller, Delete, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { StudentService } from './student.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.STUDENT)
@Controller('student')
export class StudentController {
  constructor(private readonly studentService: StudentService) {}

  @Get('routes')
  routes() {
    return this.studentService.getAvailableRoutes();
  }

  @Get('routes/:id')
  routeDetail(@Param('id') id: string) {
    return this.studentService.getRouteDetail(Number(id));
  }

  @Post('routes/:id/reserve')
  reserve(@Req() req: { user: { sub: number } }, @Param('id') id: string) {
    return this.studentService.reserveRoute(req.user.sub, Number(id));
  }

  @Get('reservations')
  reservations(@Req() req: { user: { sub: number } }) {
    return this.studentService.getStudentReservations(req.user.sub);
  }

  @Post('reservations/:id/cancel')
  cancelReservation(@Req() req: { user: { sub: number } }, @Param('id') id: string) {
    return this.studentService.cancelReservation(req.user.sub, Number(id));
  }

  @Delete('reservations/:id')
  deleteCancelledReservation(@Req() req: { user: { sub: number } }, @Param('id') id: string) {
    return this.studentService.deleteCancelledReservation(req.user.sub, Number(id));
  }
}
