import { IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SuspendUserDto {
  @ApiProperty({ example: 'Violation of university policy' })
  @IsString()
  @MinLength(3)
  reason: string;
}
