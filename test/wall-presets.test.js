'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const walls = require('../src/wall-presets.js');

test('wall catalogue replaces vague fixed values with documented and scoped constructions', () => {
  assert.equal(walls.entries.length, 14);
  assert.equal(new Set(walls.entries.map(e => e.label)).size, walls.entries.length);
  for (const entry of walls.entries) {
    assert.ok(entry.source, entry.label);
    assert.ok(entry.assumptions, entry.label);
    assert.ok(entry.layers.length > 0, entry.label);
    if (!entry.custom) { assert.ok(entry.u > 0); assert.ok(entry.source.includes('RdSAP') || entry.source.includes('Open University') || entry.source.includes('Bosch')); }
  }
  assert.ok(!walls.entries.some(e => e.label === 'Modern insulated wall'));
  assert.ok(!walls.entries.some(e => e.label === 'Cavity wall, insulated'));
});

test('wall defaults have exact source values and enforce their published age scope', () => {
  const timber = walls.entries.find(e => e.id === 'timber-rdsap');
  assert.equal(timber.u, 0.4);
  assert.equal(walls.resolve(timber.label, { ageBand: 'H' }).u, 0.4);
  for (const ageBand of ['A', 'F', 'J', 'Unknown']) {
    const r = walls.resolve(timber.label, { ageBand });
    assert.equal(r.u, null); assert.match(r.issue, /age|1983|2002/);
  }
  const brick = walls.entries.find(e => e.id === 'solid-brick');
  assert.equal(walls.resolve(brick.label, { ageBand: 'C' }).u, 1.7);
  const stone = walls.entries.find(e => e.id === 'stone');
  assert.ok(Math.abs(stone.u - 54.876 * Math.pow(500, -0.561)) < 1e-12);
  for (const [id, resistance] of [['solid-50', 1.5], ['solid-100', 2.75]]) {
    const entry = walls.entries.find(e => e.id === id);
    assert.ok(Math.abs(entry.u - 1 / (1 / 1.7 + resistance)) < 1e-12);
  }
  const park = walls.entries.find(e => e.id === 'park');
  assert.equal(walls.resolve(park.label, { ageBand: 'I' }).u, 0.7);
  assert.equal(walls.resolve(park.label, { ageBand: 'J' }).u, null);
  assert.equal(walls.resolve(park.label, { ageBand: 'J', buildYear: '2005' }).u, 0.7);
  assert.equal(walls.resolve(park.label, { ageBand: 'J', buildYear: '2006' }).u, null);
});

test('named cavity examples remain distinct and user-entered U-values require a source', () => {
  assert.equal(walls.resolve('Brick, unfilled cavity, brick + plaster').u, 1.49);
  assert.equal(walls.resolve('Brick, filled cavity, brick + plaster (50mm mineral wool)').u, 0.52);
  assert.equal(walls.entries.find(e => e.id === 'bosch-open').u, 0.86);
  assert.equal(walls.entries.find(e => e.id === 'bosch-filled').u, 0.39);
  for (const knownU of ['', '0', '-1', 'NaN', 'Infinity', '6']) {
    assert.equal(walls.resolve(walls.KNOWN, { knownU, source: 'Test design report' }).u, null);
  }
  assert.equal(walls.resolve(walls.KNOWN, { knownU: '0.27', source: '' }).u, null);
  assert.equal(walls.resolve(walls.KNOWN, { knownU: '0.27', source: 'Design report, wall W1' }).u, 0.27);
});

test('retired and unrecognised walls fail closed without silently substituting a construction', () => {
  for (const label of Object.keys(walls.legacy)) {
    const result = walls.resolve(label, { ageBand: 'H' });
    assert.equal(result.u, null, label); assert.match(result.issue, /review|retired/i);
    assert.ok(result.issue.includes(label));
  }
  assert.equal(walls.resolve('Unrecognised imported wall').u, null);
});
