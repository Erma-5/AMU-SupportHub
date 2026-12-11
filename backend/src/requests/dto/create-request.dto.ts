import { IsString, IsIn, IsOptional, IsUUID, MinLength, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Priority } from '../../common/enums';

export class CreateRequestDto {
  @ApiProperty({ example: 'Reading-area lights not working' })
  @IsString()
  @MinLength(5)
  @MaxLength(200)
  title: string;

  @ApiProperty({ example: 'Several ceiling lights in the main reading area are out.' })
  @IsString()
  @MinLength(10)
  description: string;

  @ApiProperty({ description: 'Category ID' })
  @IsUUID()
  categoryId: string;

  @ApiProperty({ description: 'Location ID' })
  @IsUUID()
  locationId: string;

  @ApiPropertyOptional({ enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] })
  @IsOptional()
  @IsIn(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'])
  priority?: Priority;

  @ApiPropertyOptional({ description: 'Asset ID if fault is linked to a registered asset' })
  @IsOptional()
  @IsUUID()
  assetId?: string;
}
