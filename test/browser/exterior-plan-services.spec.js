const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');
const { point, tap, options } = require('../helpers/floor-plan-driver');

async function fullOutline(page) {
  await page.goto('/index.html');
  await page.evaluate(() => {
    const plan = FloorPlanModel.empty();
    plan.floors[0].outline = [[0, 0], [80, 0], [80, 60], [0, 60]];
    setData({ ...getData(), house_layout: JSON.stringify(plan) });
  });
  await page.getByRole('tab', { name: 'Layout', exact: true }).click();
}
async function add(page, label, x, y) {
  await page.getByRole('button', { name: 'Add service symbol', exact: true }).click();
  await page.getByRole('button', { name: label, exact: true }).click();
  await tap(page, x, y);
}
async function services(page) {
  return JSON.parse(await page.locator('#house_layout').inputValue()).floors[0].services || [];
}
async function visibleMarkerBounds(marker) {
  return marker.evaluate(el => {
    const svg = el.ownerSVGElement;
    // The transparent 44 px touch target may extend beyond the glyph; inspect painted content.
    const painted = Array.from(el.children).filter(child => child.getAttribute('fill') !== 'transparent').map(child => child.getBBox());
    const left = Math.min(...painted.map(box => box.x)), top = Math.min(...painted.map(box => box.y));
    const box = { x: left, y: top, width: Math.max(...painted.map(box => box.x + box.width)) - left,
      height: Math.max(...painted.map(box => box.y + box.height)) - top }, matrix = el.getScreenCTM();
    const corners = [[box.x, box.y], [box.x + box.width, box.y + box.height]].map(p =>
      new DOMPoint(...p).matrixTransform(matrix));
    const frame = svg.getBoundingClientRect();
    return { left: corners[0].x, top: corners[0].y, right: corners[1].x, bottom: corners[1].y,
      frame: { left: frame.left, top: frame.top, right: frame.right, bottom: frame.bottom } };
  });
}
function expectVisible(bounds) {
  expect(bounds.left).toBeGreaterThanOrEqual(bounds.frame.left);
  expect(bounds.top).toBeGreaterThanOrEqual(bounds.frame.top);
  expect(bounds.right).toBeLessThanOrEqual(bounds.frame.right);
  expect(bounds.bottom).toBeLessThanOrEqual(bounds.frame.bottom);
}

test('gas meter and 100A isolator can be placed outside a rear wall at the canvas edge', async ({ page }, info) => {
  await fullOutline(page);
  const before = await page.evaluate(() => getData());
  await add(page, 'Gas meter', 160, -24);
  await expect(page.locator('#houseLayoutSvg [data-service-symbol="gas-meter"]')).toHaveCount(1);
  await add(page, '100A isolator', 224, -24);
  expect((await services(page)).map(s => [s.type, s.point])).toEqual([
    ['gas-meter', [20, -3]], ['100a-isolator', [28, -3]]
  ]);
  for (const marker of await page.locator('#houseLayoutSvg [data-plan-service]').all()) {
    expectVisible(await visibleMarkerBounds(marker));
  }
  const after = await page.evaluate(() => getData());
  expect(JSON.parse(after.house_layout).floors[0].outline).toEqual([[0, 0], [80, 0], [80, 60], [0, 60]]);
  delete before.house_layout; delete after.house_layout;
  expect(after).toEqual(before);
  await page.screenshot({ path: info.outputPath('outside-rear-services.png') });
});

