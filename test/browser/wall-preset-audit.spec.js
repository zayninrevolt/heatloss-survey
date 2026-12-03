'use strict';
const { test, expect } = require('@playwright/test');
const catalogue = require('../../src/wall-presets');
const fixed = 'Brick, filled cavity, brick + plaster (50mm mineral wool)';
async function set(page, fields) { await page.evaluate(fields => { for (const [id, value] of Object.entries(fields)) { const el = document.getElementById(id); if (!el) throw Error('Missing field ' + id); el.value = value; if (el.value !== value) throw Error('Rejected ' + id); el.dispatchEvent(new Event('change', { bubbles: true })); } }, fields); }
async function setup(page) {
  await page.goto('/index.html'); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.locator('#radsTab').click();
  await set(page, { r_ceiling:'2.4', hl_outdoor_temp:'-3', hl_ground_temp:'10', hl_property_age_band:'C', hl_bridge_method:'None', hl_reheat_factor:'1', hl_exposed_location:'1', hl_high_ceiling_factor:'1', hl_radiator_temperature:'55', rad_lounge_len:'4', rad_lounge_wid:'3', rad_lounge_outside:'1', hl_lounge_indoor_temp:'21', hl_lounge_internal_wall_count:'0', hl_lounge_wall_type:fixed, hl_lounge_window_type:'No windows', hl_lounge_window_count:'0', hl_lounge_door_type:'No external door', hl_lounge_door_count:'0', hl_lounge_floor_type:'Insulated solid ground floor', hl_lounge_loft_type:'Plasterboard with 200mm insulation', hl_lounge_ventilation_mode:'Automatic', hl_lounge_ventilation_device:'No additional vent or flue' });
}
const room = page => page.evaluate(() => window.heatLossResultsV60.rooms.find(r => r.key === 'lounge'));

test('audited wall U-values and provenance reach the live calculation and printed assumptions', async ({ page }) => {
  await setup(page);
  await expect(page.locator('#hl_lounge_wall_known_u')).toBeHidden();
  await expect(page.locator('#hl_lounge_wall_known_u_source')).toBeHidden();
  const before = await room(page);
  await set(page, { hl_lounge_wall_type:catalogue.KNOWN });
  await expect(page.locator('#hl_lounge_wall_known_u')).toBeVisible();
  expect((await room(page)).complete).toBe(false);
  await set(page, { hl_lounge_wall_known_u:'0.27' });
  expect((await room(page)).complete).toBe(false);
  await set(page, { hl_lounge_wall_known_u_source:'Synthetic manufacturer design report, wall W1' });
  const after = await room(page);
  expect(after.complete).toBe(true); expect(after.wallU).toBe(0.27);
  expect(before.wallLength).toBe(3); expect(before.height).toBe(2.4);
  expect(after.totalWatts - before.totalWatts).toBeCloseTo((0.27 - 0.52) * 3 * 2.4 * (21 - -3), 8);
  const print = await page.evaluate(() => buildPrintHtml('Synthetic audited wall', ['Heat Loss'], 'portrait'));
  expect(print).toContain('0.27 W/m²K'); expect(print).toContain('Synthetic manufacturer design report, wall W1');
  await page.locator('#hl_lounge_wall_known_u_source').locator('..').screenshot({ path:test.info().outputPath('known-wall-source.png') });
  const saved = await page.evaluate(() => getData());
  await page.reload(); await page.locator('#radsTab').click();
  expect(await page.evaluate(() => getData())).toEqual(saved);
  expect((await room(page)).wallU).toBe(0.27);
  await set(page, { hl_lounge_wall_known_u:'6' }); expect((await room(page)).complete).toBe(false);
});

test('supported wall menu includes every catalogue option', async ({ page }) => {
  await setup(page);
  const options = await page.locator('#hl_lounge_wall_type option').evaluateAll(ns => ns.map(n => n.value).filter(Boolean));
  expect(options).toEqual(catalogue.entries.map(e => e.label));
});

