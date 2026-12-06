import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Controller('specialties')
export class SpecialtiesController {
  constructor(private prisma: PrismaService) {}

  @Get()
  findAll() {
    return this.prisma.specialty.findMany({ orderBy: { name: 'asc' } });
  }
}