test('outside symbols survive reload JSON PNG and PDF without clipping or changing measurements', async ({ page, browser }, info) => {
  test.setTimeout(180000);
  await fullOutline(page);
  const before = await page.evaluate(() => getData());
  await add(page, 'Gas meter', 160, -24);
  await add(page, '100A isolator', 224, -24);
  await options(page); await page.locator('#layoutInclude').check();
  const pngDownload = page.waitForEvent('download');
  await page.locator('#layoutSaveImage').click();
  const pngPath = info.outputPath('outside-services.png');
  await (await pngDownload).saveAs(pngPath);
  const png = await fs.readFile(pngPath);
  expect(png.readUInt32BE(16)).toBe(1280);
  expect(png.readUInt32BE(20)).toBe(1040);
  const saved = await page.evaluate(() => getData());
  await page.reload();
  expect(await page.locator('#house_layout').inputValue()).toBe(saved.house_layout);
  await page.getByRole('tab', { name: 'Layout', exact: true }).click();
  for (const marker of await page.locator('#houseLayoutSvg [data-plan-service]').all()) {
    expectVisible(await visibleMarkerBounds(marker));
  }
  const context = await browser.newContext(), imported = await context.newPage();
  await imported.goto(page.url());
  await imported.locator('#loadFile').setInputFiles({ name: 'outside-services.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)) });
  await expect(imported.locator('#appStatusMessage')).toHaveText('Survey backup imported.');
  expect(await imported.locator('#house_layout').inputValue()).toBe(saved.house_layout);
  const html = await imported.evaluate(() => buildPrintHtml('External services', ['Front', 'Rads'], 'landscape'));
  const print = await context.newPage(); await print.setContent(html);
  const figure = print.locator('[data-layout-floor="ground"]');
  for (const marker of await figure.locator('[data-service-symbol]').all()) {
    expectVisible(await visibleMarkerBounds(marker));
  }
  await expect(figure.locator('[data-service-symbol="gas-meter"]')).toHaveCount(1);
  await expect(figure.locator('[data-service-symbol="100a-isolator"]')).toHaveCount(1);
  const topInPng = await figure.evaluate(figure => {
    const root = figure.querySelector(':scope > svg'), polygon = root.querySelector('[data-floor-outline]');
    const vertex = polygon.points[0];
    return new DOMPoint(vertex.x, vertex.y).matrixTransform(polygon.getScreenCTM()).matrixTransform(root.getScreenCTM().inverse()).y * 2;
  });
  const colours = await print.evaluate(async ({ base64, top }) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + base64; await img.decode();
    const canvas = document.createElement('canvas'); canvas.width = img.width; canvas.height = img.height;
    const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, img.width, Math.max(1, Math.floor(top - 4))).data;
    let green = 0, purple = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (Math.abs(pixels[i] - 35) < 10 && Math.abs(pixels[i+1] - 99) < 10 && Math.abs(pixels[i+2] - 66) < 10) green++;
      if (Math.abs(pixels[i] - 104) < 10 && Math.abs(pixels[i+1] - 59) < 10 && Math.abs(pixels[i+2] - 133) < 10) purple++;
    }
    return { green, purple };
  }, { base64: png.toString('base64'), top: topInPng });
  expect(colours.green).toBeGreaterThan(10); expect(colours.purple).toBeGreaterThan(10);
  await figure.screenshot({ path: info.outputPath('outside-services-print.png') });
  await print.pdf({ path: info.outputPath('outside-services-report.pdf'), preferCSSPageSize: true, printBackground: true });
  const after = await page.evaluate(() => getData());
  delete before.house_layout; delete after.house_layout;
  expect(after).toEqual(before);
  await context.close();
});

test('external service positions fit every edge and mouse dragging does not jump across the wall', async ({ page }) => {
  await fullOutline(page);
  for (const [label, x, y] of [
    ['Gas meter', 160, -24], ['100A isolator', -24, 160],
    ['Gas meter', 664, 160], ['100A isolator', 320, 504]
  ]) await add(page, label, x, y);
  for (const marker of await page.locator('#houseLayoutSvg [data-plan-service]').all()) {
    expectVisible(await visibleMarkerBounds(marker));
  }
  const start = await point(page, 160, -24), end = await point(page, 192, -24);
  await page.mouse.move(start.x, start.y); await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 8 }); await page.mouse.up();
  expect((await services(page))[0].point).toEqual([24, -3]);
  const marker = page.locator('#houseLayoutSvg [data-plan-service]').first();
  await marker.focus();
  for (let y = -3; y > -8; y--) await page.keyboard.press('ArrowUp');
  expect((await services(page))[0].point).toEqual([24, -8]);
  await page.keyboard.press('ArrowUp');
  expect((await services(page))[0].point).toEqual([24, -8]);
  await page.locator('#layoutFit').click();
  expectVisible(await visibleMarkerBounds(marker));
});

test.describe('exterior service touch placement', () => {
  test.use({ hasTouch: true });
  for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 320, height: 568 }]) {
    test(`outside rear-wall touch drop remains visible at ${viewport.width}x${viewport.height}`, async ({ page }, info) => {
      await page.setViewportSize(viewport); await fullOutline(page);
      await add(page, '100A isolator', 160, 80);
      const before = await page.locator('#house_layout').inputValue();
      const start = await point(page, 160, 80), aim = await point(page, 224, -56);
      const session = await page.context().newCDPSession(page);
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...start, id: 0 }] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: aim.x, y: aim.y + 72, id: 0 }] });
      expect(await page.locator('#house_layout').inputValue()).toBe(before);
      const marker = page.locator('#houseLayoutSvg [data-plan-service]');
      const visible = await marker.evaluate(el => {
        const p = new DOMPoint(0, 0).matrixTransform(el.getScreenCTM()); return { x: p.x, y: p.y };
      });
      expect(visible.x).toBeCloseTo(aim.x, 1); expect(visible.y).toBeCloseTo(aim.y, 1);
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      expect((await services(page))[0].point).toEqual([28, -7]);
      const glyph = await visibleMarkerBounds(marker);
      expectVisible(glyph);
      const outline = await page.locator('#houseLayoutSvg [data-floor-outline]').boundingBox();
      expect(glyph.bottom).toBeLessThan(outline.y);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath('outside-touch-services.png') });
      await session.detach();
    });
  }
});
