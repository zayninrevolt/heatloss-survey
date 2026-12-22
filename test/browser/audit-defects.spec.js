const { test, expect } = require('@playwright/test');

test('Profile places each signing date above its matching signature pad', async ({ page }) => {
  await page.goto('/');
  await page.locator('#profileTab').click();

  for (const [id, canvasId] of [
    ['p_tenant_date', 'tenantSigPadV35'],
    ['p_surveyor_date', 'surveyorSigPadV35']
  ]) {
    const date = page.locator(`#${id}`);
    const pad = page.locator(`#${canvasId}`);
    await expect(date, 'keep exactly one editable date field').toHaveCount(1);
    await expect(date).toBeVisible();
    await expect(pad).toBeVisible();
    const inMatchingBox = await date.evaluate((input, canvasId) =>
      input.closest('.v35-signature-box')?.contains(document.getElementById(canvasId)) ?? false,
      canvasId
    );
    expect(inMatchingBox, `${id} belongs in the ${canvasId} box`).toBe(true);
    const dateRect = await date.boundingBox();
    const padRect = await pad.boundingBox();
    expect(dateRect.y + dateRect.height).toBeLessThanOrEqual(padRect.y);
  }
});

test('Printed Profile places each signing date above its matching signature row', async ({ page }) => {
  await page.goto('/');
  await page.locator('#profileTab').click();
  await page.locator('#p_tenant_date').fill('2026-11-16');
  await page.locator('#p_surveyor_date').fill('2026-11-17');

  const signingRows = await page.evaluate(() => {
    const html = buildPrintHtml('Test Profile', ['Customer Profile'], 'portrait');
    const print = new DOMParser().parseFromString(html, 'text/html');
    return Array.from(print.querySelectorAll('table.profile tr'))
      .map(row => Array.from(row.cells, cell => cell.textContent.trim()))
      .filter(([label]) => /^(Tenant|Surveyor)(s Signature| Date):$/.test(label));
  });
  expect(signingRows).toEqual([
    ['Tenant Date:', '16-11-2026'],
    ['Tenants Signature:', 'Signature box'],
    ['Surveyor Date:', '17-11-2026'],
    ['Surveyors Signature:', 'Signature box']
  ]);
});

async function signaturePixels(page) {
  return page.evaluate(() => ['tenantSigPadV35', 'surveyorSigPadV35'].map(id => {
    const canvas = document.getElementById(id);
    return Array.from(canvas.getContext('2d').getImageData(25, 25, 1, 1).data);
  }));
}

async function openSavedJob(page, name) {
  await page.evaluate(() => showSurveyPanelV57());
  await page.locator('.survey-item-v57').filter({
    has: page.locator('.v57-item-name', { hasText: name })
  }).getByRole('button', { name: 'Open', exact: true }).click();
}

async function drawTestSignatures(page, colors) {
  await page.locator('#profileTab').click();
  await expect.poll(() => page.evaluate(() => Boolean(window._sigRestoreInProgressV57))).toBe(false);
  await page.evaluate(colors => {
    ['tenantSigPadV35', 'surveyorSigPadV35'].forEach((id, index) => {
      const canvas = document.getElementById(id);
      const ctx = canvas.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = colors[index];
      ctx.fillRect(20, 20, 40, 20);
    });
    persistSignatureCanvases();
    update();
  }, colors);
}

test('Saved Surveys clears previous canvas signatures when the loaded job is unsigned', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await setFields(page, { site_address: 'Synthetic Unsigned Job', r_job: 'UNSIGNED' });
  await page.evaluate(() => saveSurveyAsNewV76());
  await setFields(page, { site_address: 'Synthetic Signed Job', r_job: 'SIGNED' });
  await drawTestSignatures(page, ['red', 'green']);
  await page.evaluate(() => saveSurveyAsNewV76());
  await openSavedJob(page, 'Synthetic Unsigned Job');
  await expect.poll(() => signaturePixels(page)).toEqual([[0, 0, 0, 0], [0, 0, 0, 0]]);
  await expect.poll(() => page.evaluate(() => Boolean(window._sigRestoreInProgressV57))).toBe(false);
  await page.evaluate(() => { persistSignatureCanvases(); update(); });
  await expect(page.locator('#p_tenant_sig')).toHaveValue('');
  await expect(page.locator('#p_surveyor_sig')).toHaveValue('');
  expect(await page.evaluate(() => {
    const data = getData();
    const print = buildPrintHtml('Unsigned', ['Profile'], 'portrait');
    return { tenant: data.p_tenant_sig, surveyor: data.p_surveyor_sig,
      hasSignatureImage: /<img[^>]+src="data:image\//.test(print) };
  })).toEqual({ tenant: '', surveyor: '', hasSignatureImage: false });
  await page.reload();
  await page.locator('#profileTab').click();
  await expect(page.locator('#p_tenant_sig')).toHaveValue('');
  await expect(page.locator('#p_surveyor_sig')).toHaveValue('');
  expect(errors).toEqual([]);
});

test('Saved Surveys keeps later edits and newly drawn signatures in the active named job', async ({ page }) => {
  await setFields(page, { site_address: 'Synthetic In-progress Job', r_job: 'PROGRESS' });
  const id = await page.evaluate(() => { saveSurveyAsNewV76(); return _activeSurveyIdV57; });
  const original = await page.evaluate(id => localStorage.getItem('surveyDataV57_' + id), id);
  await setFields(page, { rad_lounge_len: '7', rad_lounge_new_loc: 'Edited after first save', mat_clock_loc: 'New cupboard' });
  await drawTestSignatures(page, ['red', 'green']);
  await expect.poll(() => page.evaluate(id => {
    const data = JSON.parse(localStorage.getItem('surveyDataV57_' + id));
    return { length: data.rad_lounge_len, location: data.rad_lounge_new_loc,
      clock: data.mat_clock_loc, signed: Boolean(data.p_tenant_sig && data.p_surveyor_sig) };
  }, id)).toEqual({ length: '7', location: 'Edited after first save', clock: 'New cupboard', signed: true });
  expect(await page.evaluate(id => localStorage.getItem('surveyRecoveryV77_' + id), id)).toBe(original);
  await page.evaluate(() => showSurveyPanelV57());
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export previous copy', exact: true }).click();
  const download = await downloadPromise;
  expect(await require('node:fs/promises').readFile(await download.path(), 'utf8')).toBe(original);
  await page.getByRole('button', { name: 'Close saved surveys', exact: true }).click();
  const expected = await page.evaluate(() => getData());
  // A separate imported draft must not autosave over the existing named job.
  const other = { ...expected, site_address: 'Synthetic Other Job', r_job: 'OTHER',
    rad_lounge_len: '2', rad_lounge_new_loc: 'Other position', p_tenant_sig: '', p_surveyor_sig: '' };
  await page.locator('#loadFile').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(other)) });
  await page.evaluate(() => saveSurveyAsNewV76());
  await openSavedJob(page, 'Synthetic In-progress Job');
  await expect(page.locator('#rad_lounge_len')).toHaveValue('7');
  await expect(page.locator('#rad_lounge_new_loc')).toHaveValue('Edited after first save');
  await expect.poll(() => signaturePixels(page)).toEqual([[255, 0, 0, 255], [0, 128, 0, 255]]);
  const actual = await page.evaluate(() => getData());
  for (const key of Object.keys(expected).filter(key => !['_tenant_sig', '_surveyor_sig'].some(suffix => key.endsWith(suffix)))) {
    expect(actual[key], key).toEqual(expected[key]);
  }
  await page.reload();
  await expect(page.locator('#rad_lounge_len')).toHaveValue('7');
  await page.locator('#profileTab').click();
  await expect.poll(() => signaturePixels(page)).toEqual([[255, 0, 0, 255], [0, 128, 0, 255]]);
});

test('Saved Surveys replaces absent legacy fields and rejects invalid jobs without switching identity', async ({ page }) => {
  await setFields(page, { site_address: 'Synthetic Current Job', r_job: 'CURRENT', site_customer: 'Synthetic current customer' });
  await drawTestSignatures(page, ['red', 'green']);
  const active = await page.evaluate(() => { saveSurveyAsNewV76(); return _activeSurveyIdV57; });
  const badId = await page.evaluate(() => {
    const id = 'sv_invalid_fixture';
    const data = { ...getData(), _calcMethodVersion: 999, site_address: 'Synthetic Invalid Job' };
    localStorage.setItem('surveyDataV57_' + id, JSON.stringify(data));
    const manifest = JSON.parse(localStorage.getItem('surveyManifestV57'));
    manifest.push({ id, name: 'Synthetic Invalid Job', date: new Date().toISOString(), checks: 0 });
    localStorage.setItem('surveyManifestV57', JSON.stringify(manifest));
    return id;
  });
  const before = await page.evaluate(() => getData());
  const dialogs = [];
  page.on('dialog', async dialog => { dialogs.push(dialog.message()); await dialog.dismiss(); });
  await page.evaluate(id => loadSurveyFromListV57(id), badId);
  expect(dialogs.join(' ')).toMatch(/could not load.*newer/i);
  expect(await page.evaluate(() => _activeSurveyIdV57)).toBe(active);
  expect(await page.evaluate(() => getData())).toEqual(before);
  const legacyId = await page.evaluate(() => {
    const id = 'sv_legacy_fixture';
    localStorage.setItem('surveyDataV57_' + id, JSON.stringify({ site_address: 'Synthetic Legacy Job', r_job: 'LEGACY' }));
    return id;
  });
  await page.evaluate(id => loadSurveyFromListV57(id), legacyId);
  await expect(page.locator('#site_customer')).toHaveValue('');
  await expect(page.locator('#p_tenant_sig')).toHaveValue('');
  await expect(page.locator('#p_surveyor_sig')).toHaveValue('');
  await expect.poll(() => signaturePixels(page)).toEqual([[0, 0, 0, 0], [0, 0, 0, 0]]);
});

