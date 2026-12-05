import { describe, expect, it } from 'vitest';
import { signInSchema, signUpSchema, storeSlugSchema } from './auth';

describe('storeSlugSchema', () => {
  it.each(['dzshop', 'my-store', 'shop123', ' MyStore '])('accepts %s', (s) => {
    expect(storeSlugSchema.safeParse(s).success).toBe(true);
  });
  it.each(['ab', '-shop', 'shop-', 'my_store', 'my store', 'a'.repeat(31), 'متجر'])('rejects %s', (s) => {
    expect(storeSlugSchema.safeParse(s).success).toBe(false);
  });
  it('normalizes case and whitespace', () => {
    expect(storeSlugSchema.parse(' MyStore ')).toBe('mystore');
  });
});

describe('signUpSchema', () => {
  const valid = {
    firstName: 'Amine',
    lastName: 'B',
    email: 'Amine@Example.com',
    phone: '0551 23 45 67',
    store: 'dzshop',
    password: 'longenough',
    confirmPassword: 'longenough',
  };

  it('normalizes phone and email', () => {
    const r = signUpSchema.parse(valid);
    expect(r.phone).toBe('+213551234567');
    expect(r.email).toBe('amine@example.com');
  });

  it('rejects mismatched passwords on confirmPassword', () => {
    const r = signUpSchema.safeParse({ ...valid, confirmPassword: 'different1' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(['confirmPassword']);
  });

  it('rejects landline phones', () => {
    const r = signUpSchema.safeParse({ ...valid, phone: '021234567' });
    expect(r.error?.issues[0]?.message).toBe('phone_invalid');
  });
});

describe('signInSchema', () => {
  it('requires a password', () => {
    expect(signInSchema.safeParse({ email: 'a@b.co', store: 'dzshop', password: '' }).success).toBe(false);
  });
});
