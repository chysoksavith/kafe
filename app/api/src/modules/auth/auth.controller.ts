import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RATE_LIMITS, RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../../common/types/auth.types.js';
import { sendSuccess } from '../../common/utils/api-response.js';
import { ActivityLogsService } from '../activity-logs/activity-logs.service.js';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  @Post('register')
  @RateLimit({ limit: 5, ttlMs: 60_000 })
  async register(@Body() dto: RegisterDto, @Req() req: Request) {
    const result = await this.authService.register(dto);
    void this.activityLogsService.record({
      userId: result.user.id,
      action: 'AUTH_REGISTER',
      targetType: 'User',
      targetId: result.user.id,
      summary: `Registered account ${result.user.email}`,
      ipAddress: req.ip,
    });
    return sendSuccess(result, 'User registered successfully');
  }

  @Post('login')
  @RateLimit({ limit: 10, ttlMs: 60_000 })
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Req() req: Request) {
    const result = await this.authService.login(dto);
    void this.activityLogsService.record({
      userId: result.user.id,
      action: 'AUTH_LOGIN',
      targetType: 'User',
      targetId: result.user.id,
      summary: `Signed in as ${result.user.email}`,
      ipAddress: req.ip,
    });
    return sendSuccess(result, 'Login successful');
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @RateLimit(RATE_LIMITS.PUBLIC_READ)
  me(@CurrentUser() user: AuthenticatedUser) {
    return sendSuccess(user, 'Current user fetched');
  }
}