test('bathroom replacement always lists the Myson LV without silently recommending an unsuitable output', async ({ page }) => {
  const bath = Object.fromEntries(Object.entries(base).map(([key, value]) => [key.replace('lounge', 'bath'), value]));
  await setFields(page, { ...bath, hl_radiator_temperature: '75', rad_bath_len: '2', rad_bath_wid: '2',
    hl_bath_indoor_temp: '22', hl_bath_floor_type: 'Heated room below', hl_bath_loft_type: 'Heated room above' });
  await page.evaluate(() => selectRadiatorRoomV60('bath'));
  const lv = page.locator('#rad_bath_new_size option[value="Myson Hi-Line LV 7-4"]');
  await expect(lv).toHaveCount(1);
  await expect(lv).toBeEnabled();
  await expect(lv).toContainText('oversized');
  const before = await page.evaluate(() => window.heatLossResultsV60.rooms.find(room => room.key === 'bath'));
  expect(before.radiator.selected.size).not.toBe('Myson Hi-Line LV 7-4');
  await page.locator('#rad_bath_new_size').selectOption('Myson Hi-Line LV 7-4');
  let selected = await page.evaluate(() => window.heatLossResultsV60.rooms.find(room => room.key === 'bath'));
  expect(selected.radiator.selected.size).toBe('Myson Hi-Line LV 7-4');
  expect(selected.totalWatts).toBe(before.totalWatts);
  expect(selected.warnings.join(' ')).toMatch(/oversize/i);
  expect(await page.evaluate(() => buildPrintHtml('Bathroom LV', ['Heat Loss'], 'portrait'))).toContain('Myson Hi-Line LV 7-4');
  await page.reload();
  await page.locator('#radsTab').click();
  await expect(page.locator('#rad_bath_new_size')).toHaveValue('Myson Hi-Line LV 7-4');
  await setFields(page, { hl_bath_rad_quantity: '2' });
  await page.evaluate(() => selectRadiatorRoomV60('bath'));
  await expect(lv).toHaveCount(1);
  await expect(page.locator('#rad_bath_new_size_2 option[value="Myson Hi-Line LV 7-4"]')).toHaveCount(1);
  await page.locator('#rad_bath_new_size').selectOption('Myson Hi-Line LV 7-4');
  selected = await page.evaluate(() => window.heatLossResultsV60.rooms.find(room => room.key === 'bath'));
  expect(selected.radiator.selectedFirst.size).toBe('Myson Hi-Line LV 7-4');
  expect(selected.radiator.selected.watts).toBeGreaterThanOrEqual(selected.radiatorRequirementWatts);
  await setFields(page, { hl_bath_rad_quantity: '1', hl_radiator_temperature: '45' });
  await expect(lv).toHaveCount(1);
  await expect(lv).toBeDisabled();
  await expect(lv).toContainText('output unverified');
  selected = await page.evaluate(() => window.heatLossResultsV60.rooms.find(room => room.key === 'bath'));
  expect(selected.radiator.selected?.size).not.toBe('Myson Hi-Line LV 7-4');
  await setFields(page, { hl_radiator_temperature: '75', rad_bath_len: '8', rad_bath_wid: '8',
    hl_bath_wall_type: 'Brick, unfilled cavity, brick + plaster' });
  await expect(lv).toHaveCount(1);
  await expect(lv).toBeEnabled();
  await expect(lv).toContainText('below required output');
  const undersizedBefore = await page.evaluate(() => window.heatLossResultsV60.rooms.find(room => room.key === 'bath'));
  expect(undersizedBefore.radiator.selected.size).not.toBe('Myson Hi-Line LV 7-4');
  await page.locator('#rad_bath_new_size').selectOption('Myson Hi-Line LV 7-4');
  selected = await page.evaluate(() => window.heatLossResultsV60.rooms.find(room => room.key === 'bath'));
  expect(selected.radiator.selected.size).toBe('Myson Hi-Line LV 7-4');
  expect(selected.radiator.selected.watts).toBeLessThan(selected.radiatorRequirementWatts);
  expect(selected.totalWatts).toBe(undersizedBefore.totalWatts);
  const shortfall = Math.ceil(selected.radiatorRequirementWatts - selected.radiator.selected.watts);
  expect(selected.warnings.join(' ')).toContain('undersized');
  expect(selected.warnings.join(' ')).toContain(shortfall + ' W shortfall');
  expect(await page.evaluate(() => buildPrintHtml('Undersized bathroom LV', ['Heat Loss'], 'portrait'))).toContain(shortfall + ' W shortfall');
  await expect(page.locator('#hl_bath_result')).toContainText(shortfall + ' W shortfall');
  await page.reload();
  await page.locator('#radsTab').click();
  await page.evaluate(() => selectRadiatorRoomV60('bath'));
  await expect(page.locator('#rad_bath_new_size')).toHaveValue('Myson Hi-Line LV 7-4');
  await setFields(page, { hl_bath_rad_quantity: '2' });
  await page.locator('#rad_bath_new_size').selectOption('Myson Hi-Line LV 7-4');
  await page.locator('#rad_bath_new_size_2').selectOption('Myson Hi-Line LV 7-4');
  selected = await page.evaluate(() => window.heatLossResultsV60.rooms.find(room => room.key === 'bath'));
  expect(selected.radiator.selectedFirst.size).toBe('Myson Hi-Line LV 7-4');
  expect(selected.radiator.selectedSecond.size).toBe('Myson Hi-Line LV 7-4');
  expect(selected.radiator.selected.watts).toBeLessThan(selected.radiatorRequirementWatts);
  expect(selected.warnings.join(' ')).toContain('undersized');
  await page.reload();
  await page.locator('#radsTab').click();
  await expect(page.locator('#rad_bath_new_size_2')).toHaveValue('Myson Hi-Line LV 7-4');
  await expect(page.locator('#rad_lounge_new_size option[value="Myson Hi-Line LV 7-4"]')).toHaveCount(0);
});

test('Saved Surveys swaps both signed jobs through hidden tabs and does not mix job identities', async ({ page }) => {
  const create = async (name, colors) => {
    await setFields(page, { site_address: 'Synthetic ' + name, r_job: name });
    await drawTestSignatures(page, colors);
    return page.evaluate(() => { saveSurveyAsNewV76(); return { id: _activeSurveyIdV57, raw: localStorage.getItem('surveyDataV57_' + _activeSurveyIdV57) }; });
  };
  const alpha = await create('Alpha Signed', ['red', 'green']);
  const beta = await create('Beta Signed', ['blue', 'black']);
  expect(await page.evaluate(id => localStorage.getItem('surveyDataV57_' + id), alpha.id)).toBe(alpha.raw);
  for (const [name, pixels] of [
    ['Alpha Signed', [[255, 0, 0, 255], [0, 128, 0, 255]]],
    ['Beta Signed', [[0, 0, 255, 255], [0, 0, 0, 255]]]
  ]) {
    await page.locator('#radsTab').click();
    await openSavedJob(page, 'Synthetic ' + name);
    // A save before the hidden canvases repaint must use the loaded signatures.
    await page.evaluate(() => saveSurveyToListV57());
    await page.locator('#profileTab').click();
    await expect.poll(() => signaturePixels(page)).toEqual(pixels);
    const exportedPixels = await page.evaluate(async () => {
      const data = getData();
      return Promise.all(['p_tenant_sig', 'p_surveyor_sig'].map(key => new Promise(resolve => {
        const image = new Image();
        image.onload = () => {
          const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
          const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
          resolve(Array.from(ctx.getImageData(25, 25, 1, 1).data));
        };
        image.src = data[key];
      })));
    });
    expect(exportedPixels).toEqual(pixels);
  }
  // Queue several restores in a single turn; an older image/retry must not win.
  await page.evaluate(({ alpha, beta }) => {
    loadSurveyFromListV57(alpha); loadSurveyFromListV57(beta); loadSurveyFromListV57(alpha);
  }, { alpha: alpha.id, beta: beta.id });
  await expect.poll(() => signaturePixels(page)).toEqual([[255, 0, 0, 255], [0, 128, 0, 255]]);
  await expect(page.locator('#site_address')).toHaveValue('Synthetic Alpha Signed');
});

