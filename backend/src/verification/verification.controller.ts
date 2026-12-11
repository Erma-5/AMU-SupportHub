import {
  Controller,
  Post,
  Get,
  Patch,
  Param,
  Body,
  UploadedFile,
  UseInterceptors,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { diskStorage } from 'multer';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { VerificationService } from './verification.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/strategies/jwt.strategy';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

@ApiTags('Verification')
@Controller('verification')
export class VerificationController {
  constructor(private verificationService: VerificationService) {}

  /**
   * POST /verification/upload
   * Authenticated user uploads their ID card image to start verification.
   */
  @Post('upload')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Upload ID card image and start verification' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('idCard', {
      storage: diskStorage({
        destination: './uploads/id-cards',
        filename: (_req, _file, cb) => {
          // Never preserve the original filename — use a UUID to prevent path traversal
          cb(null, `${uuidv4()}.jpg`);
        },
      }),
      fileFilter: (_req, file, cb) => {
        if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
          return cb(new BadRequestException('Only JPEG, PNG, and WebP images are accepted'), false);
        }
        cb(null, true);
      },
      limits: { fileSize: MAX_FILE_SIZE },
    }),
  )
  async uploadAndVerify(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: JwtPayload,
  ) {
    if (!file) throw new BadRequestException('ID card image is required');
    return this.verificationService.initiateVerification(user.sub, user.userType as any, file.path);
  }

  @Get('status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get verification status for current user' })
  getStatus(@CurrentUser() user: JwtPayload) {
    return this.verificationService.getCase(user.sub);
  }

  @Get('pending')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'verification_reviewer')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List cases pending manual review (admin only)' })
  listPending() {
    return this.verificationService.listPendingReview();
  }

  @Patch('review/:userId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'verification_reviewer')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Manually approve or reject a verification case' })
  manualReview(
    @Param('userId') userId: string,
    @Body() body: { approved: boolean; notes: string },
    @CurrentUser() reviewer: JwtPayload,
  ) {
    return this.verificationService.manualReview(userId, reviewer.sub, body.approved, body.notes);
  }
}
