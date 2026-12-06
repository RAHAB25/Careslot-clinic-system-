import {
  Body, Controller, Get, Param, ParseIntPipe, Put, Query, Req, UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ProvidersQueryDto } from './dto/providers-query.dto';
import { SlotsQueryDto } from './dto/slots-query.dto';
import { UpdateAvailabilityDto } from './dto/update-availability.dto';
import { ProvidersService } from './providers.service';

@Controller('providers')
export class ProvidersController {
  constructor(private readonly service: ProvidersService) {}

  @Get()
  findAll(@Query() query: ProvidersQueryDto) {
    return this.service.findAll(query.specialtyId, query.search);
  }

  // "me" routes come before ":id" so they are never mistaken for an id
  @Get('me/availability')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PROVIDER)
  getMyAvailability(@Req() req: { user: { userId: number } }) {
    return this.service.getMyAvailability(req.user.userId);
  }

  @Put('me/availability')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PROVIDER)
  setMyAvailability(
    @Req() req: { user: { userId: number } },
    @Body() dto: UpdateAvailabilityDto,
  ) {
    return this.service.setMyAvailability(req.user.userId, dto);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Get(':id/slots')
  getSlots(@Param('id', ParseIntPipe) id: number, @Query() query: SlotsQueryDto) {
    return this.service.getSlots(id, query.date);
  }
}