test('Saved Surveys leaves a same-identity imported draft separate from its named snapshot', async ({ page }) => {
  await setFields(page, { site_address: 'Synthetic Import Boundary', r_job: 'IMPORT-BOUNDARY' });
  const saved = await page.evaluate(() => { saveSurveyAsNewV76(); return { id: _activeSurveyIdV57, data: getData(), raw: localStorage.getItem('surveyDataV57_' + _activeSurveyIdV57) }; });
  await page.locator('#loadFile').setInputFiles({ name: 'same-job-draft.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ ...saved.data, rad_lounge_len: '9' })) });
  await setFields(page, { rad_lounge_new_loc: 'Draft-only position' });
  expect(await page.evaluate(id => localStorage.getItem('surveyDataV57_' + id), saved.id)).toBe(saved.raw);
  expect(await page.evaluate(() => _activeSurveyIdV57)).toBeNull();
  await openSavedJob(page, 'Synthetic Import Boundary');
  await expect(page.locator('#rad_lounge_len')).toHaveValue('4');
  await expect(page.locator('#rad_lounge_new_loc')).toHaveValue('');
});

test('Saved Surveys retains the old copy when recovery storage is full and still autosaves the working form', async ({ page }) => {
  await setFields(page, { site_address: 'Synthetic Quota Job', r_job: 'QUOTA' });
  const saved = await page.evaluate(() => { saveSurveyAsNewV76(); return { id: _activeSurveyIdV57, raw: localStorage.getItem('surveyDataV57_' + _activeSurveyIdV57) }; });
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    window.__restoreStorageForQuotaTest = () => { Storage.prototype.setItem = original; };
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('surveyRecoveryV77_')) throw new DOMException('Synthetic full storage', 'QuotaExceededError');
      return original.call(this, key, value);
    };
  });
  await setFields(page, { rad_lounge_len: '8' });
  await expect(page.locator('#appStatusMessage')).toContainText('Could not update the saved job');
  expect(await page.evaluate(id => localStorage.getItem('surveyDataV57_' + id), saved.id)).toBe(saved.raw);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('surveyWebData')).rad_lounge_len)).toBe('8');
  await page.evaluate(() => window.__restoreStorageForQuotaTest());
});

const base = {
  r_ceiling: '2.4', hl_outdoor_temp: '-3', hl_ground_temp: '10',
  hl_property_age_band: 'H', hl_ventilation_age_category: '',
  hl_bridge_method: 'Percentage', hl_reheat_factor: '1',
  hl_exposed_location: '1', hl_high_ceiling_factor: '1', hl_radiator_temperature: '55',
  rad_lounge_len: '4', rad_lounge_wid: '3', rad_lounge_outside: '1',
  hl_lounge_indoor_temp: '21', hl_lounge_internal_wall_count: '0',
  hl_lounge_wall_type: 'Brick, filled cavity, brick + plaster (50mm mineral wool)', hl_lounge_window_type: 'No windows',
  hl_lounge_window_count: '0', hl_lounge_door_type: 'No external door',
  hl_lounge_door_count: '0', hl_lounge_floor_type: 'Insulated solid ground floor',
  hl_lounge_loft_type: 'Plasterboard with 200mm insulation',
  hl_lounge_ventilation_mode: 'Automatic',
  hl_lounge_ventilation_device: 'No additional vent or flue'
};

async function setFields(page, values) {
  await page.evaluate(values => {
    for (const [id, value] of Object.entries(values)) {
      const field = document.getElementById(id);
      if (!field) throw Error(`Missing field ${id}`);
      field.value = value;
      if (field.value !== value) throw Error(`Rejected field ${id}=${value}`);
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, values);
}
async function room(page) {
  return page.evaluate(() => window.heatLossResultsV60.rooms.find(r => r.key === 'lounge'));
}
test.beforeEach(async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('#radsTab').click();
  await setFields(page, base);
});

test('keeping either existing radiator sizes one replacement for the remaining demand', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await setFields(page, { rad_lounge_ex_quantity: '2',
    rad_lounge_ex_size: '600(h) x 400(w) K1',
    rad_lounge_ex_size_2: '600(h) x 600(w) K1',
    rad_lounge_outcome: 'Assess existing radiator' });
  const original = await room(page);
  expect(original.existingRadiatorAdequate).toBe(false);
  await expect(page.locator('#rad_lounge_ex_keep')).toBeVisible();
  await page.locator('#rad_lounge_ex_keep').selectOption('yes');
  let result = await room(page);
  const catalogueWatts = Number(await page.locator('#rad_lounge_ex_size option:checked').getAttribute('data-watts'));
  const keptWatts = catalogueWatts * original.radiatorOutputFactor * original.radiatorConnectionOutputFactor;
  expect(result.retainedRadiators.map(unit => unit.index)).toEqual([1]);
  expect(result.retainedRadiatorWatts).toBeCloseTo(keptWatts, 1);
  expect(result.replacementRequirementWatts).toBeCloseTo(original.radiatorRequirementWatts - keptWatts, 1);
  expect(result.radiator.usesTwo).toBe(false);
  expect(result.radiator.selected.watts).toBeGreaterThanOrEqual(result.replacementRequirementWatts);
  expect(result.effectiveRadiator.watts).toBeCloseTo(result.retainedRadiatorWatts + result.radiator.selected.watts, 6);
  expect(result.totalWatts).toBe(original.totalWatts);
  expect(result.warnings.join(' ')).not.toContain('A shared radiator cannot be used');
  await expect(page.locator('#hl_lounge_second_radiator_wrap')).toBeHidden();
  await expect(page.locator('#hl_lounge_result')).toContainText('Existing radiator 1 kept');
  await expect(page.locator('#hl_lounge_result')).toContainText('Replacement for radiator 2');
  const firstReplacement = result.radiator.selected.size;
  await page.locator('#rad_lounge_ex_keep').selectOption('');
  await page.locator('#rad_lounge_ex_keep_2').selectOption('yes');
  result = await room(page);
  expect(result.retainedRadiators.map(unit => unit.index)).toEqual([2]);
  expect(result.radiator.selected.size).not.toBe(firstReplacement);
  await expect(page.locator('#hl_lounge_result')).toContainText('Existing radiator 2 kept');
  await expect(page.locator('#hl_lounge_result')).toContainText('Replacement for radiator 1');
  expect(errors).toEqual([]);
});

async function printedRadiatorRows(page, roomName = 'Lounge') {
  return page.evaluate(roomName => {
    const doc = new DOMParser().parseFromString(buildPrintHtml('Radiator layout', ['Rads'], 'landscape'), 'text/html');
    const table = doc.querySelector('table.sheet.rads');
    const grid = [];
    Array.from(table.rows).forEach((row, rowIndex) => {
      grid[rowIndex] ||= [];
      let column = 0;
      Array.from(row.cells).forEach(cell => {
        while (grid[rowIndex][column] !== undefined) column++;
        for (let r = 0; r < cell.rowSpan; r++) {
          grid[rowIndex + r] ||= [];
          for (let c = 0; c < cell.colSpan; c++) {
            grid[rowIndex + r][column + c] = cell.textContent.trim();
          }
        }
        column += cell.colSpan;
      });
    });
    return grid.filter(row => row[0] === roomName);
  }, roomName);
}

for (const keptIndex of [1, 2]) {
  test(`radiator schedule preserves row order and concise sizes when keeping radiator ${keptIndex}`, async ({ page }, testInfo) => {
    await setFields(page, { rad_lounge_ex_quantity: '2',
      rad_lounge_ex_size: '600(h) x 400(w) K1', rad_lounge_ex_size_2: '600(h) x 600(w) K1',
      rad_lounge_ex_loc: 'Dining side with a long recorded location that wraps',
      rad_lounge_ex_loc_2: 'Lounge side',
      ['rad_lounge_ex_keep' + (keptIndex === 2 ? '_2' : '')]: 'yes' });
    const result = await room(page);
    const replacementIndex = keptIndex === 1 ? 2 : 1;
    const rows = await printedRadiatorRows(page);
    expect(rows).toHaveLength(2);
    expect(rows.map(row => row[4])).toEqual(['600(h) x 400(w) K1', '600(h) x 600(w) K1']);
    expect(rows.map(row => row[5])).toEqual(['Dining side with a long recorded location that wraps', 'Lounge side']);
    expect(rows[keptIndex - 1][7]).toBe('No replacement');
    expect(rows[replacementIndex - 1][7]).toBe(result.radiator.selected.size);
    for (const row of rows) {
      expect(row[7]).not.toMatch(/kW|gives|demand|combined|Existing radiator|Replacement for/);
      expect(row[14]).toBe((result.effectiveRadiator.watts / 1000).toFixed(2));
    }
    const print = await page.evaluate(() => buildPrintHtml('Ordered radiators', ['Rads'], 'landscape'));
    const preview = await page.context().newPage();
    await preview.setContent(print);
    await preview.emulateMedia({ media: 'print' });
    await preview.screenshot({ path: testInfo.outputPath('ordered-radiators.png'), fullPage: true });
    await preview.pdf({ path: testInfo.outputPath('ordered-radiators.pdf'), landscape: true, printBackground: true });
    await preview.close();
  });
}

