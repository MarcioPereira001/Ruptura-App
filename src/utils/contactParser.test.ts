import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deduplicateContacts,
  extractContactsFromText,
  normalizeContactEmail,
  parseContactImportFile,
  parseCsvContacts,
  parseVCardContacts,
} from './contactParser';

test('normalizeContactEmail and extractContactsFromText handle mixed formats and deduplicate', () => {
  assert.equal(normalizeContactEmail(' MAILTO:Ana.Paula@Gmail.com '), 'ana.paula@gmail.com');
  assert.equal(normalizeContactEmail('invalid-email'), null);

  const extracted = extractContactsFromText(
    'João Silva <JOAO@exemplo.com>, maria@ruptura.app; joao@exemplo.com\n"Carlos" <carlos@test.org>'
  );
  assert.equal(extracted.length, 3);
  assert.deepEqual(extracted[0], { name: 'João Silva', email: 'joao@exemplo.com' });
  assert.deepEqual(extracted[1], { email: 'maria@ruptura.app' });
  assert.deepEqual(extracted[2], { name: 'Carlos', email: 'carlos@test.org' });
});

test('parseVCardContacts parses Apple/Android vCard files including folded lines and UTF-8 quoted-printable', () => {
  const vcf = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Jo=C3=A3o Pedro',
    'EMAIL;TYPE=INTERNET:joao.pedro@gmail.com',
    'EMAIL;TYPE=WORK:jpedro@empresa.com.br',
    'END:VCARD',
    'BEGIN:VCARD',
    'VERSION:4.0',
    'N:Oliveira;Marina;;;',
    'EMAIL: mari',
    ' na.oliveira@icloud.com',
    'END:VCARD',
  ].join('\r\n');

  const parsed = parseVCardContacts(vcf);
  assert.equal(parsed.length, 3);
  assert.deepEqual(parsed[0], { name: 'João Pedro', email: 'joao.pedro@gmail.com' });
  assert.deepEqual(parsed[1], { name: 'João Pedro', email: 'jpedro@empresa.com.br' });
  assert.deepEqual(parsed[2], { name: 'Marina Oliveira', email: 'marina.oliveira@icloud.com' });
});

test('parseCsvContacts handles semicolon and comma CSV exports', () => {
  const csv = [
    'Nome;E-mail;Telefone',
    'Lucas Andrade;lucas@ruptura.app;11999999999',
    '"Fernanda, Lima";fernanda.lima@outlook.com;21988887777',
  ].join('\n');

  const parsed = parseCsvContacts(csv);
  assert.equal(parsed.length, 2);
  assert.deepEqual(parsed[0], { name: 'Lucas Andrade', email: 'lucas@ruptura.app' });
  assert.deepEqual(parsed[1], { name: 'Fernanda, Lima', email: 'fernanda.lima@outlook.com' });

  const auto = parseContactImportFile('contatos.csv', csv);
  assert.equal(auto.length, 2);

  const limited = deduplicateContacts(
    Array.from({ length: 10 }, (_, i) => ({ email: `user${i}@example.com` })),
    4
  );
  assert.equal(limited.length, 4);
});
