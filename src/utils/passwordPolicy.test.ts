import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePasswordPolicy, isCommonOrWeakPassword } from './passwordPolicy';

test('evaluatePasswordPolicy enforces all 5 strength criteria and rejects weak/leaked passwords', () => {
  const short = evaluatePasswordPolicy('Ab1!');
  assert.equal(short.minLength, false);
  assert.equal(short.hasUppercase, true);
  assert.equal(short.hasLowercase, true);
  assert.equal(short.hasNumber, true);
  assert.equal(short.hasSpecial, true);
  assert.equal(short.isValid, false);

  const missingSpecial = evaluatePasswordPolicy('RupturaForca2026');
  assert.equal(missingSpecial.minLength, true);
  assert.equal(missingSpecial.hasUppercase, true);
  assert.equal(missingSpecial.hasLowercase, true);
  assert.equal(missingSpecial.hasNumber, true);
  assert.equal(missingSpecial.hasSpecial, false);
  assert.equal(missingSpecial.isValid, false);

  const missingUpper = evaluatePasswordPolicy('minhasenha!9');
  assert.equal(missingUpper.hasUppercase, false);
  assert.equal(missingUpper.isValid, false);

  const missingLower = evaluatePasswordPolicy('SENHAFORTE!9');
  assert.equal(missingLower.hasLowercase, false);
  assert.equal(missingLower.isValid, false);

  const missingNumber = evaluatePasswordPolicy('SenhaForte!@');
  assert.equal(missingNumber.hasNumber, false);
  assert.equal(missingNumber.isValid, false);
});

test('isCommonOrWeakPassword blocks leaked/common patterns while allowing name/date when all 5 criteria pass', () => {
  assert.equal(isCommonOrWeakPassword('Password123!'), true);
  assert.equal(isCommonOrWeakPassword('Qwerty123!'), true);
  assert.equal(isCommonOrWeakPassword('Ruptura123!'), true);
  assert.equal(isCommonOrWeakPassword('aaaaaaaa1!A'), true);

  // Senha com nome e data é permitida quando cumpre os 5 critérios
  const withNameAndDate = evaluatePasswordPolicy('Mariana#2026', {
    email: 'mariana@exemplo.com',
    username: 'mariana.ruptura',
  });
  assert.equal(withNameAndDate.isValid, true);
  assert.equal(withNameAndDate.score, 5);

  const strong = evaluatePasswordPolicy('Despert@r2026!', {
    email: 'mariana@exemplo.com',
    username: 'mariana.ruptura',
  });
  assert.equal(strong.minLength, true);
  assert.equal(strong.hasUppercase, true);
  assert.equal(strong.hasLowercase, true);
  assert.equal(strong.hasNumber, true);
  assert.equal(strong.hasSpecial, true);
  assert.equal(strong.notCommonWeak, true);
  assert.equal(strong.score, 5);
  assert.equal(strong.isValid, true);
  assert.equal(strong.firstError, null);
});
