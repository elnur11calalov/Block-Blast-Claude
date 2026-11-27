import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateName, cleanName, defaultNameFrom } from '../www/js/names.js';

test('düzgün adlar qəbul olunur (az/tr/ru hərfləri daxil)', () => {
  for (const n of ['Elnur', 'Ağa Şəhriyar', 'Gökçe_99', 'Мария', 'X.Y-Z']) assert.ok(validateName(n).ok, n);
});

test('uzunluq, simvol və söyüş yoxlaması', () => {
  assert.equal(validateName('a').reason, 'length');
  assert.equal(validateName('a'.repeat(17)).reason, 'length');
  // HTML simvolları silinir, nəticədə < > qalmır
  const html = validateName('<img src=x>');
  assert.ok(!/[<>]/.test(html.value));
  assert.equal(validateName('__x').reason, 'chars');
  assert.equal(validateName('fuckboy').reason, 'bad');
  assert.equal(validateName('Ad min').ok, true);
  assert.equal(validateName('admin').reason, 'bad');
});

test('görünməz simvollar və artıq boşluqlar təmizlənir', () => {
  assert.equal(cleanName('  El​nur   Cəlalov  '), 'Elnur Cəlalov');
});

test('Google adından ilkin ad', () => {
  assert.equal(defaultNameFrom('Elnur Calalov'), 'Elnur');
  assert.equal(defaultNameFrom(''), null);
});
