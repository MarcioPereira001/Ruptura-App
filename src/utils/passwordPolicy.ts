const COMMON_WEAK_PASSWORDS = new Set([
  '123456',
  '1234567',
  '12345678',
  '123456789',
  '1234567890',
  '00000000',
  '11111111',
  '22222222',
  '12312312',
  '12341234',
  'password',
  'password1',
  'password123',
  'passw0rd',
  'qwerty',
  'qwerty123',
  'qwertyui',
  'qwertyuiop',
  'asdfghjk',
  'zxcvbnm',
  'abc12345',
  'abcd1234',
  'admin123',
  'admin1234',
  'letmein1',
  'welcome1',
  'iloveyou',
  'mudar123',
  'trocar123',
  'senha123',
  'senha1234',
  'senhaforte',
  'minhasenha',
  'aurora10',
  'aurora123',
  'auroran10',
  'milagre10',
  'test1234',
]);

export interface PasswordPolicyResult {
  minLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  notCommonWeak: boolean;
  score: number;
  isValid: boolean;
  firstError: string | null;
}

export function isCommonOrWeakPassword(
  password: string,
  context?: { email?: string; username?: string; fullName?: string }
): boolean {
  const cleaned = password.trim().toLowerCase();
  if (!cleaned) return true;

  const alphaNum = cleaned.replace(/[^a-z0-9]/g, '');
  if (COMMON_WEAK_PASSWORDS.has(cleaned) || COMMON_WEAK_PASSWORDS.has(alphaNum)) {
    return true;
  }

  // Bloqueia sequências repetitivas triviais como "aaaaa1!A" ou "11111aaaa"
  if (cleaned.length >= 6 && (new Set(cleaned).size <= 2 || /(.)\1{4,}/.test(cleaned))) {
    return true;
  }

  const emailLocal = context?.email?.split('@')[0]?.trim().toLowerCase();
  if (emailLocal && emailLocal.length >= 4 && cleaned.includes(emailLocal)) {
    return true;
  }

  const cleanUsername = context?.username?.trim().toLowerCase();
  if (cleanUsername && cleanUsername.length >= 4 && cleaned.includes(cleanUsername)) {
    return true;
  }

  return false;
}

export function evaluatePasswordPolicy(
  password: string,
  context?: { email?: string; username?: string; fullName?: string }
): PasswordPolicyResult {
  const value = typeof password === 'string' ? password : '';
  const minLength = value.length >= 8;
  const hasUppercase = /\p{Lu}/u.test(value);
  const hasLowercase = /\p{Ll}/u.test(value);
  const hasNumber = /\d/.test(value);
  const hasSpecial = /[^A-Za-z0-9\p{L}\s]/u.test(value);
  const notCommonWeak = value.length > 0 && !isCommonOrWeakPassword(value, context);

  const checks = [minLength, hasUppercase, hasLowercase, hasNumber, hasSpecial];
  const score = checks.filter(Boolean).length;
  const isValid = minLength && hasUppercase && hasLowercase && hasNumber && hasSpecial && notCommonWeak;

  let firstError: string | null = null;
  if (!minLength) {
    firstError = 'A senha deve ter no mínimo 8 caracteres.';
  } else if (!hasUppercase) {
    firstError = 'Inclua pelo menos 1 letra maiúscula na senha.';
  } else if (!hasLowercase) {
    firstError = 'Inclua pelo menos 1 letra minúscula na senha.';
  } else if (!hasNumber) {
    firstError = 'Inclua pelo menos 1 número na senha.';
  } else if (!hasSpecial) {
    firstError = 'Inclua pelo menos 1 caractere especial (ex.: !@#$%&*).';
  } else if (!notCommonWeak) {
    firstError = 'Esta senha é muito comum ou usa seu e-mail/usuário. Escolha outra combinação.';
  }

  return {
    minLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSpecial,
    notCommonWeak,
    score,
    isValid,
    firstError,
  };
}
