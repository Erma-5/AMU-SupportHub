import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Priority, RequestStatus } from '../../common/enums';

export class UpdateRequestDto {
  @ApiPropertyOptional({ enum: ['SUBMITTED','UNDER_REVIEW','ASSIGNED','IN_PROGRESS','WAITING','RESOLVED','CLOSED','REOPENED'] })
  @IsOptional()
  @IsIn(['SUBMITTED','UNDER_REVIEW','ASSIGNED','IN_PROGRESS','WAITING','RESOLVED','CLOSED','REOPENED'])
  status?: RequestStatus;

  @ApiPropertyOptional({ enum: ['LOW','MEDIUM','HIGH','CRITICAL'] })
  @IsOptional()
  @IsIn(['LOW','MEDIUM','HIGH','CRITICAL'])
  priority?: Priority;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  assignedToId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assignedTeam?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  resolutionNotes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}
