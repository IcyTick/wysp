import { Injectable, Logger } from '@nestjs/common';

/**
 * Outbound email port. Decision (Phase 2 review): ship with a console mailer now; the real provider
 * is a drop-in replacement of this one class.
 */
export abstract class MailService {
  abstract sendPasswordReset(to: string, link: string): Promise<void>;
  abstract sendGroupInvitation(to: string, groupName: string, link: string): Promise<void>;
}

@Injectable()
export class ConsoleMailService extends MailService {
  private readonly logger = new Logger('Mail(console)');

  async sendPasswordReset(to: string, link: string) {
    // DEV ONLY: the link is a credential. A real mailer must never log it.
    this.logger.warn(`Password reset for ${to}: ${link}`);
  }

  async sendGroupInvitation(to: string, groupName: string, link: string) {
    this.logger.warn(`Invitation for ${to} to join "${groupName}": ${link}`);
  }
}

/*
 * REAL IMPLEMENTATION (replace ConsoleMailService in mail.module.ts; add MAIL_* vars to env.ts):
 *
 * @Injectable()
 * export class SmtpMailService extends MailService {
 *   private transport = nodemailer.createTransport({ host: env.SMTP_HOST, port: 587, auth: { ... } });
 *   async sendPasswordReset(to: string, link: string) {
 *     await this.transport.sendMail({
 *       from: 'WYSP <no-reply@your-domain>', to, subject: 'Reset your WYSP password',
 *       text: `Use this link within 1 hour: ${link}`,
 *     });
 *   }
 *   // …same for invitations. Providers with HTTP APIs (Resend, Postmark, SES) fit the same interface.
 * }
 */
