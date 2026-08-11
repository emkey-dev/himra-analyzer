import { registerSchema, loginSchema } from './auth.schemas';

describe('auth schemas', () => {
  it('accepts a valid register payload', () => {
    const result = registerSchema.safeParse({
      email: 'artist@example.com',
      password: 'securePass1',
      displayName: 'Himra Fan',
    });
    expect(result.success).toBe(true);
  });

  it('rejects short passwords', () => {
    const result = registerSchema.safeParse({
      email: 'artist@example.com',
      password: 'short',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid login email', () => {
    const result = loginSchema.safeParse({
      email: 'not-an-email',
      password: 'whatever',
    });
    expect(result.success).toBe(false);
  });
});
