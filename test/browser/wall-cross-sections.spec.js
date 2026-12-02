'use strict';
const { test, expect } = require('@playwright/test');
const { prepare: prepareReference, setFields } = require('../helpers/reference-natural-driver');
async function prepare(page) { await prepareReference(page); await setFields(page, { hl_property_age_band: 'H' }); }
const picker = (page, id = 'hl_lounge_wall_type') => page.locator('#' + id + '_picker');
const values = page => page.evaluate(() => JSON.stringify(window.heatLossResultsV60));

test('wall picker shows a labelled cross-section for every unchanged construction option', async ({ page }) => {
  await prepare(page);
  const before = await values(page);
  const options = await page.locator('#hl_lounge_wall_type option').evaluateAll(nodes => nodes.map(n => n.value));
  await picker(page).click();
  const list = page.locator('#hl_lounge_wall_type_choices');
  await expect(list).toBeVisible();
  await expect(list.getByRole('option')).toHaveCount(options.length);
  const diagrams = await list.getByRole('option').evaluateAll(nodes => nodes.filter(n => n.dataset.value).map(n => ({
    value: n.dataset.value, svg: !!n.querySelector('svg'), layers: n.querySelector('.wall-picker-layers')?.textContent
  })));
  expect(diagrams.map(n => n.value)).toEqual(options.filter(Boolean));
  for (const diagram of diagrams) { expect(diagram.svg, diagram.value).toBe(true); expect(diagram.layers, diagram.value).toBeTruthy(); }
  await expect(list).toContainText('Outside'); await expect(list).toContainText('Inside');
  await expect(list).toContainText('Illustrative');
  await list.screenshot({ path: test.info().outputPath('wall-picker-desktop-open.png') });
  await page.keyboard.press('Escape');
  expect(await values(page)).toBe(before);
  await expect(picker(page).locator('svg')).toHaveCount(1);
});

test('wall descriptions explain the pictured build-up and remain visible after selection', async ({ page }) => {
  await prepare(page);
  const before = await values(page);
  await picker(page).click();
  const list = page.locator('#hl_lounge_wall_type_choices');
  const timber = list.getByRole('option', { name: 'Timber frame, brick clad, 140mm mineral wool (ROCKWOOL example)', exact: true });
  await expect(timber).toContainText('Outside → Brick outer leaf → 50mm clear cavity → Standard breather membrane → OSB sheathing → 140mm studs with 140mm mineral wool → Standard vapour control layer → Plasterboard lining → Inside');
  await expect(timber).toContainText('Manufacturer reference');
  await expect(timber).toContainText('Reference U: 0.28 W/m²K');
  await expect(timber.locator('svg rect').first()).toHaveAttribute('fill', '#c97d60');
  await expect(list.getByRole('option', { name: 'Modern insulated wall', exact: true })).toHaveCount(0);
  const generic = list.getByRole('option', { name: 'System build, as built before 1967, England (RdSAP default)', exact: true });
  await expect(generic).toHaveCount(0);
  const insulated = list.getByRole('option', { name: '225mm solid brick + 50mm added insulation, before 1976 (RdSAP)', exact: true });
  await expect(insulated).toContainText('External insulation: Outside →');
  await expect(insulated).toContainText('Internal insulation: Outside →');
  await expect(insulated).toContainText('50mm insulation');
  await page.keyboard.press('Escape');
  expect(await values(page)).toBe(before);
  await setFields(page, { hl_lounge_wall_type: 'Timber frame, brick clad, 140mm mineral wool (ROCKWOOL example)' });
  const selectedResult = await values(page);
  const detail = page.locator('#hl_lounge_wall_type_build_up');
  await expect(detail).toBeVisible();
  await expect(detail).toContainText('OSB sheathing → 140mm studs with 140mm mineral wool → Standard vapour control layer → Plasterboard lining');
  await expect(picker(page)).toHaveAttribute('aria-describedby', 'hl_lounge_wall_type_build_up');
  await expect(picker(page).locator('..').locator('small', { hasText: 'Brick/brick examples' })).toBeHidden();
  await picker(page).locator('..').screenshot({ path: test.info().outputPath('timber-wall-description-desktop.png') });
  await page.reload(); await page.locator('#radsTab').click();
  await expect(detail).toContainText('Plasterboard lining');
  expect(await values(page)).toBe(selectedResult);
  await setFields(page, { hl_lounge_wall_type: 'Brick, unfilled cavity, brick + plaster' });
  await expect(picker(page).locator('..').locator('small', { hasText: 'Brick/brick examples' })).toBeVisible();
  await expect(picker(page).locator('..').locator('small', { hasText: 'Brick/brick examples' })).toContainText('Open University');
  await setFields(page, { hl_lounge_wall_type: '' });
  await expect(detail).toBeHidden();
});