test('kept radiator choice survives save export import reload and both printed schedules', async ({ page }, testInfo) => {
  await setFields(page, { site_address: 'Synthetic Partial Radiator Replacement', r_job: 'KEEP-ONE',
    rad_lounge_ex_quantity: '2', rad_lounge_ex_size: '600(h) x 400(w) K1',
    rad_lounge_ex_size_2: '600(h) x 600(w) K1', rad_lounge_ex_loc: 'Left wall',
    rad_lounge_ex_loc_2: 'Right wall', rad_lounge_ex_keep_2: 'yes' });
  const before = await room(page);
  const replacementOptions = await page.locator('#rad_lounge_new_size option').evaluateAll(options =>
    options.filter(option => option.value && !option.disabled).map(option => option.value));
  const chosen = replacementOptions.find(size => size !== before.radiator.selected.size);
  expect(chosen).toBeTruthy();
  await page.locator('#rad_lounge_new_size').selectOption(chosen);
  await page.evaluate(() => saveSurveyAsNewV76());
  const saved = await page.evaluate(() => getData());
  expect(saved.rad_lounge_ex_keep_2).toBe('yes');
  await page.reload();
  await page.locator('#radsTab').click();
  await expect(page.locator('#rad_lounge_ex_keep_2')).toHaveValue('yes');
  await expect(page.locator('#rad_lounge_new_size')).toHaveValue(chosen);
  await setFields(page, { rad_lounge_ex_keep_2: '' });
  await page.locator('#loadFile').setInputFiles({ name: 'partial-replacement.json',
    mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)) });
  await expect(page.locator('#rad_lounge_ex_keep_2')).toHaveValue('yes');
  await expect(page.locator('#rad_lounge_new_size')).toHaveValue(chosen);
  await page.locator('#hl_lounge_radiator_panel').screenshot({ path: testInfo.outputPath('keep-one-desktop.png') });
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.locator('#hl_lounge_radiator_panel').screenshot({ path: testInfo.outputPath('keep-one-tablet.png') });
  const print = await page.evaluate(() => ({
    rads: buildPrintHtml('Synthetic radiator plan', ['Rads'], 'landscape'),
    heat: buildPrintHtml('Synthetic heat loss', ['Heat Loss'], 'portrait')
  }));
  expect(print.heat).toContain('Existing radiator 2 kept');
  expect(print.heat).toContain('Replacement for radiator 1');
  expect(print.heat).toContain(chosen);
  const printedRows = await printedRadiatorRows(page);
  expect(printedRows.map(row => row[7])).toEqual([chosen, 'No replacement']);
  expect(print.rads).not.toContain('Kept + replacement output:');
  const pdfPage = await page.context().newPage();
  await pdfPage.setContent(print.rads);
  await pdfPage.pdf({ path: testInfo.outputPath('kept-radiator-schedule.pdf'), landscape: true, printBackground: true });
  await pdfPage.close();
});

test('radiator schedule keeps blank positions and incomplete statuses without output commentary', async ({ page }) => {
  await setFields(page, { rad_lounge_ex_quantity: '2',
    rad_lounge_ex_size: '600(h) x 400(w) K1',
    rad_lounge_ex_loc_2: 'Second position', rad_lounge_ex_keep: 'yes' });
  let result = await room(page);
  let rows = await printedRadiatorRows(page);
  expect(rows).toHaveLength(2);
  expect(rows.map(row => row[5])).toEqual(['', 'Second position']);
  expect(rows.map(row => row[7])).toEqual(['No replacement', result.radiator.selected.size]);
  await setFields(page, { rad_lounge_ex_size: '' });
  rows = await printedRadiatorRows(page);
  expect(rows.map(row => row[7])).toEqual(['No replacement', 'Confirm kept radiator']);
  await setFields(page, { hl_lounge_floor_type: '' });
  rows = await printedRadiatorRows(page);
  expect(rows.map(row => row[7])).toEqual(['No replacement', 'Complete survey']);
});

test('radiator schedule prints no replacement for both kept positions without duplicating output text', async ({ page }) => {
  await setFields(page, { rad_lounge_ex_quantity: '2', rad_lounge_ex_size: '600(h) x 400(w) K1',
    rad_lounge_ex_size_2: '600(h) x 600(w) K1', rad_lounge_ex_keep: 'yes', rad_lounge_ex_keep_2: 'yes' });
  const result = await room(page);
  const rows = await printedRadiatorRows(page);
  expect(rows.map(row => row[7])).toEqual(['No replacement', 'No replacement']);
  expect(rows.map(row => row[14])).toEqual(Array(2).fill((result.effectiveRadiator.watts / 1000).toFixed(2)));
  await expect(page.locator('#hl_lounge_result')).toContainText('Both radiators are kept');
});

test('kept radiator output follows design temperature and installation factors without double counting', async ({ page }) => {
  await setFields(page, { rad_lounge_ex_quantity: '2',
    rad_lounge_ex_size: '600(h) x 400(w) K1', rad_lounge_ex_size_2: '600(h) x 600(w) K1',
    rad_lounge_ex_keep: 'yes' });
  const initial = await room(page);
  await setFields(page, { hl_radiator_temperature: '75' });
  let result = await room(page);
  // 600 mm K1 = 1000 W/m at DT50, width 0.4 m, DT49 factor 0.974, BBOE 0.96.
  expect(result.retainedRadiatorWatts).toBeCloseTo(1000 * 0.4 * 0.974 * 0.96, 6);
  expect(result.retainedRadiatorWatts).toBeGreaterThan(initial.retainedRadiatorWatts);
  expect(result.replacementRequirementWatts).toBeCloseTo(result.radiatorRequirementWatts - result.retainedRadiatorWatts, 6);
  expect(result.effectiveRadiator.watts).toBeCloseTo(result.retainedRadiatorWatts + result.radiator.selected.watts, 6);
  expect(result.totalWatts).toBe(initial.totalWatts);
  await setFields(page, { hl_lounge_radiator_finish: '0.85' });
  result = await room(page);
  expect(result.retainedRadiatorWatts).toBeCloseTo(1000 * 0.4 * 0.974 * 0.96 * 0.85, 6);
  await expect(page.locator('#rad_lounge_output')).toHaveValue((result.effectiveRadiator.watts / 1000).toFixed(2));
});

test('missing or stale kept custom output blocks replacement sizing until confirmed', async ({ page }) => {
  await setFields(page, { rad_lounge_ex_quantity: '2', rad_lounge_ex_keep: 'yes' });
  let result = await room(page);
  expect(result.retentionComplete).toBe(false);
  expect(result.radiator).toBeNull();
  await expect(page.locator('#rad_lounge_new_size')).toBeDisabled();
  await expect(page.locator('#hl_lounge_result')).toContainText('Confirm the kept radiator output');
  await setFields(page, { rad_lounge_ex_size: 'Custom radiator or towel rail', rad_lounge_ex_custom_kw: '0.3' });
  result = await room(page);
  expect(result.retentionComplete).toBe(true);
  expect(result.retainedRadiatorWatts).toBeCloseTo(300 * 0.96, 6);
  await expect(page.locator('#rad_lounge_new_size')).toBeEnabled();
  await setFields(page, { hl_radiator_temperature: '65' });
  result = await room(page);
  expect(result.retentionComplete).toBe(false);
  expect(result.retainedRadiatorWatts).toBe(0);
  expect(result.radiator).toBeNull();
  await expect(page.locator('#rad_lounge_new_size')).toBeDisabled();
  await setFields(page, { rad_lounge_ex_custom_kw: '0.4' });
  result = await room(page);
  expect(result.retentionComplete).toBe(true);
  expect(result.retainedRadiatorWatts).toBeCloseTo(400 * 0.96, 6);
  expect(result.radiator.selected.watts).toBeGreaterThanOrEqual(result.replacementRequirementWatts);
});

test('keeping both radiators never invents a replacement and warns when heat is still needed', async ({ page }) => {
  await setFields(page, { rad_lounge_ex_quantity: '2', rad_lounge_ex_size: '600(h) x 400(w) K1',
    rad_lounge_ex_size_2: '600(h) x 600(w) K1', rad_lounge_ex_keep: 'yes', rad_lounge_ex_keep_2: 'yes' });
  let result = await room(page);
  expect(result.radiator).toBeNull();
  expect(result.effectiveRadiator.watts).toBe(result.existingRadiator.watts);
  expect(result.replacementRequirementWatts).toBeGreaterThan(0);
  expect(result.warnings.join(' ')).toContain('Both radiators are kept');
  await expect(page.locator('#rad_lounge_new_size')).toBeDisabled();
  await setFields(page, { hl_radiator_temperature: '75', rad_lounge_ex_size: '600(h) x 1400(w) K2' });
  result = await room(page);
  expect(result.replacementRequirementWatts).toBe(0);
  expect(result.radiator).toBeNull();
  await expect(page.locator('#hl_lounge_result')).toContainText('No new radiator is required');
});

test('one-existing-radiator and customer refusal ignore inactive keep flags', async ({ page }) => {
  await setFields(page, { rad_lounge_ex_quantity: '2', rad_lounge_ex_size: '600(h) x 400(w) K1',
    rad_lounge_ex_size_2: '600(h) x 600(w) K1', rad_lounge_ex_keep_2: 'yes' });
  await setFields(page, { rad_lounge_ex_quantity: '1' });
  let result = await room(page);
  expect(result.partialRetention).toBe(false);
  expect(result.retainedRadiatorWatts).toBe(0);
  await expect(page.locator('#rad_lounge_ex_keep')).toBeHidden();
  await expect(page.locator('#rad_lounge_ex_keep_2')).toBeHidden();
  await setFields(page, { rad_lounge_ex_quantity: '2', rad_lounge_outcome: 'Customer refused' });
  result = await room(page);
  expect(result.partialRetention).toBe(false);
  expect(result.effectiveRadiator.watts).toBe(result.existingRadiator.watts);
  await expect(page.locator('#rad_lounge_ex_keep')).toBeHidden();
});

