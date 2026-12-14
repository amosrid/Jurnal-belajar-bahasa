import { describe, expect, it } from 'vitest';
import { detectEmailDomainTypo, validateAuthEmail } from './emailValidation';

describe('emailValidation — dummy blocking & typo detection', () => {
  it('blocks dummy, placeholder, and disposable domains on registration', () => {
    for (const bad of [
      'test@test.com',
      'user@example.com',
      'hello@asdf.com',
      'demo@fake.com',
      'someone@mailinator.com',
      'temp@10minutemail.com',
      'dev@app.local',
      'name@foo.invalid',
    ]) {
      const res = validateAuthEmail(bad, 'register');
      expect(res.valid, `Expected ${bad} to be blocked`).toBe(false);
      expect(res.isDummyOrDisposable, `Expected ${bad} to flag dummy/disposable`).toBe(true);
    }
  });

  it('detects common domain typos and suggests the corrected email', () => {
    expect(detectEmailDomainTypo('gmal.com')).toBe('gmail.com');
    expect(detectEmailDomainTypo('gmial.com')).toBe('gmail.com');
    expect(detectEmailDomainTypo('gmail.co')).toBe('gmail.com');
    expect(detectEmailDomainTypo('gmail.co.id')).toBe('gmail.com');
    expect(detectEmailDomainTypo('yaho.com')).toBe('yahoo.com');
    expect(detectEmailDomainTypo('outlok.com')).toBe('outlook.com');
    expect(detectEmailDomainTypo('hotmial.com')).toBe('hotmail.com');
    expect(detectEmailDomainTypo('iclod.com')).toBe('icloud.com');

    const regTypo = validateAuthEmail('Amos@gmial.com', 'register');
    expect(regTypo.valid).toBe(false);
    expect(regTypo.isTypo).toBe(true);
    expect(regTypo.suggestedEmail).toBe('amos@gmail.com');

    // On login, still offers suggestion without hard-blocking existing accounts
    const loginTypo = validateAuthEmail('amos@gmal.com', 'login');
    expect(loginTypo.isTypo).toBe(true);
    expect(loginTypo.suggestedEmail).toBe('amos@gmail.com');
  });

  it('accepts legitimate consumer, Indonesian, and custom domains without false positives', () => {
    for (const good of [
      'amos@gmail.com',
      'user@ymail.com',
      'user@yahoo.co.id',
      'student@ui.ac.id',
      'hello@company.co.id',
      'dev@proton.me',
      'name@mail.com',
    ]) {
      const res = validateAuthEmail(good, 'register');
      expect(res.valid, `Expected ${good} to be valid`).toBe(true);
      expect(res.isTypo).toBeUndefined();
      expect(res.isDummyOrDisposable).toBeUndefined();
    }
  });

  it('rejects malformed email syntax', () => {
    expect(validateAuthEmail('not-an-email', 'register').valid).toBe(false);
    expect(validateAuthEmail('a..b@gmail.com', 'register').valid).toBe(false);
    expect(validateAuthEmail('.abc@gmail.com', 'register').valid).toBe(false);
    expect(validateAuthEmail('user@domain.c', 'register').valid).toBe(false);
  });
});
