import { PasswordService } from './password.service';
import { TokenService } from './token.service';

describe('PasswordService', () => {
  const svc = new PasswordService();

  it('hashes with argon2id and verifies', async () => {
    const h = await svc.hash('correct horse battery');
    expect(h).toMatch(/^\$argon2id\$/);
    expect(h).not.toContain('correct horse');
    expect(await svc.verify(h, 'correct horse battery')).toBe(true);
    expect(await svc.verify(h, 'wrong')).toBe(false);
  });

  it('salts: same password → different hashes', async () => {
    expect(await svc.hash('same-password')).not.toBe(await svc.hash('same-password'));
  });

  it('never throws on a malformed stored hash', async () => {
    expect(await svc.verify('not-a-hash', 'x')).toBe(false);
  });
});

describe('TokenService', () => {
  const t = new TokenService();
  it('generates unique 256-bit tokens and hashes deterministically', () => {
    const a = t.generate();
    expect(a).not.toBe(t.generate());
    expect(Buffer.from(a, 'base64url')).toHaveLength(32);
    expect(t.hash(a)).toBe(t.hash(a));
    expect(t.hash(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(t.hash(a)).not.toContain(a);
  });
});
