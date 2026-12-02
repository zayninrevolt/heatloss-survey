'use strict';
const { test, expect } = require('@playwright/test');
const { prepare, setFields } = require('../helpers/reference-natural-driver');
const agreed = [
  ['Brick, open cavity, 100mm aerated block + 13mm plaster', 0.87],
  ['Brick, open cavity, 125mm aerated block + 13mm plaster', 0.77]
];
const room = page => page.evaluate(() => window.heatLossResultsV60.rooms.find(r => r.key === 'lounge'));

for (const [label, u] of agreed) test('agreed aerated wall is selectable and restores its original calculation: ' + u, async ({ page, browser }, info) => {
  await prepare(page);
  const baseline = await room(page);
  const saved = await page.evaluate(() => getData());
  saved._calcMethodVersion = '4';
  saved.hl_lounge_wall_type = label;
  await page.locator('#loadFile').setInputFiles({ name:'synthetic-agreed-wall.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(saved)) });
  await page.locator('#radsTab').click();
  await expect(page.locator('#hl_lounge_wall_type option:checked')).toBeEnabled();
  await expect(page.locator('#hl_lounge_wall_type')).toHaveValue(label);
  await expect(page.locator('#hl_lounge_wall_known_u')).toBeHidden();
  const after = await room(page);
  expect(after.complete).toBe(true);
  expect(after.wallU).toBe(u);
  const area = baseline.wallLength * baseline.height - baseline.windowArea - baseline.doorArea;
  expect(area).toBeGreaterThan(0);
  const delta = (u - baseline.wallU) * area * (baseline.indoor - baseline.outdoor);
  expect(after.fabricWatts - baseline.fabricWatts).toBeCloseTo(delta, 8);
  expect(after.ventilationWatts).toBe(baseline.ventilationWatts);
  expect(after.bridgeWatts).toBe(baseline.bridgeWatts);
  expect(after.totalWatts - baseline.totalWatts).toBeCloseTo(delta, 8);
  await expect(page.locator('#hl_lounge_wall_type_build_up')).toContainText('workbook');
  await page.locator('#hl_lounge_wall_type_build_up').screenshot({ path:info.outputPath('restored-wall-build-up.png') });
  const print = await page.evaluate(() => buildPrintHtml('Synthetic restored wall', ['Heat Loss'], 'portrait'));
  expect(print).toContain(label);
  expect(print).toContain(u.toFixed(2) + ' W/m²K');
  expect(print).toContain('workbook');
  const state = await page.evaluate(() => getData());
  const results = await page.evaluate(() => JSON.stringify(window.heatLossResultsV60));
  await page.reload(); await page.locator('#radsTab').click();
  expect(await page.evaluate(() => getData())).toEqual(state);
  expect(await page.evaluate(() => JSON.stringify(window.heatLossResultsV60))).toBe(results);
  const context = await browser.newContext();
  try {
    const other = await context.newPage(); await other.goto(page.url());
    await other.locator('#loadFile').setInputFiles({ name:'synthetic-restored-wall-roundtrip.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(state)) });
    await other.locator('#radsTab').click();
    expect(await other.evaluate(() => getData())).toEqual(state);
    expect(await other.evaluate(() => JSON.stringify(window.heatLossResultsV60))).toBe(results);
    await expect(other.locator('#hl_lounge_wall_type option:checked')).toBeEnabled();
  } finally { await context.close(); }
});

test('both agreed aerated-block choices remain available as property defaults', async ({ page }) => {
  await prepare(page);
  page.on('dialog', dialog => dialog.accept());
  for (const [label, u] of agreed) {
    await expect(page.locator('#hl_default_wall option').filter({ hasText:label })).toBeEnabled();
    await setFields(page, { hl_default_wall:label });
    await page.evaluate(() => document.getElementById('hl_apply_defaults').click());
    const selections = await page.evaluate(() => allRoomNames().map(name => document.getElementById('hl_' + roomKeyFromName(name) + '_wall_type').value));
    expect(selections.length).toBeGreaterThan(1);
    expect(selections.every(value => value === label)).toBe(true);
    expect((await room(page)).wallU).toBe(u);
  }
});