test('shared room host subtracts kept output from the final combined requirement', async ({ page }) => {
  const hall = Object.fromEntries(Object.entries(base).filter(([key]) => key.includes('lounge')).map(([key, value]) => [key.replace('lounge', 'hallway'), value]));
  await setFields(page, { ...hall, hl_hallway_indoor_temp: '18',
    rad_lounge_ex_quantity: '2', rad_lounge_ex_size: '600(h) x 400(w) K1',
    rad_lounge_ex_size_2: '600(h) x 600(w) K1', rad_lounge_ex_keep: 'yes',
    hl_hallway_shared_radiator_with: 'lounge' });
  const result = await room(page);
  expect(result.sharedRadiatorRoomNames).toContain('Hallway');
  expect(result.replacementRequirementWatts).toBeCloseTo(result.radiatorRequirementWatts - result.retainedRadiatorWatts, 6);
  expect(result.radiator.usesTwo).toBe(false);
  expect(result.effectiveRadiator.watts).toBeGreaterThanOrEqual(result.radiatorRequirementWatts);
});

test('incomplete heat loss never prints a kept-radiator plan as requiring no new radiator', async ({ page }) => {
  await setFields(page, { rad_lounge_ex_quantity: '2', rad_lounge_ex_size: '600(h) x 400(w) K1',
    rad_lounge_ex_keep: 'yes', hl_lounge_floor_type: '' });
  const result = await room(page);
  expect(result.complete).toBe(false);
  const printedRow = await page.evaluate(() => {
    const doc = new DOMParser().parseFromString(buildPrintHtml('Incomplete', ['Heat Loss'], 'portrait'), 'text/html');
    return Array.from(doc.querySelectorAll('#heatLossSheetV60 tr')).find(row => row.cells[0].textContent === 'Lounge').textContent;
  });
  expect(printedRow).toContain('Complete heat-loss details before sizing a replacement');
  expect(printedRow).not.toContain('No new radiator is required');
});

test('Rads uses one active room editor with a persistent room navigator', async ({ page }) => {
  await expect(page.locator('#hl_room_navigator')).toBeVisible();
  await expect(page.locator('.hl-room-editor.is-active')).toHaveCount(1);
  await expect(page.locator('.hl-room-editor:visible')).toHaveCount(1);
  await expect(page.locator('.hl-room-editor.is-active > details > summary')).toBeHidden();
  await expect(page.locator('.hl-room-editor.is-active #rad_lounge_len')).toBeVisible();
  // The room editor is ordered the way a room is surveyed.
  await expect(page.locator('.hl-room-editor.is-active .hl-room-section h4')).toHaveText([
    'Dimensions and exposure',
    'Windows and external doors',
    'Floor, ceiling and evidence',
    'Ventilation and air change'
  ]);

  const initial = await page.evaluate(() => ({
    active: document.querySelector('.hl-room-editor.is-active').dataset.hlRoom,
    roomButtons: document.querySelectorAll('#hl_room_navigator [data-hl-room-nav]').length,
    loungeLength: document.getElementById('rad_lounge_len').value
  }));
  expect(initial.active).toBe('lounge');
  expect(initial.roomButtons).toBeGreaterThan(1);
  expect(initial.loungeLength).toBe('4');

  const scrollRequest = await page.evaluate(() => {
    const navigator = document.getElementById('hl_room_navigator');
    window.__roomNavigatorScroll = null;
    navigator.scrollIntoView = options => { window.__roomNavigatorScroll = options; };
    document.querySelector('[data-room-completion-button="lounge"]').click();
    return window.__roomNavigatorScroll;
  });
  expect(scrollRequest).toEqual({ behavior: 'smooth', block: 'start' });
  await expect(page.locator('.hl-room-editor.is-active #rad_lounge_len')).toBeVisible();

  await page.locator('#hl_room_navigator [data-hl-room-nav]').nth(1).click();
  const switched = await page.evaluate(() => ({
    active: document.querySelector('.hl-room-editor.is-active').dataset.hlRoom,
    visibleEditors: [...document.querySelectorAll('.hl-room-editor')]
      .filter(editor => getComputedStyle(editor).display !== 'none').length,
    loungeLength: document.getElementById('rad_lounge_len').value,
    loungeEditorDisplay: getComputedStyle(document.querySelector('.hl-room-editor[data-hl-room="lounge"]')).display
  }));
  expect(switched.active).not.toBe('lounge');
  expect(switched.visibleEditors).toBe(1);
  expect(switched.loungeLength).toBe('4');
  expect(switched.loungeEditorDisplay).toBe('none');
});

