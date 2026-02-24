import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AdminService } from './admin.service';
import { QueryApplicationsDto } from './dto/query-applications.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('driver-applications')
  listApplications(@Query() query: QueryApplicationsDto) {
    return this.adminService.listApplications(query.status);
  }

  @Get('driver-applications/:id')
  getApplication(@Param('id') id: string) {
    return this.adminService.getApplication(Number(id));
  }

  @Post('driver-applications/:id/approve')
  approve(@Param('id') id: string, @Req() req: { user: { sub: number } }) {
    return this.adminService.approveApplication(Number(id), req.user.sub);
  }

  @Post('driver-applications/:id/reject')
  reject(@Param('id') id: string, @Req() req: { user: { sub: number } }) {
    return this.adminService.rejectApplication(Number(id), req.user.sub);
  }

  @Get('drivers/active')
  activeDrivers() {
    return this.adminService.getActiveDrivers();
  }

  @Get('users')
  listUsers() {
    return this.adminService.listUsers();
  }

  @Patch('users/:id')
  updateUser(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.adminService.updateUser(Number(id), dto);
  }

  @Patch('users/:id/suspend')
  suspendUser(@Param('id') id: string, @Req() req: { user: { sub: number } }) {
    return this.adminService.suspendUser(Number(id), req.user.sub);
  }

  @Patch('users/:id/activate')
  activateUser(@Param('id') id: string) {
    return this.adminService.activateUser(Number(id));
  }

  @Delete('users/:id')
  deleteUser(@Param('id') id: string, @Req() req: { user: { sub: number } }) {
    return this.adminService.deleteUser(Number(id), req.user.sub);
  }
}