test('wall diagram selection uses the canonical field and survives reload and JSON import', async ({ page, browser }) => {
  await prepare(page);
  const baseline = await values(page);
  const prior = await page.locator('#hl_lounge_wall_type').inputValue();
  const label = 'Brick, filled cavity, brick + plaster (50mm mineral wool)';
  await picker(page).click();
  await page.locator('#hl_lounge_wall_type_choices').getByRole('option', { name: label, exact: true }).click();
  await expect(page.locator('#hl_lounge_wall_type')).toHaveValue(label);
  await expect(picker(page)).toContainText(label);
  const result = await page.evaluate(() => window.heatLossResultsV60.rooms.find(r => r.key === 'lounge'));
  expect(result.wallU).toBe(0.52);
  const after = await values(page);
  const data = await page.evaluate(() => getData());
  await page.reload(); await page.locator('#radsTab').click();
  await expect(picker(page)).toContainText(label);
  expect(await values(page)).toBe(after);
  const context = await browser.newContext(); const other = await context.newPage();
  await other.goto(page.url());
  await other.locator('#loadFile').setInputFiles({ name: 'synthetic-wall.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await other.locator('#radsTab').click();
  await expect(picker(other)).toContainText(label);
  expect(await values(other)).toBe(after);
  await context.close();
  await setFields(page, { hl_lounge_wall_type: prior });
  expect(await values(page)).toBe(baseline);
});

test('wall picker supports keyboard navigation, cancellation and property-default propagation', async ({ page }) => {
  await prepare(page);
  const options = await page.locator('#hl_lounge_wall_type option').evaluateAll(nodes => nodes.map(n => n.value));
  const before = await values(page);
  await picker(page).focus(); await page.keyboard.press('ArrowDown');
  await page.keyboard.press('End'); await page.keyboard.press('Escape');
  await expect(picker(page)).toBeFocused(); expect(await values(page)).toBe(before);
  await page.keyboard.press('Enter'); await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  await expect(page.locator('#hl_lounge_wall_type')).toHaveValue(options[1]);
  await expect(picker(page)).toHaveAttribute('aria-expanded', 'false');
  await page.evaluate(() => document.getElementById('hl_default_wall_picker').closest('details').open = true);
  await picker(page, 'hl_default_wall').click();
  const label = 'Brick, unfilled cavity, brick + plaster';
  await page.locator('#hl_default_wall_choices').getByRole('option', { name: label, exact: true }).click();
  page.on('dialog', d => d.accept());
  await page.evaluate(() => document.getElementById('hl_apply_defaults').click());
  await expect(picker(page)).toContainText(label);
  const constructions = await page.evaluate(() => allRoomNames().map(name => document.getElementById('hl_' + roomKeyFromName(name) + '_wall_type').value));
  expect(constructions.every(value => value === label)).toBe(true);
});

test('wall visual enhancement changes no survey value or calculated field across every preset', async ({ page, browser }) => {
  test.setTimeout(90000);
  await prepare(page);
  const context = await browser.newContext(); const plain = await context.newPage();
  await plain.route('**/src/wall-picker.js?*', route => route.abort());
  await prepare(plain);
  await expect(plain.locator('#hl_lounge_wall_type')).toBeVisible();
  await expect(picker(plain)).toHaveCount(0);
  const options = await page.locator('#hl_lounge_wall_type option').evaluateAll(nodes => nodes.map(n => n.value).filter(Boolean));
  for (const label of options) {
    await setFields(page, { hl_lounge_wall_type: label });
    await setFields(plain, { hl_lounge_wall_type: label });
    expect(await values(page), label).toBe(await values(plain));
    expect(await page.evaluate(() => getData()), label).toEqual(await plain.evaluate(() => getData()));
  }
  await context.close();
});

test('wall picker handles typeahead, blank selection, outside click and rebuilt forms', async ({ page }) => {
  await prepare(page);
  await picker(page).focus(); await page.keyboard.type('Timber');
  await page.keyboard.press('Enter');
  await expect(page.locator('#hl_lounge_wall_type')).toHaveValue('Timber frame, brick clad, 140mm mineral wool (ROCKWOOL example)');
  await picker(page).click(); await page.keyboard.press('Home'); await page.keyboard.press('Enter');
  await expect(page.locator('#hl_lounge_wall_type')).toHaveValue('');
  await expect(picker(page)).toContainText('Choose wall construction');
  await picker(page).click(); await page.locator('#radsTab').click();
  await expect(picker(page)).toHaveAttribute('aria-expanded', 'false');
  const data = await page.evaluate(() => getData());
  await page.evaluate(data => setData(data), data);
  await expect(page.locator('#hl_lounge_wall_type_choices')).toHaveCount(1);
  await expect(picker(page)).toHaveCount(1);
  const invalidLabels = await page.locator('label[for]').evaluateAll(labels => labels.filter(label => !document.getElementById(label.htmlFor)).map(label => label.htmlFor));
  expect(invalidLabels.filter(id => id.endsWith('_picker'))).toEqual([]);
});

test('wall picker remains usable on a narrow touchscreen without overflowing the viewport', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await prepare(page);
  await picker(page).tap();
  const list = page.locator('#hl_lounge_wall_type_choices');
  await expect(list).toBeVisible();
  const box = await list.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(390);
  const label = '100mm brick, open cavity, 125mm lightweight block + 13mm plaster (Bosch)';
  await list.getByRole('option', { name: label, exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath('wall-picker-mobile-open.png'), fullPage: false });
  await list.getByRole('option', { name: label, exact: true }).tap();
  await expect(picker(page)).toContainText(label);
  await expect(page.locator('#hl_lounge_wall_type')).toHaveValue(label);
  await page.screenshot({ path: test.info().outputPath('wall-picker-mobile-selected.png'), fullPage: false });
  await picker(page).tap();
  const timber = list.getByRole('option', { name: 'Timber frame, brick clad, 140mm mineral wool (ROCKWOOL example)', exact: true });
  await timber.scrollIntoViewIfNeeded(); await timber.tap();
  await expect(page.locator('#hl_lounge_wall_type_build_up')).toContainText('Plasterboard lining');
  await picker(page).locator('..').screenshot({ path: test.info().outputPath('timber-wall-description-mobile.png') });
  await context.close();
});
