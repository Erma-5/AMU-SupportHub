import {
  Controller, Post, Get, Patch, Delete,
  Param, Body, Query, UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { RegisterUserDto } from './dto/register-user.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/strategies/jwt.strategy';
import { SuspendUserDto } from './dto/suspend-user.dto';
import { AssignRoleDto } from './dto/assign-role.dto';

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  // Admin/registrar creates accounts — NOT public
  @Post('register')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'management')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new user account (admin/registrar only)' })
  register(@Body() dto: RegisterUserDto) {
    return this.usersService.register(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get own profile' })
  getProfile(@CurrentUser() user: JwtPayload) {
    return this.usersService.getProfile(user.sub);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'supervisor', 'management')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all users (admin/supervisor)' })
  listAll(
    @Query('userType') userType?: any,
    @Query('status') status?: string,
  ) {
    return this.usersService.listAll({ userType, status });
  }

  @Get('roles')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all available roles' })
  listRoles() {
    return this.usersService.listRoles();
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'supervisor')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get a user profile by ID (admin/supervisor)' })
  getUser(@Param('id') id: string) {
    return this.usersService.getProfile(id);
  }

  @Patch(':id/suspend')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Suspend a user account (admin only) — requires reason' })
  suspend(
    @Param('id') id: string,
    @Body() body: SuspendUserDto,
    @CurrentUser() actor: JwtPayload,
  ) {
    return this.usersService.suspend(id, actor.sub, body.reason);
  }

  @Patch(':id/reactivate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reactivate a suspended account (admin only)' })
  reactivate(
    @Param('id') id: string,
    @CurrentUser() actor: JwtPayload,
  ) {
    return this.usersService.reactivate(id, actor.sub);
  }

  @Post(':id/roles')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Assign a role to a user (admin only)' })
  assignRole(
    @Param('id') id: string,
    @Body() body: AssignRoleDto,
    @CurrentUser() actor: JwtPayload,
  ) {
    return this.usersService.assignRole(id, body.roleName, actor.sub);
  }

  @Delete(':id/roles/:roleName')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove a role from a user (admin only)' })
  removeRole(
    @Param('id') id: string,
    @Param('roleName') roleName: string,
    @CurrentUser() actor: JwtPayload,
  ) {
    return this.usersService.removeRole(id, roleName, actor.sub);
  }
}
