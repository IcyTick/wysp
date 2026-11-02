import { Injectable } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';

/**
 * argon2id with the OWASP-recommended minimum cost (19 MiB, 2 passes, 1 lane). The PHC string
 * embeds algorithm + parameters + salt, so costs can be raised later and old hashes still verify.
 */
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

@Injectable()
export class PasswordService {
  // Verified against when the account doesn't exist, so "unknown email" costs the same time as "wrong password".
  private dummyHash?: Promise<string>;

  hash(password: string): Promise<string> {
    return hash(password, OPTIONS);
  }

  async verify(passwordHash: string, password: string): Promise<boolean> {
    try {
      return await verify(passwordHash, password);
    } catch {
      return false; // malformed hash must never throw into a 500 on the login path
    }
  }

  async verifyAgainstDummy(password: string): Promise<void> {
    this.dummyHash ??= this.hash('wysp-dummy-password-for-timing');
    await this.verify(await this.dummyHash, password);
  }
}
