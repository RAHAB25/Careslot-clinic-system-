import {
  Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser } from '../auth/auth-user.interface';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AppointmentsService } from './appointments.service';
import { AppointmentsQueryDto } from './dto/appointments-query.dto';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentStatusDto } from './dto/update-appointment-status.dto';

@Controller('appointments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AppointmentsController {
  constructor(private readonly service: AppointmentsService) {}

  @Post()
  @Roles(Role.PATIENT)
  create(@Req() req: { user: AuthUser }, @Body() dto: CreateAppointmentDto) {
    return this.service.create(req.user.userId, dto);
  }

  @Get('mine')
  @Roles(Role.PATIENT)
  findMine(@Req() req: { user: AuthUser }, @Query() query: AppointmentsQueryDto) {
    return this.service.findMine(req.user.userId, query);
  }

  @Get('schedule')
  @Roles(Role.PROVIDER)
  findSchedule(@Req() req: { user: AuthUser }, @Query() query: AppointmentsQueryDto) {
    return this.service.findSchedule(req.user.userId, query);
  }

  @Get()
  @Roles(Role.ADMIN)
  findAll(@Query() query: AppointmentsQueryDto) {
    return this.service.findAll(query);
  }

  @Patch(':id/cancel')
  @Roles(Role.PATIENT, Role.ADMIN)
  cancel(@Req() req: { user: AuthUser }, @Param('id', ParseIntPipe) id: number) {
    return this.service.cancel(id, req.user);
  }

  @Patch(':id/status')
  @Roles(Role.PROVIDER, Role.ADMIN)
  updateStatus(
    @Req() req: { user: AuthUser },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAppointmentStatusDto,
  ) {
    return this.service.updateStatus(id, dto, req.user);
  }
}