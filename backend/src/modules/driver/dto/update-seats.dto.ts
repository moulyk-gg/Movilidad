import { Type } from 'class-transformer';
import { IsIn, IsInt, Min } from 'class-validator';

export class UpdateSeatsDto {
  @IsIn(['increment', 'decrement'])
  action!: 'increment' | 'decrement';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  amount!: number;
}

