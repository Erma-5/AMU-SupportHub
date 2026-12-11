import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { KnowledgeService, CreateArticleDto } from './knowledge.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/strategies/jwt.strategy';

@ApiTags('Knowledge Base')
@Controller('knowledge')
export class KnowledgeController {
  constructor(private knowledgeService: KnowledgeService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('service_desk', 'admin', 'supervisor')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new knowledge article (draft)' })
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateArticleDto) {
    return this.knowledgeService.create(dto, user.sub);
  }

  @Get()
  @ApiOperation({ summary: 'Search published knowledge articles' })
  search(@Query('q') q?: string, @Query('categoryId') categoryId?: string) {
    return this.knowledgeService.search(q, categoryId);
  }

  @Get('suggest')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get article suggestions for a request category' })
  suggest(@Query('categoryId') categoryId: string, @Query('keywords') keywords?: string) {
    const kws = keywords ? keywords.split(',') : [];
    return this.knowledgeService.suggest(categoryId, kws);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single article' })
  findOne(@Param('id') id: string) {
    return this.knowledgeService.findOne(id);
  }

  @Patch(':id/publish')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('service_desk', 'admin')
  @ApiBearerAuth()
  publish(@Param('id') id: string) {
    return this.knowledgeService.publish(id);
  }

  @Patch(':id/archive')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('service_desk', 'admin')
  @ApiBearerAuth()
  archive(@Param('id') id: string) {
    return this.knowledgeService.archive(id);
  }
}
