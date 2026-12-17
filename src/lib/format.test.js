import test from 'node:test'
import assert from 'node:assert/strict'
import { ago, bytes, num, plural, trend } from './format.js'

test('durées', () => { const n = Date.parse('2026-12-17T12:00:00Z'); assert.equal(ago('2026-12-17T11:58:00Z', n), 'il y a 2 min'); assert.equal(ago(null), 'jamais'); assert.equal(ago('2026-12-17T12:00:05Z', n), 'à l\'instant') })
test('valeur non mesurée jamais montrée comme zéro', () => { assert.equal(num(null), '–'); assert.equal(bytes(undefined), '–'); assert.equal(num(0), '0') })
test('évolution sans base de comparaison', () => { assert.equal(trend(5, 0), null); assert.equal(trend(15, 10), 50) })
test('pluriels', () => { assert.equal(plural(1, 'alerte'), '1 alerte'); assert.equal(plural(2, 'établissement'), '2 établissements') })
