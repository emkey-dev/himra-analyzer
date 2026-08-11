import {
  Controller,
  Get,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RetentionService } from '../retention/retention.service';

@ApiTags('admin-retention')
@ApiBearerAuth()
@Controller('admin/retention')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminRetentionController {
  constructor(private readonly retention: RetentionService) {}

  @Get('status')
  status() {
    return this.retention.status();
  }

  @Post('run')
  run() {
    return this.retention.purgeExpired();
  }
}
