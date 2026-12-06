import { Matches } from 'class-validator';

export class SlotsQueryDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be in the format YYYY-MM-DD' })
  date: string;
}