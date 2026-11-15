import { Prisma } from '@prisma/client';
import { ApiException } from '../../common/api-exception';
import type { PrismaService } from '../../prisma/prisma.service';
import type { MailService } from '../mail/mail.service';
import { AuthService } from './auth.service';
import type { PasswordService } from './password.service';
import type { SessionService } from './session.service';
import type { TokenService } from './token.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: any;
  let passwords: any;
  let tokens: any;
  let sessions: any;
  let mail: any;
  const mockEnv: any = {
    PASSWORD_RESET_TTL_MINUTES: 60,
    WEB_ORIGIN: 'http://localhost:5173',
  };

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn(async (cb) => cb(prisma)),
      user: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      group: {
        create: jest.fn(),
      },
      passwordResetToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        delete: jest.fn(),
      },
    };

    passwords = {
      hash: jest.fn().mockResolvedValue('hashed-pass'),
      verify: jest.fn().mockResolvedValue(true),
      verifyAgainstDummy: jest.fn().mockResolvedValue(false),
    };

    tokens = {
      generate: jest.fn().mockReturnValue('raw-reset-token'),
      hash: jest.fn().mockReturnValue('hashed-reset-token'),
    };

    sessions = {
      create: jest.fn().mockResolvedValue({ token: 'session-token-1', maxAgeMs: 86400000 }),
      destroy: jest.fn().mockResolvedValue(undefined),
      destroyAllForUser: jest.fn().mockResolvedValue(undefined),
    };

    mail = {
      sendPasswordReset: jest.fn().mockResolvedValue(undefined),
    };

    service = new AuthService(
      prisma as unknown as PrismaService,
      passwords as unknown as PasswordService,
      tokens as unknown as TokenService,
      sessions as unknown as SessionService,
      mail as unknown as MailService,
      mockEnv,
    );
  });

  describe('register', () => {
    it('creates user, personal workspace with admin role and session', async () => {
      const mockCreatedUser = {
        id: 'user-new',
        email: 'alex@example.com',
        name: 'Alex Rivera',
      };
      const mockWorkspace = {
        id: 'ws-new',
        name: 'Personal workspace',
      };
      prisma.user.create.mockResolvedValue(mockCreatedUser);
      prisma.group.create.mockResolvedValue(mockWorkspace);

      const res = await service.register(
        { email: 'alex@example.com', name: 'Alex Rivera', password: 'secure-password' },
        { userAgent: 'test', ip: '127.0.0.1' },
      );

      expect(passwords.hash).toHaveBeenCalledWith('secure-password');
      expect(prisma.user.create).toHaveBeenCalled();
      expect(prisma.group.create).toHaveBeenCalled();
      expect(sessions.create).toHaveBeenCalledWith('user-new', {
        userAgent: 'test',
        ip: '127.0.0.1',
      });
      expect(res.user.email).toBe('alex@example.com');
      expect(res.user.personalWorkspaceId).toBe('ws-new');
    });

    it('rejects duplicate email with conflict error', async () => {
      const p2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '6.19.0',
      });
      prisma.user.create.mockRejectedValue(p2002);

      await expect(
        service.register(
          { email: 'alex@example.com', name: 'Alex Rivera', password: 'secure-password' },
          {},
        ),
      ).rejects.toThrow(ApiException);
    });
  });

  describe('login', () => {
    it('authenticates valid credentials and creates session', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'alex@example.com',
        name: 'Alex Rivera',
        passwordHash: 'hashed-pass',
        personalWorkspace: { id: 'ws-1' },
      };
      prisma.user.findUnique.mockResolvedValue(mockUser);
      passwords.verify.mockResolvedValue(true);

      const res = await service.login(
        { email: 'alex@example.com', password: 'correct-password' },
        {},
      );

      expect(res.user.id).toBe('user-1');
      expect(res.session.token).toBe('session-token-1');
    });

    it('rejects incorrect password with 401', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'alex@example.com',
        name: 'Alex Rivera',
        passwordHash: 'hashed-pass',
        personalWorkspace: { id: 'ws-1' },
      };
      prisma.user.findUnique.mockResolvedValue(mockUser);
      passwords.verify.mockResolvedValue(false);

      await expect(
        service.login({ email: 'alex@example.com', password: 'wrong-password' }, {}),
      ).rejects.toThrow(ApiException);
    });

    it('rejects non-existent email with dummy timing verification and 401', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ email: 'unknown@example.com', password: 'password' }, {}),
      ).rejects.toThrow(ApiException);
      expect(passwords.verifyAgainstDummy).toHaveBeenCalledWith('password');
    });
  });

  describe('forgot and reset password', () => {
    it('sends email when user exists on forgotPassword', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'user-1' });

      await service.forgotPassword({ email: 'alex@example.com' });

      expect(prisma.passwordResetToken.create).toHaveBeenCalled();
      expect(mail.sendPasswordReset).toHaveBeenCalledWith(
        'alex@example.com',
        expect.stringContaining('raw-reset-token'),
      );
    });

    it('does not send email or throw when user does not exist (enumeration safe)', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.forgotPassword({ email: 'unknown@example.com' })).resolves.not.toThrow();
      expect(mail.sendPasswordReset).not.toHaveBeenCalled();
    });
  });

  describe('guest', () => {
    it('creates an ephemeral guest user and session', async () => {
      prisma.user.create.mockResolvedValue({
        id: 'guest-1',
        email: 'guest-abc12345@guest.wysp.local',
        name: 'Guest',
      });
      prisma.group.create.mockResolvedValue({ id: 'workspace-guest' });
      sessions.create.mockResolvedValue({ token: 'guest-session-token', maxAgeMs: 86400000 });

      const result = await service.guest({ userAgent: 'test-agent' });

      expect(result.user).toEqual({
        id: 'guest-1',
        email: 'guest-abc12345@guest.wysp.local',
        name: 'Guest',
        personalWorkspaceId: 'workspace-guest',
      });
      expect(result.session.token).toBe('guest-session-token');
      expect(prisma.user.create).toHaveBeenCalled();
      expect(prisma.group.create).toHaveBeenCalled();
    });
  });
});
