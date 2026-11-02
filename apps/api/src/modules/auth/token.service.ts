import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';

/** Opaque random tokens (256-bit). Only the SHA-256 is stored, so a database leak cannot be replayed. */
@Injectable()
export class TokenService {
  generate(): string {
    return randomBytes(32).toString('base64url');
  }
  hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
