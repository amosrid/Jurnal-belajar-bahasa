export interface EmailValidationResult {
  valid: boolean;
  normalizedEmail: string;
  error?: string;
  suggestedEmail?: string;
  suggestedDomain?: string;
  isTypo?: boolean;
  isDummyOrDisposable?: boolean;
}

const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

const BLOCKED_DUMMY_DOMAINS = new Set([
  'test.com',
  'test.org',
  'test.net',
  'test.id',
  'test.co',
  'testing.com',
  'example.com',
  'example.org',
  'example.net',
  'sample.com',
  'demo.com',
  'fake.com',
  'dummy.com',
  'invalid.com',
  'none.com',
  'null.com',
  'nope.com',
  'nomail.com',
  'noemail.com',
  'temp.com',
  'asdf.com',
  'asdfg.com',
  'qwerty.com',
  'abc.com',
  'abcd.com',
  'xyz.com',
  '123.com',
  '1234.com',
  'aaa.com',
  'zzz.com',
  'foo.com',
  'bar.com',
  'foobar.com',
  'localhost',
  'localhost.localdomain',
]);

const BLOCKED_DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'guerrillamail.com',
  'guerrillamail.info',
  'guerrillamail.net',
  'sharklasers.com',
  '10minutemail.com',
  '10minutemail.net',
  'tempmail.com',
  'temp-mail.org',
  'yopmail.com',
  'yopmail.fr',
  'throwaway.email',
  'trashmail.com',
  'dispostable.com',
  'fakeinbox.com',
  'getnada.com',
  'maildrop.cc',
  'mohmal.com',
]);

const BLOCKED_TLDS = new Set([
  'local',
  'localhost',
  'invalid',
  'test',
  'example',
  'lan',
  'internal',
]);

const KNOWN_VALID_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.id',
  'ymail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'mail.com',
  'zoho.com',
  'gmx.com',
  'aol.com',
  'fastmail.com',
  'hey.com',
  'yandex.com',
]);

const EXPLICIT_DOMAIN_TYPOS: Record<string, string> = {
  // Gmail typos
  'gmal.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmali.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmaul.com': 'gmail.com',
  'gimail.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.om': 'gmail.com',
  'gmail.cmo': 'gmail.com',
  'gmail.comm': 'gmail.com',
  'gmail.co.id': 'gmail.com',
  'gmai.co.id': 'gmail.com',
  // Yahoo typos
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yhoo.com': 'yahoo.com',
  'yaoo.com': 'yahoo.com',
  'yhaoo.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'yahoo.cm': 'yahoo.com',
  'yahoo.co': 'yahoo.com',
  // Outlook & Hotmail typos
  'outlok.com': 'outlook.com',
  'outllok.com': 'outlook.com',
  'outloo.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'outlook.cm': 'outlook.com',
  'hotmal.com': 'hotmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'hotamil.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'hotmail.cm': 'hotmail.com',
  // iCloud & Proton typos
  'iclod.com': 'icloud.com',
  'icoud.com': 'icloud.com',
  'iclould.com': 'icloud.com',
  'icloud.con': 'icloud.com',
  'icloud.cm': 'icloud.com',
  'protonmal.com': 'protonmail.com',
  'protonmial.com': 'protonmail.com',
  'protonmail.con': 'protonmail.com',
};

const MAJOR_DOMAINS_FOR_FUZZY = [
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'icloud.com',
];

function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dp: number[][] = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i++) dp[i][0] = i;
  for (let j = 0; j < cols; j++) dp[0][j] = j;

  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[a.length][b.length];
}

export function detectEmailDomainTypo(domain: string): string | null {
  const clean = domain.trim().toLowerCase();
  if (!clean || KNOWN_VALID_DOMAINS.has(clean)) return null;
  if (EXPLICIT_DOMAIN_TYPOS[clean]) return EXPLICIT_DOMAIN_TYPOS[clean];

  for (const major of MAJOR_DOMAINS_FOR_FUZZY) {
    if (editDistance(clean, major) === 1) {
      return major;
    }
  }
  return null;
}

/**
 * Validates an email address before sending an auth request to Supabase:
 * - Rejects malformed syntax
 * - On signup (`mode === 'register'`), blocks dummy/placeholder/disposable domains to prevent bounces
 * - Detects common email domain typos (e.g. gmal.com / gmial.com -> gmail.com) and offers a suggestion
 */
export function validateAuthEmail(
  rawEmail: string,
  mode: 'login' | 'register'
): EmailValidationResult {
  const normalized = rawEmail.trim().toLowerCase();
  if (!normalized || !EMAIL_FORMAT_REGEX.test(normalized)) {
    return {
      valid: false,
      normalizedEmail: normalized,
      error: 'Please enter a valid email address (e.g. name@gmail.com).',
    };
  }

  const parts = normalized.split('@');
  if (parts.length !== 2) {
    return {
      valid: false,
      normalizedEmail: normalized,
      error: 'Please enter a valid email address.',
    };
  }

  const [localPart, domain] = parts;
  if (
    !localPart ||
    !domain ||
    localPart.startsWith('.') ||
    localPart.endsWith('.') ||
    localPart.includes('..') ||
    domain.startsWith('.') ||
    domain.endsWith('.') ||
    domain.includes('..')
  ) {
    return {
      valid: false,
      normalizedEmail: normalized,
      error: 'Email address format looks invalid. Please check for extra dots or spaces.',
    };
  }

  const domainLabels = domain.split('.');
  const tld = domainLabels[domainLabels.length - 1] ?? '';

  if (
    BLOCKED_TLDS.has(tld) ||
    BLOCKED_DUMMY_DOMAINS.has(domain) ||
    BLOCKED_DISPOSABLE_DOMAINS.has(domain)
  ) {
    if (mode === 'register') {
      return {
        valid: false,
        normalizedEmail: normalized,
        isDummyOrDisposable: true,
        error: `Dummy or disposable email domains ("${domain}") are not allowed. Please use a real email, or click "Try Local Mode" below to test without an account.`,
      };
    }
  }

  const suggestedDomain = detectEmailDomainTypo(domain);
  if (suggestedDomain) {
    const suggestedEmail = `${localPart}@${suggestedDomain}`;
    return {
      valid: mode === 'login',
      normalizedEmail: normalized,
      isTypo: true,
      suggestedDomain,
      suggestedEmail,
      error:
        mode === 'register'
          ? `Did you mean "${suggestedEmail}"? Please fix the domain typo before creating an account.`
          : undefined,
    };
  }

  return {
    valid: true,
    normalizedEmail: normalized,
  };
}
