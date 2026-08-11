import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import {
  completeOnboardingSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  type CompleteOnboardingDto,
  type LoginDto,
  type RefreshDto,
  type RegisterDto,
} from './dto/auth.schemas';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import type { JwtPayload } from './types/jwt-payload';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new user' })
  @ApiCreatedResponse({ description: 'User registered' })
  register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterDto,
  ) {
    return this.authService.register(body);
  }

  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiOkResponse({ description: 'Authenticated' })
  login(@Body(new ZodValidationPipe(loginSchema)) body: LoginDto) {
    return this.authService.login(body);
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Rotate refresh token and get a new access token' })
  @ApiOkResponse({ description: 'Tokens refreshed' })
  refresh(@Body(new ZodValidationPipe(refreshSchema)) body: RefreshDto) {
    return this.authService.refresh(body);
  }

  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Revoke a refresh token' })
  @ApiOkResponse({ description: 'Logged out' })
  async logout(@Body(new ZodValidationPipe(refreshSchema)) body: RefreshDto) {
    await this.authService.logout(body.refreshToken);
    return { success: true };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the current authenticated user' })
  @ApiOkResponse({ description: 'Current user profile' })
  me(@CurrentUser() user: JwtPayload) {
    return this.authService.me(user.sub);
  }

  @Post('onboarding/complete')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(200)
  @ApiOperation({ summary: 'Complete first-run SaaS onboarding' })
  @ApiOkResponse({ description: 'Updated user profile' })
  completeOnboarding(
    @CurrentUser() user: JwtPayload,
    @Body(new ZodValidationPipe(completeOnboardingSchema))
    body: CompleteOnboardingDto,
  ) {
    return this.authService.completeOnboarding(user.sub, body);
  }
}
