'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const walls = require('../src/wall-presets');

const agreed = [
  ['Brick, open cavity, 100mm aerated block + 13mm plaster', 100, 0.87],
  ['Brick, open cavity, 125mm aerated block + 13mm plaster', 125, 0.77]
];

for (const [label, thickness, u] of agreed) {
  test('agreed aerated-block wall remains selectable without a forced manual U: ' + thickness + 'mm', () => {
    const entry = walls.get(label);
    assert.ok(entry, 'Previously agreed option must be in the ordinary catalogue');
    assert.equal(entry.u, u);
    assert.ok(!entry.custom);
    assert.match(entry.source, /workbook/i);
    assert.ok(entry.layers.some(layer => layer[0] === 'block' && layer[1].includes(thickness + 'mm')));
    assert.ok(entry.layers.some(layer => layer[0] === 'plaster' && layer[1].includes('13mm')));
    for (const ageBand of ['B', 'C', 'H', 'M', 'Unknown']) {
      assert.equal(walls.resolve(label, { ageBand }).u, u, ageBand);
    }
  });
}

test('automatic choices exclude construction categories with unidentified panel or frame build-ups', () => {
  for (const id of ['system', 'system-100', 'park', 'timber-rdsap']) {
    assert.ok(!walls.entries.some(entry => entry.id === id), id);
  }
  for (const entry of walls.entries.filter(entry => !entry.custom)) {
    assert.ok(entry.layers.every(layer => layer[0] !== 'unknown'), entry.label);
  }
});

test('English pre-1976 solid brick includes single-leaf and thicker period walls without inferring them from age', () => {
  for (const [id, thickness, u] of [['solid-brick-102', 102, 2.5], ['solid-brick-330', 330, 1.4], ['solid-brick-450', 450, 1.1]]) {
    const entry = walls.entries.find(entry => entry.id === id);
    assert.ok(entry, id);
    assert.equal(entry.u, u);
    assert.match(entry.source, /Table 13/);
    assert.ok(entry.layers.some(layer => layer[0] === 'brick' && layer[1].includes(thickness + 'mm')));
    assert.equal(walls.resolve(entry.label, { ageBand: 'B', buildYear: '1925' }).u, u);
    assert.equal(walls.resolve(entry.label, { ageBand: 'M', buildYear: '2025' }).u, null);
    assert.equal(walls.resolve(entry.label, { ageBand: 'Unknown' }).u, null);
  }
});

test('timber-frame choices specify the manufacturer insulation and service-zone build-up', () => {
  for (const [id, depth, u, service] of [['timber-140', 140, 0.28, false], ['timber-90-service', 90, 0.36, true]]) {
    const entry = walls.entries.find(entry => entry.id === id);
    assert.ok(entry, id);
    assert.equal(entry.u, u);
    assert.match(entry.source, /ROCKWOOL/);
    assert.match(entry.url, /^https:\/\/www\.rockwool\.com\//);
    assert.ok(entry.layers.some(layer => layer[0] === 'timber' && layer[1].includes(depth + 'mm')));
    assert.ok(entry.layers.some(layer => /OSB/.test(layer[1])));
    assert.ok(entry.layers.some(layer => /Plasterboard/.test(layer[1])));
    assert.equal(entry.layers.some(layer => /25mm service void/.test(layer[1])), service);
    assert.match(entry.assumptions, /15%/);
    assert.match(entry.assumptions, /0\.034/);
    assert.equal(walls.resolve(entry.label, { ageBand: 'Unknown' }).u, u);
  }
});

test('all previously supported specified examples retain their values', () => {
  for (const [id, u] of [['solid-brick', 1.7], ['ou-open', 1.49], ['ou-filled', 0.52], ['bosch-open', 0.86], ['bosch-filled', 0.39], ['cob', 0.8]]) {
    assert.equal(walls.entries.find(entry => entry.id === id)?.u, u, id);
  }
});
