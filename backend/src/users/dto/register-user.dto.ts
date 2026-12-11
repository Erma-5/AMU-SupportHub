import { IsIn, IsString, IsOptional, IsEmail, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserType } from '../../common/enums';

export class RegisterUserDto {
  @ApiProperty({ enum: ['STUDENT', 'STAFF'], example: 'STUDENT' })
  @IsIn(['STUDENT', 'STAFF'])
  userType: UserType;

  @ApiProperty({ example: 'AMU/2022/001' })
  @IsString()
  @MinLength(3)
  universityId: string;

  @ApiProperty({ example: 'Abebe Girma' })
  @IsString()
  @MinLength(2)
  fullName: string;

  @ApiPropertyOptional({ example: 'abebe@amu.edu.et' })
  @IsOptional()
  @IsEmail()
  email?: string;
}
