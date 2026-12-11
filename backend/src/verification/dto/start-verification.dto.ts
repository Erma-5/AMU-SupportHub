import { IsIn, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UserType } from '../../common/enums';

export class StartVerificationDto {
  @ApiProperty({ enum: ['STUDENT', 'STAFF'] })
  @IsIn(['STUDENT', 'STAFF'])
  userType: UserType;

  @ApiProperty({ description: 'University ID as read from the card' })
  @IsString()
  universityId: string;
}
