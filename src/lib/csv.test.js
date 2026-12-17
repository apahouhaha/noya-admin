import test from 'node:test'
import assert from 'node:assert/strict'
import { ACCOUNTING_COLUMNS, CLIENT_COLUMNS, cell, toCsv } from './csv.js'

test('une cellule ne peut pas devenir une formule', () => { for (const s of ['=1+1', '+33', '-2', '@A1', '\t=1']) assert.ok(cell(s).replace(/^"/, '').startsWith("'"), s) })
test('séparateurs, guillemets et retours à la ligne protégés', () => assert.equal(cell('a;"b"\nc'), '"a;""b""\nc"'))
test('nombre à la française, vide si absent', () => { assert.equal(cell(29.5), '29,5'); assert.equal(cell(null), '') })
test('SIRET et téléphone restent du texte, même piégés', () => {
  const row = { no: 1001, kind: 'merchant', name: 'Café', siret: '01234567890123', phone: '=HYPERLINK("x")03 20', zip: '02100', tags: ['a', 'b'] }
  const line = toCsv(CLIENT_COLUMNS, [row]).split('\r\n')[1]
  assert.ok(line.includes('"=""01234567890123"""') && line.includes('"=""02100"""') && !line.includes('HYPERLINK'))
  assert.ok(toCsv(ACCOUNTING_COLUMNS, [row]).startsWith('﻿Code tiers;Compte;'))
})