test('Rads prioritises rooms and reveals only the inputs relevant to the survey choice', async ({ page }) => {
  const initial = await page.evaluate(() => {
    const rooms = document.getElementById('hl_rooms_card');
    const summary = document.getElementById('heatLossSummaryCard');
    const fieldWrap = id => document.getElementById(id)?.closest('.field') || null;
    return {
      roomsImmediatelyAfterSetup: rooms.previousElementSibling === summary,
      assumptionsClosed: document.getElementById('hl_calculation_assumptions')?.open === false,
      focusButton: document.getElementById('hl_rads_focus_toggle')?.textContent.trim(),
      outputIsResult: fieldWrap('r_output_temp')?.hidden === true &&
        document.getElementById('hl_recommended_system_output')?.textContent.trim(),
      manualAchHidden: fieldWrap('hl_lounge_manual_ach')?.hidden,
      chimneyHidden: fieldWrap('hl_lounge_chimney_restricted')?.hidden,
      rooflightAreaHidden: fieldWrap('hl_lounge_rooflight_area')?.hidden,
      knownDoorUHidden: fieldWrap('hl_internal_door_known_u')?.hidden,
      mvhrHidden: fieldWrap('hl_mvhr_efficiency')?.hidden,
      radiatorControlsGrouped: [
        'hl_lounge_shared_radiator_with',
        'hl_lounge_radiator_installation',
        'hl_lounge_radiator_finish',
        'hl_lounge_rad_quantity'
      ].every(id => document.querySelector('#hl_lounge_radiator_panel')
        ?.contains(document.getElementById(id)))
    };
  });
  expect(initial.roomsImmediatelyAfterSetup).toBe(true);
  expect(initial.assumptionsClosed).toBe(true);
  expect(initial.focusButton).toBe('Focus on form');
  expect(initial.outputIsResult).toMatch(/12\.00 kW/);
  expect(initial.manualAchHidden).toBe(true);
  expect(initial.chimneyHidden).toBe(true);
  expect(initial.rooflightAreaHidden).toBe(true);
  expect(initial.knownDoorUHidden).toBe(true);
  expect(initial.mvhrHidden).toBe(true);
  expect(initial.radiatorControlsGrouped).toBe(true);

  await page.evaluate(() => {
    const set = (id, value) => {
      const field = document.getElementById(id);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    set('hl_lounge_ventilation_mode', 'Manual override');
    set('hl_lounge_ventilation_device', 'Open chimney');
    set('hl_lounge_rooflight_type', 'Double or triple glazed roof window, 2002 to 2021');
    set('hl_internal_door_type', 'Known manufacturer/design U-value');
    set('hl_ventilation_system', 'Mechanical ventilation with heat recovery (MVHR)');
  });
  const revealed = await page.evaluate(() => {
    const fieldWrap = id => document.getElementById(id)?.closest('.field') || null;
    return {
      manualAch: !fieldWrap('hl_lounge_manual_ach').hidden,
      chimney: !fieldWrap('hl_lounge_chimney_restricted').hidden,
      rooflightArea: !fieldWrap('hl_lounge_rooflight_area').hidden,
      knownDoorU: !fieldWrap('hl_internal_door_known_u').hidden,
      mvhr: !fieldWrap('hl_mvhr_efficiency').hidden
    };
  });
  expect(revealed).toEqual({ manualAch: true, chimney: true, rooflightArea: true, knownDoorU: true, mvhr: true });

  await page.locator('#hl_rads_focus_toggle').click();
  await expect(page.locator('body')).toHaveClass(/hl-rads-focus-mode/);
  await expect(page.locator('#hl_rads_focus_toggle')).toHaveText('Show preview');
});

test('Rads focus mode is left when switching to another survey tab', async ({ page }) => {
  await page.locator('#radsTab').click();
  await page.locator('#hl_rads_focus_toggle').click();
  await expect(page.locator('body')).toHaveClass(/hl-rads-focus-mode/);
  await expect(page.locator('.main')).toBeHidden();

  await page.locator('#frontTab').click();
  await expect(page.locator('body')).not.toHaveClass(/hl-rads-focus-mode/);
  await expect(page.locator('.main')).toBeVisible();
  await expect(page.getByRole('tabpanel', { name: 'Front' })).toBeVisible();
});

test('Rads keeps the external wall count with the room dimensions', async ({ page }) => {
  await page.locator('#radsTab').click();
  const wallCount = page.locator('#rad_lounge_outside');
  await expect(wallCount).toBeVisible();
  await expect(wallCount.locator('xpath=ancestor::section[contains(@class, "hl-room-section-dimensions")]'))
    .toHaveCount(1);
});

test('single-glazed roof window counts towards room, property and emitter sizing', async ({ page }) => {
  await setFields(page, { hl_bridge_method: 'None', hl_lounge_external_wall_length: '7', rad_lounge_outside: '2' });
  const before = await room(page);
  expect(before.totalWatts).toBeCloseTo(645.288, 8);
  await setFields(page, { hl_lounge_rooflight_type: 'Single-glazed roof window', hl_lounge_rooflight_area: '1' });
  const glazed = await room(page);
  expect(glazed.complete).toBe(true);
  expect(glazed.rooflightU).toBe(5.3);
  const watts = before.totalWatts + (5.3 - 0.21) * 24;
  expect(glazed.totalWatts).toBeCloseTo(watts, 8);
  expect(glazed.radiatorRequirementWatts).toBeCloseTo(watts, 8);
  expect(glazed.radiator.selected.watts).toBeGreaterThanOrEqual(watts);
  expect(await page.evaluate(() => heatLossResultsV60.totalWatts)).toBeCloseTo(watts, 8);
  await setFields(page, { hl_lounge_loft_type: 'Heated room above' });
  expect((await room(page)).complete).toBe(false);
});

test('custom internal-door rating blocks typos only where the rating is used', async ({ page }) => {
  await setFields(page, { hl_lounge_internal_wall_count: '1',
    hl_lounge_internal_wall_type: 'Heated room, stud and plasterboard',
    hl_lounge_internal_segment_1_length: '11', hl_lounge_internal_segment_1_adjacent_temp: '10',
    hl_lounge_internal_door_count: '2' });
  const original = await room(page);
  expect(original.complete).toBe(true);
  await setFields(page, { hl_internal_door_type: 'Known manufacturer/design U-value',
    hl_internal_door_known_u: '20' });
  for (const value of ['20', '0.01']) {
    await setFields(page, { hl_internal_door_known_u: value });
    const invalid = await room(page);
    expect(invalid.complete).toBe(false);
    expect(invalid.radiator).toBeNull();
    expect(invalid.propertyWatts).toBe(0);
    expect(invalid.warnings.join(' ')).toMatch(/internal.door.*0.05–5/i);
  }
  await setFields(page, { hl_internal_door_known_u: '2' });
  expect((await room(page)).totalWatts).toBeCloseTo(original.totalWatts, 8);
  await setFields(page, { hl_lounge_internal_door_count: '0', hl_internal_door_known_u: '20' });
  expect((await room(page)).complete).toBe(true);
  await setFields(page, { hl_internal_door_type: original.internalDoorType, hl_lounge_internal_door_count: '2' });
  expect((await room(page)).totalWatts).toBeCloseTo(original.totalWatts, 8);
});

test('internal door areas distinguish each door from the total on screen and print', async ({ page }) => {
  await setFields(page, { hl_lounge_internal_wall_count: '1',
    hl_lounge_internal_wall_type: 'Heated room, stud and plasterboard',
    hl_lounge_internal_segment_1_length: '11', hl_lounge_internal_segment_1_adjacent_temp: '10',
    hl_lounge_internal_door_count: '2' });
  const result = await room(page);
  const area = 2 * 0.762 * 1.981;
  expect(result.internalDoorArea).toBeCloseTo(area, 9);
  expect(result.internalWallWatts).toBeCloseTo(((11 * 2.4 - area) * 1.76 + area * 2) * 11, 8);
  const label = 'Internal doors: 2 × 1.51 m² (3.02 m² total)';
  expect(await page.locator('#hl_lounge_result').textContent()).toContain(label);
  const print = await page.evaluate(() => buildPrintHtml('Door areas', ['Heat Loss'], 'portrait'));
  expect(print).toContain(label);
  expect(print).not.toMatch(/Internal doors: 2 × 3.02/);
});

test('zero outside walls conflicts with a retained measurement until reconciled', async ({ page }) => {
  await setFields(page, { hl_bridge_method: 'None', hl_lounge_external_wall_length: '7', rad_lounge_outside: '2' });
  const prior = await room(page);
  expect(prior.totalWatts).toBeCloseTo(645.288, 8);
  await setFields(page, { rad_lounge_outside: '0' });
  const conflict = await room(page);
  expect(conflict.complete).toBe(false);
  expect(conflict.wallLength).toBe(0);
  expect(conflict.propertyWatts).toBe(0);
  expect(conflict.radiator).toBeNull();
  expect(conflict.warnings.join(' ')).toMatch(/zero outside walls/i);
  expect(await page.evaluate(() => buildPrintHtml('Audit', ['Heat Loss'], 'portrait'))).toMatch(/zero outside walls/i);
  await expect(page.locator('#hl_lounge_external_wall_length')).toHaveValue('7');
  await setFields(page, { rad_lounge_outside: '2' });
  expect((await room(page)).totalWatts).toBeCloseTo(prior.totalWatts, 8);
  await setFields(page, { rad_lounge_outside: '0', hl_lounge_external_wall_length: '' });
  const internal = await room(page);
  expect(internal.complete).toBe(true);
  expect(internal.totalWatts).toBeCloseTo(prior.totalWatts - 0.52 * 7 * 2.4 * 24, 8);
});


test('early exposed floor uses the Table 20 benchmark only for A to G', async ({ page }) => {
  await setFields(page, { hl_property_age_band: 'C', hl_bridge_method: 'None', rad_lounge_outside: '2',
    hl_lounge_external_wall_length: '7', hl_lounge_floor_type: 'Uninsulated exposed floor' });
  const early = await room(page);
  expect(early.floorU).toBe(1.2);
  expect(early.floorDeltaT).toBe(24);
  expect(early.totalWatts).toBeCloseTo(957.888, 8);
  expect(early.propertyWatts).toBeCloseTo(early.totalWatts, 8);
  expect(early.radiatorRequirementWatts).toBeCloseTo(early.totalWatts, 8);
  expect(await page.evaluate(() => buildPrintHtml('Floor', ['Heat Loss'], 'portrait'))).toContain('RdSAP 10 Table 20');
  for (const age of ['A', 'G', 'H', 'Unknown']) {
    await setFields(page, { hl_property_age_band: age });
    const result = await room(page);
    const legacy = age === 'H' || age === 'Unknown';
    expect(result.floorU).toBe(legacy ? 0.7 : 1.2);
    expect(result.warnings.some(w => /exposed floor.*0.70/.test(w))).toBe(legacy);
  }
  await setFields(page, { hl_property_age_band: 'C', hl_lounge_floor_type: 'Floor above partially heated premises' });
  expect((await room(page)).floorU).toBe(0.7);
});


test('older material selections load with a review notice and preserved measurements', async ({ page }) => {
  const old = await page.evaluate(() => ({ ...getData(), _calcMethodVersion: '5',
    hl_property_age_band: 'C', hl_lounge_floor_type: 'Uninsulated exposed floor',
    rad_lounge_outside: '0', hl_lounge_external_wall_length: '7' }));
  await page.locator('#loadFile').setInputFiles({ name: 'old-floor.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(old)) });
  await expect(page.locator('#appStatusMessage')).toContainText(/Review required:.*exposed floor.*outside wall/i);
  await page.locator('#radsTab').click();
  await expect(page.locator('#hl_lounge_external_wall_length')).toHaveValue('7');
  expect((await room(page)).complete).toBe(false);
  await setFields(page, { rad_lounge_outside: '2' });
  expect((await room(page)).floorU).toBe(1.2);
  expect((await room(page)).complete).toBe(true);
});


test('flat rooflights replace opaque roof area instead of adding overlapping loss', async ({ page }) => {
  const opaque = await room(page);
  expect(opaque.complete).toBe(true);
  await setFields(page, {
    hl_lounge_rooflight_type: 'Double or triple glazed roof window, 2002 to 2021', hl_lounge_rooflight_area: '2'
  });
  const glazed = await room(page);
  expect(glazed.complete).toBe(true);
  // Same geometry and allowances; only 2 square metres change construction.
  const replacementWatts = 2 * (glazed.rooflightU - glazed.roofU) * glazed.roofDeltaT;
  expect(glazed.totalWatts - opaque.totalWatts).toBeCloseTo(replacementWatts * 1.1, 8);
});

for (const area of ['', '0', '-1', '100']) {
  test(`rooflight area '${area}' blocks an incomplete or impossible survey`, async ({ page }) => {
    await setFields(page, {
      hl_lounge_rooflight_type: 'Double or triple glazed roof window, 2002 to 2021', hl_lounge_rooflight_area: area
    });
    const invalid = await room(page);
    expect(invalid.complete).toBe(false);
    expect(invalid.totalWatts).toBe(0);
    expect(invalid.radiator).toBeNull();
    expect(invalid.warnings.join(' ')).toMatch(/rooflight area/i);
    await setFields(page, { hl_lounge_rooflight_area: '2' });
    expect((await room(page)).complete).toBe(true);
    await setFields(page, { hl_lounge_rooflight_type: 'No rooflights' });
    expect((await room(page)).complete).toBe(true);
  });
}

test('rooflights cannot be assigned underneath a heated room above', async ({ page }) => {
  await setFields(page, {
    hl_lounge_loft_type: 'Heated room above',
    hl_lounge_rooflight_type: 'Double or triple glazed roof window, 2002 to 2021', hl_lounge_rooflight_area: '2'
  });
  expect((await room(page)).complete).toBe(false);
  expect((await room(page)).warnings.join(' ')).toMatch(/rooflight.*heated room above/i);
});

for (const bridge of ['Percentage', 'Age-based']) {
  test(`${bridge}: heated transfers and their allowances do not leak into building demand`, async ({ page }) => {
    await setFields(page, {
      hl_bridge_method: bridge, hl_reheat_factor: '1.2',
      hl_exposed_location: '1.1', hl_high_ceiling_factor: '1.05',
      hl_lounge_internal_wall_count: '1',
      hl_lounge_internal_wall_type: 'Heated room, single brick',
      hl_lounge_internal_segment_1_length: '11', hl_lounge_internal_segment_1_adjacent_temp: '21'
    });
    const equal = await room(page);
    expect(equal.complete).toBe(true);
    for (const adjacent of ['18', '22']) {
      await setFields(page, { hl_lounge_internal_segment_1_adjacent_temp: adjacent });
      const transferred = await room(page);
      expect(transferred.complete).toBe(true);
      expect(transferred.totalWatts).not.toBe(equal.totalWatts);
      expect(transferred.propertyWatts).toBeCloseTo(equal.propertyWatts, 8);
      const building = await page.evaluate(() => window.heatLossResultsV60.totalWatts);
      expect(building).toBeCloseTo(equal.propertyWatts, 8);
    }
    await setFields(page, { hl_lounge_internal_segment_1_adjacent_temp: '10' });
    expect((await room(page)).propertyWatts).toBeGreaterThan(equal.propertyWatts);
  });
}

test('a fully internal room contributes no allowance-only building demand', async ({ page }) => {
  await setFields(page, {
    rad_lounge_outside: '0', hl_lounge_floor_type: 'Heated room below',
    hl_lounge_loft_type: 'Heated room above', hl_lounge_internal_wall_count: '1',
    hl_lounge_internal_wall_type: 'Heated room, single brick',
    hl_lounge_internal_segment_1_length: '14', hl_lounge_internal_segment_1_adjacent_temp: '18'
  });
  const internal = await room(page);
  expect(internal.complete).toBe(true);
  expect(internal.totalWatts).toBeGreaterThan(0);
  expect(internal.propertyWatts).toBeCloseTo(0, 8);
});

test('fully internal rooms reconcile the entire perimeter without blocking reviewable geometry', async ({ page }) => {
  await setFields(page, {
    rad_lounge_outside: '0', hl_lounge_floor_type: 'Heated room below',
    hl_lounge_loft_type: 'Heated room above', hl_lounge_internal_wall_count: '1',
    hl_lounge_internal_wall_type: 'Heated room, single brick',
    hl_lounge_internal_segment_1_length: '1', hl_lounge_internal_segment_1_adjacent_temp: '18'
  });
  const incomplete = await room(page);
  expect(incomplete.complete).toBe(true);
  expect(incomplete.calculatedInternalWallLength).toBe(14);
  expect(incomplete.warnings.join(' ')).toContain('13 m of internal wall has not been entered');
  await setFields(page, { hl_lounge_internal_segment_1_length: '14' });
  expect((await room(page)).warnings.join(' ')).not.toMatch(/internal wall has not been entered|Entered internal walls total/);
  await setFields(page, { hl_lounge_internal_segment_1_length: '15' });
  expect((await room(page)).warnings.join(' ')).toContain('Entered internal walls total');
});

test('minimum radiator exceptions report actual oversizing and warn the surveyor', async ({ page }) => {
  await setFields(page, {
    rad_lounge_outside: '0', hl_lounge_floor_type: 'Heated room below',
    hl_lounge_loft_type: 'Heated room above', hl_lounge_internal_wall_count: '1',
    hl_lounge_internal_wall_type: 'Heated room, single brick',
    hl_lounge_internal_segment_1_length: '1', hl_lounge_internal_segment_1_adjacent_temp: '18'
  });
  const result = await room(page);
  expect(result.complete).toBe(true);
  expect(result.radiator.selected.minimumSizeFallback).toBe(true);
  const oversize = (result.radiator.selected.watts / result.radiatorRequirementWatts - 1) * 100;
  expect(oversize).toBeGreaterThan(50);
  expect(result.radiator.selected.oversizePercent).toBeCloseTo(oversize, 8);
  expect(result.warnings.join(' ')).toMatch(/minimum.size.*oversiz/i);
  const visible = await page.locator('body').innerText();
  expect(visible).toContain('Minimum-size radiator exception');
});

test('a survey saved before the calculation fixes warns before its results are reused', async ({ page }) => {
  // Seeds an envelope that predates the calculation-method stamp, before the app's
  // own scripts run, because the app re-saves the survey during load.
  await page.addInitScript(() => {
    const key = 'heatLossDataV60';
    const envelope = JSON.parse(localStorage.getItem(key) || '{"data":{}}');
    envelope.data = envelope.data || {};
    envelope.schemaVersion = 2;
    delete envelope.data._calcMethodVersion;
    delete envelope.data._schemaVersion;
    localStorage.setItem(key, JSON.stringify(envelope));
  });
  await page.reload();
  const banner = page.locator('#surveyReviewNotes');
  await expect(banner).toContainText(/saved before the calculation fixes/i);
  await expect(banner).toContainText(/recheck/i);
});

test('a survey saved by this app version loads without that warning', async ({ page }) => {
  await page.reload();
  await expect(page.locator('#surveyReviewNotes')).toHaveCount(0);
});

// The first room that is not the fixture's lounge, discovered at runtime because
// the room list is built dynamically.
async function secondRoomKey(page) {
  return page.evaluate(() =>
    window.heatLossResultsV60.rooms.map(r => r.key).find(k => k !== 'lounge'));
}

test('an unfinished survey is labelled provisional and names what is missing', async ({ page }) => {
  const key = await secondRoomKey(page);
  // Dimensions but no construction details: started, but not complete.
  await setFields(page, { ['rad_' + key + '_len']: '4', ['rad_' + key + '_wid']: '3' });

  const state = await page.evaluate(() => ({
    included: window.heatLossResultsV60.includedRooms.length,
    incomplete: window.heatLossResultsV60.incompleteRooms.length,
    provisional: window.heatLossResultsV60.provisional
  }));
  expect(state.included).toBe(1);
  expect(state.incomplete).toBe(1);
  expect(state.provisional).toBe(true);

  const detail = await page.locator('#hl_property_detail').innerText();
  expect(detail).toMatch(/provisional/i);
  expect(detail).toMatch(/1 incomplete/i);
  expect(detail).toMatch(/ventilation/i);
});

test('a complete survey is not labelled provisional', async ({ page }) => {
  const state = await page.evaluate(() => ({
    incomplete: window.heatLossResultsV60.incompleteRooms.length,
    provisional: window.heatLossResultsV60.provisional
  }));
  expect(state.incomplete).toBe(0);
  expect(state.provisional).toBe(false);
  await expect(page.locator('#hl_property_detail')).not.toContainText(/provisional/i);
});

test('printing an unfinished survey warns before equipment recommendations are saved', async ({ page }) => {
  const key = await secondRoomKey(page);
  await setFields(page, { ['rad_' + key + '_len']: '4', ['rad_' + key + '_wid']: '3' });

  const messages = [];
  page.on('dialog', async dialog => {
    messages.push(dialog.message());
    await dialog.dismiss();
  });
  await page.evaluate(() => window.printPdfPart('front'));

  expect(messages.join(' ')).toMatch(/unfinished/i);
  expect(messages.join(' ')).toMatch(/provisional/i);
});

test('the live survey labels its legacy ventilation method honestly', async ({ page }) => {
  await expect(page.locator('#hl_calculation_method_notice')).toContainText(
    'legacy room-by-room ventilation method'
  );
  await expect(page.locator('#hl_calculation_method_notice')).toContainText(
    'not yet used for equipment sizing'
  );
  await expect(page.locator('#hl_ventilation_system').locator('..')).toContainText(
    'legacy automatic room ACH table'
  );
});


test('derives the audit survey record from canonical property and job inputs', async ({ page }) => {
  await setFields(page, {
    site_surveyor: 'Richard Chamberlain',
    site_date: '2026-09-25',
    r_job: 'Q-2026-091'
  });

  await expect(page.locator('#hl_surveyor_name')).toHaveValue('Richard Chamberlain');
  await expect(page.locator('#hl_survey_date')).toHaveValue('2026-09-25');
  await expect(page.locator('#hl_survey_reference')).toHaveValue('Q-2026-091');

  const result = await page.evaluate(() => ({
    surveyorReadOnly: document.getElementById('hl_surveyor_name').readOnly,
    dateReadOnly: document.getElementById('hl_survey_date').readOnly,
    referenceReadOnly: document.getElementById('hl_survey_reference').readOnly,
    print: buildPrintHtml('Audit metadata', ['Heat Loss'], 'portrait')
  }));

  expect(result.surveyorReadOnly).toBe(true);
  expect(result.dateReadOnly).toBe(true);
  expect(result.referenceReadOnly).toBe(true);
  expect(result.print).toContain('Richard Chamberlain, 2026-09-25');
  expect(result.print).toContain('Reference: Q-2026-091');
});

test('migrates a legacy audit survey record into blank canonical inputs', async ({ page }) => {
  await page.evaluate(() => {
    setData({
      hl_surveyor_name: 'Legacy Surveyor',
      hl_survey_date: '2026-03-01',
      hl_survey_reference: 'LEG-301'
    });
  });

  await expect(page.locator('#site_surveyor')).toHaveValue('Legacy Surveyor');
  await expect(page.locator('#site_date')).toHaveValue('2026-03-01');
  await expect(page.locator('#r_job')).toHaveValue('LEG-301');
});

test('records standards-reference evidence without changing the legacy boiler calculation', async ({ page }) => {
  await setFields(page, {
    site_surveyor: 'A. Surveyor',
    site_date: '2026-09-15',
    r_job: 'CASE-15',
    rad_lounge_len: '4',
    rad_lounge_wid: '3',
    rad_lounge_outside: '1',
    hl_lounge_wall_type: '100mm brick, open cavity, 125mm lightweight block + 13mm plaster (Bosch)',
    hl_lounge_window_type: 'No windows',
    hl_lounge_window_count: '0',
    hl_lounge_door_type: 'No external door',
    hl_lounge_door_count: '0',
    hl_lounge_floor_type: 'Uninsulated solid ground floor, DHDG example',
    hl_lounge_loft_type: 'Flat roof, 200mm insulation, DHDG example'
  });
  const before = await page.evaluate(() => window.heatLossResultsV60.totalWatts);

  await page.locator('#hl_audit_evidence_details summary').click();
  await page.locator('#hl_dwelling_attachment').selectOption('Semi-detached');
  await page.locator('#hl_airtightness_method').selectOption('Standard default');
  await page.locator('#hl_ventilation_storeys').selectOption('2');
  await page.locator('#hl_ventilation_sheltered_sides').selectOption('2');
  await page.locator('#hl_ventilation_evidence_notes').fill('Two facades sheltered by neighbouring homes.');
  await page.evaluate(() => {
    for (const id of ['hl_design_station', 'hl_ground_station']) {
      const field = document.getElementById(id);
      field.value = 'Manchester';
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  await expect(page.locator('#hl_reference_readiness')).toContainText(
    'Reference inputs complete'
  );

  const result = await page.evaluate(() => ({
    totalWatts: window.heatLossResultsV60.totalWatts,
    saved: JSON.parse(localStorage.getItem('surveyWebData')),
    print: buildPrintHtml('Audit evidence', ['Heat Loss'], 'portrait')
  }));

  expect(result.totalWatts).toBeCloseTo(before, 8);
  expect(result.saved.hl_surveyor_name).toBe('A. Surveyor');
  expect(result.saved.hl_dwelling_attachment).toBe('Semi-detached');
  expect(result.print).toContain('Building-load reference inputs');
  expect(result.print).toContain('Two facades sheltered by neighbouring homes.');
  expect(result.print).toContain('Reference inputs complete');
  expect(result.print).toContain('Legacy boiler calculation');
});

test('a custom radiator rating goes stale when the design temperature changes', async ({ page }) => {
  await setFields(page, {
    rad_lounge_outcome: 'Assess existing radiator',
    rad_lounge_ex_size: 'Custom radiator or towel rail',
    rad_lounge_ex_custom_kw: '1'
  });
  // Entered at the fixture design temperature, so nothing is stale yet.
  expect((await room(page)).warnings.join(' ')).not.toMatch(/design temperature/i);

  await setFields(page, { hl_radiator_temperature: '75' });
  const stale = (await room(page)).warnings.join(' ');
  expect(stale).toMatch(/design temperature/i);
  expect(stale).toMatch(/confirm/i);

  // Re-entering the figure records the new design temperature and clears it.
  await setFields(page, { rad_lounge_ex_custom_kw: '0.8' });
  expect((await room(page)).warnings.join(' ')).not.toMatch(/design temperature/i);
});

test('re-entering a custom rating uses the current room temperature', async ({ page }) => {
  await setFields(page, {
    rad_lounge_outcome: 'Assess existing radiator',
    rad_lounge_ex_size: 'Custom radiator or towel rail',
    rad_lounge_ex_custom_kw: '1'
  });
  await expect(page.locator('#rad_lounge_ex_custom_temp')).toHaveValue('29.0');
  await setFields(page, { hl_lounge_indoor_temp: '18' });
  expect((await room(page)).warnings.join(' ')).toMatch(/design temperature/i);
  await setFields(page, { rad_lounge_ex_custom_kw: '1.1' });
  await expect(page.locator('#rad_lounge_ex_custom_temp')).toHaveValue('32.0');
  expect((await room(page)).warnings.join(' ')).not.toMatch(/design temperature/i);
  expect((await room(page)).existingRadiator.watts).toBeCloseTo(1100 * 0.96, 8);
});

for (const basis of ['', 'invalid']) {
  test(`a saved custom rating with ${basis || 'missing'} basis requires review`, async ({ page }) => {
    await setFields(page, {
      rad_lounge_outcome: 'Assess existing radiator',
      rad_lounge_ex_size: 'Custom radiator or towel rail',
      rad_lounge_ex_custom_kw: '1'
    });
    const before = (await room(page)).totalWatts;
    await page.evaluate(basis => {
      const saved = getData();
      saved.rad_lounge_ex_custom_temp = basis;
      setData(saved);
    }, basis);
    const result = await room(page);
    expect(result.complete).toBe(true);
    expect(result.totalWatts).toBeCloseTo(before, 8);
    expect(result.warnings.join(' ')).toMatch(/no recorded design temperature/i);
    expect(await page.evaluate(() => buildPrintHtml('Review', ['Heat Loss'], 'portrait')))
      .toMatch(/no recorded design temperature/i);
    await setFields(page, { rad_lounge_ex_custom_kw: '1' });
    await expect(page.locator('#rad_lounge_ex_custom_temp')).toHaveValue('29.0');
    expect((await room(page)).warnings.join(' ')).not.toMatch(/design temperature/i);
  });
}

test('the second active custom radiator requires its own recorded basis', async ({ page }) => {
  await setFields(page, {
    rad_lounge_ex_quantity: '2',
    rad_lounge_ex_size: '600(h) x 1000(w) K2',
    rad_lounge_ex_size_2: 'Custom radiator or towel rail',
    rad_lounge_ex_custom_kw_2: '1'
  });
  await page.evaluate(() => {
    const saved = getData();
    saved.rad_lounge_ex_custom_temp_2 = '';
    setData(saved);
  });
  expect((await room(page)).warnings.join(' ')).toMatch(/radiator 2 output has no recorded design temperature/i);
  await setFields(page, { hl_lounge_indoor_temp: '18', rad_lounge_ex_custom_kw_2: '1.1' });
  await expect(page.locator('#rad_lounge_ex_custom_temp_2')).toHaveValue('32.0');
  expect((await room(page)).warnings.join(' ')).not.toMatch(/design temperature/i);
});

test('internal wall reconciliation warns when no internal perimeter remains', async ({ page }) => {
  await setFields(page, {
    rad_lounge_outside: '4',
    hl_lounge_internal_wall_count: '1',
    hl_lounge_internal_wall_type: 'Heated room, single brick',
    hl_lounge_internal_segment_1_length: '11',
    hl_lounge_internal_segment_1_adjacent_temp: '10'
  });
  const result = await room(page);
  expect(result.calculatedInternalWallLength).toBe(0);
  expect(result.internalWallLength).toBe(11);
  expect(result.complete).toBe(true); // Irregular-room geometry remains advisory.
  expect(result.warnings.join(' ')).toMatch(/11 m but only 0 m remains/i);
  expect(await page.evaluate(() => buildPrintHtml('Geometry review', ['Heat Loss'], 'portrait')))
    .toMatch(/11 m but only 0 m remains/i);
  await setFields(page, { hl_lounge_internal_wall_count: '0' });
  expect((await room(page)).warnings.join(' ')).not.toMatch(/internal walls total/i);
});

for (const quantity of ['1', '2']) {
  test(`inactive second custom metadata does not warn with quantity ${quantity}`, async ({ page }) => {
    await setFields(page, {
      rad_lounge_ex_quantity: quantity,
      rad_lounge_ex_size: 'Custom radiator or towel rail',
      rad_lounge_ex_custom_kw: '1',
      rad_lounge_ex_size_2: '600(h) x 1000(w) K2'
    });
    await page.evaluate(() => {
      const saved = getData();
      saved.rad_lounge_ex_custom_temp_2 = '50.0';
      setData(saved);
    });
    expect((await room(page)).warnings.join(' ')).not.toMatch(/design temperature/i);
  });
}
