import { IsOptional, IsString } from 'class-validator';

export class QueryApplicationsDto {
  @IsOptional()
  @IsString()
  status?: 'PENDING' | 'APPROVED' | 'REJECTED';
}

