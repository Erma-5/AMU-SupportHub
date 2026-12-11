import { IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AssignRoleDto {
  @ApiProperty({ example: 'technician' })
  @IsString()
  @MinLength(1)
  roleName: string;
}
