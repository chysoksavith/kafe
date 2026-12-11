import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';
import { sendResponse } from './common/utils/api-response.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello() {
    return sendResponse(this.appService.getHello());
  }
}