for (const entry of catalogue.entries.filter(e => !e.custom)) {
  test(`wall preset ${entry.id} shows its U-value, source and source-matched diagram`, async ({ page }) => {
    await setup(page);
    await set(page, { hl_property_age_band:'C', hl_lounge_wall_type:entry.label });
    const resolved = await room(page);
    expect(resolved.complete, entry.label).toBe(true);
    expect(resolved.wallU, entry.label).toBe(entry.u);
    const description = page.locator('#hl_lounge_wall_type_build_up');
    await expect(description).toContainText(entry.u.toFixed(2) + ' W/m²K');
    await expect(description).toContainText(entry.source);
    expect(await page.evaluate(() => buildPrintHtml('Wall source', ['Heat Loss'], 'portrait'))).toContain(entry.source);
  });
}

test('retired saved wall selections remain identifiable, persistently block sizing, and do not silently change material', async ({ page }) => {
  await setup(page);
  const data = await page.evaluate(() => getData());
  data._calcMethodVersion = '4'; data.hl_lounge_wall_type = 'Modern insulated wall';
  await page.locator('#loadFile').setInputFiles({ name:'synthetic-old-wall.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(data)) });
  await page.locator('#radsTab').click();
  await expect(page.locator('#hl_lounge_wall_type')).toHaveValue('Modern insulated wall');
  await expect(page.locator('#hl_lounge_wall_type option:checked')).toBeDisabled();
  let result = await room(page);
  expect(result.complete).toBe(false); expect(result.wallU).toBe(0);
  expect(result.warnings.join(' ')).toMatch(/retired.*review|review.*retired/i);
  expect(result.radiator).toBeNull();
  await expect(page.locator('#rad_lounge_new_size')).toHaveValue('');
  await expect(page.locator('#rad_lounge_new_size')).toHaveJSProperty('readOnly', true);
  expect(await page.evaluate(() => buildPrintHtml('Old wall review', ['Heat Loss'], 'portrait'))).toContain('Modern insulated wall');
  await page.reload(); await page.locator('#radsTab').click();
  await expect(page.locator('#hl_lounge_wall_type')).toHaveValue('Modern insulated wall');
  expect((await room(page)).complete).toBe(false);
  await set(page, { hl_lounge_wall_type:fixed }); expect((await room(page)).complete).toBe(true);
});

test('known-U property defaults copy value and evidence together without altering geometry', async ({ page }) => {
  await setup(page); const before = await room(page);
  await set(page, { hl_default_wall:catalogue.KNOWN, hl_default_wall_known_u:'0.31', hl_default_wall_known_u_source:'Synthetic design report, standard wall' });
  page.on('dialog', d => d.accept()); await page.evaluate(() => document.getElementById('hl_apply_defaults').click());
  const after = await room(page);
  expect(after.wallU).toBe(0.31); expect(after.length).toBe(before.length); expect(after.width).toBe(before.width);
  expect(after.wallSource).toBe('Synthetic design report, standard wall');
  const state = await page.evaluate(() => getData());
  expect(state.hl_kitchen_wall_known_u).toBe('0.31'); expect(state.hl_kitchen_wall_known_u_source).toBe('Synthetic design report, standard wall');
});

test('an explicitly cleared current wall is not revived from an older supported preset alias', async ({ page }) => {
  await setup(page);
  const data = await page.evaluate(() => getData());
  data._calcMethodVersion = '4'; data.hl_lounge_wall_type = ''; data.hl_lounge_wall_preset = fixed;
  await page.locator('#loadFile').setInputFiles({ name:'synthetic-cleared-wall.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(data)) });
  await page.locator('#radsTab').click();
  await expect(page.locator('#hl_lounge_wall_type')).toHaveValue('');
  expect((await room(page)).complete).toBe(false);
  await page.reload(); await page.locator('#radsTab').click();
  await expect(page.locator('#hl_lounge_wall_type')).toHaveValue('');
});

test('scoped RdSAP presets refuse unknown or incompatible construction ages', async ({ page }) => {
  await setup(page); const brick = catalogue.entries.find(e => e.id === 'solid-brick').label;
  await set(page, { hl_property_age_band:'C', hl_lounge_wall_type:brick }); expect((await room(page)).wallU).toBe(1.7);
  await set(page, { hl_property_age_band:'H' }); expect((await room(page)).complete).toBe(false);
  await set(page, { hl_property_age_band:'Unknown' }); expect((await room(page)).complete).toBe(false);
  await set(page, { hl_property_age_band:'C' }); expect((await room(page)).complete).toBe(true);
});
