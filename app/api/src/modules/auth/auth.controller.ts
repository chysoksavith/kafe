import { Body, Controller, Post } from '@nestjs/common';
import { sendResponse } from '../../common/utils/api-response.js';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() dto: RegisterDto) {
    const result = await this.authService.register(dto);
    return sendResponse(result, 'User registered successfully');
  }
}
