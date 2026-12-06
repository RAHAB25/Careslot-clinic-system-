import { IsDateString, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateAppointmentDto {
  @IsInt()
  providerId: number;

  @IsDateString()
  startTime: string; // the start of an open slot

  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}