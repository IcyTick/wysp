import { Body, Controller, HttpCode, HttpStatus, Inject, Post, Req, Res } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { ENV, type Env } from '../../config/env';
import { AuthService, type SessionMeta } from './auth.service';
import { clearSessionCookie, setSessionCookie } from './cookie';
import { Public } from './decorators';
import {
  AuthResponseDto,
  ForgotPasswordDto,
  LoginDto,
  MessageDto,
  RegisterDto,
  ResetPasswordDto,
} from './dto/auth.dto';
import { SessionService } from './session.service';

/** Stricter budget for credential endpoints; read per request so it can be tuned via env/tests. */
const authLimit = () => Number(process.env.THROTTLE_AUTH_LIMIT ?? 10);
const AUTH_THROTTLE = { default: { limit: authLimit, ttl: 60_000 } };

const meta = (req: Request): SessionMeta => ({ userAgent: req.headers['user-agent'], ip: req.ip });

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('register')
  @ApiOperation({ summary: 'Create an account (and personal workspace) and sign in' })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    await this.dropExistingSession(req);
    const { user, session } = await this.auth.register(dto, meta(req));
    setSessionCookie(res, this.env, session.token, session.maxAgeMs);
    res.status(HttpStatus.CREATED);
    return { user };
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @Post('login')
  @ApiOperation({ summary: 'Sign in; sets the httpOnly session cookie' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    await this.dropExistingSession(req); // never reuse a pre-login session (fixation)
    const { user, session } = await this.auth.login(dto, meta(req));
    setSessionCookie(res, this.env, session.token, session.maxAgeMs);
    return { user };
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('guest')
  @ApiOperation({ summary: 'Sign in as a guest; sets the httpOnly session cookie' })
  async guest(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    await this.dropExistingSession(req);
    const { user, session } = await this.auth.guest(meta(req));
    setSessionCookie(res, this.env, session.token, session.maxAgeMs);
    res.status(HttpStatus.CREATED);
    return { user };
  }

  /** Public + idempotent: logging out with a dead/missing session still clears the cookie. */
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  @ApiCookieAuth('session')
  @ApiOperation({ summary: 'Revoke the current session and clear the cookie' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.dropExistingSession(req);
    clearSessionCookie(res, this.env);
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.ACCEPTED)
  @Post('forgot-password')
  @ApiOperation({
    summary: 'Request a password-reset email (same response whether or not the account exists)',
  })
  async forgotPassword(@Body() dto: ForgotPasswordDto): Promise<MessageDto> {
    await this.auth.forgotPassword(dto);
    return { message: 'If an account exists for that email, we’ve sent a reset link.' };
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('reset-password')
  @ApiOperation({ summary: 'Set a new password with a reset token; signs out all devices' })
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<void> {
    await this.auth.resetPassword(dto);
  }

  private async dropExistingSession(req: Request & { cookies?: Record<string, string> }) {
    const token = req.cookies?.[this.env.SESSION_COOKIE_NAME];
    if (token) await this.sessions.revokeByToken(token);
  }
}
