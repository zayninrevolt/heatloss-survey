const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('saves and restores survey values', async ({ page }) => {
  const address = page.locator('#site_address');
  await address.fill('12 Test Street');
  await address.dispatchEvent('change');
  await page.reload();
  await expect(page.locator('#site_address')).toHaveValue('12 Test Street');
});

const sharedProfileFields = [
  {
    canonical: 'site_home',
    front: 'front_home',
    profile: 'p_home',
    value: '020 7946 0958'
  },
  {
    canonical: 'site_mobile',
    front: 'front_mobile',
    profile: 'p_mobile',
    value: '07700 900123'
  },
  {
    canonical: 'site_property_type',
    front: 'front_type',
    profile: 'p_property_type',
    value: 'Semi-detached'
  }
];

test('copies new main property details to hidden Front and Profile fields', async ({ page }) => {
  for (const field of sharedProfileFields) {
    await page.locator(`#${field.canonical}`).fill(field.value);
    await expect(page.locator(`#${field.front}`)).toHaveValue(field.value);
    await expect(page.locator(`#${field.profile}`)).toHaveValue(field.value);
  }
});

test('seeds new main property details from legacy Front values before Profile values', async ({ page }) => {
  const legacyData = Object.fromEntries(sharedProfileFields.flatMap((field) => [
    [field.front, `Front ${field.value}`],
    [field.profile, `Profile ${field.value}`]
  ]));
  await page.evaluate((data) => {
    localStorage.setItem('surveyWebData', JSON.stringify(data));
  }, legacyData);
  await page.reload();

  for (const field of sharedProfileFields) {
    const expected = `Front ${field.value}`;
    await expect(page.locator(`#${field.canonical}`)).toHaveValue(expected);
    await expect(page.locator(`#${field.front}`)).toHaveValue(expected);
    await expect(page.locator(`#${field.profile}`)).toHaveValue(expected);
  }
});

test('exports a JSON backup', async ({ page }) => {
  await page.locator('#site_address').fill('34 Export Road');
  const downloadPromise = page.waitForEvent('download');
  await page.evaluate(() => saveJson());
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^34 Export Road-\d{2}-\d{2}-\d{4}\.json$/);
  const content = await require('node:fs/promises').readFile(await download.path(), 'utf8');
  expect(JSON.parse(content).site_address).toBe('34 Export Road');
});

test('round-trips every current field including a custom room', async ({ page }) => {
  await page.locator('#radsTab').click();
  await page.locator('#newCustomRoomName').fill('Utility Test');
  await page.getByRole('button', { name: 'Add room' }).click();

  await page.evaluate(() => {
    const set = (id, value) => {
      const field = document.getElementById(id);
      if (!field) throw new Error(`Missing field ${id}`);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    set('site_address', '77 Round Trip Road');
    set('rad_lounge_outcome', 'Assess existing radiator');
    set('rad_lounge_ex_size', '600(h) x 1000(w) K1');
    set('rad_lounge_ex_loc', 'Under window');
    set('hl_lounge_internal_wall_count', '1');
    set('hl_lounge_internal_segment_1_length', '12.5');
    set('hl_lounge_internal_segment_1_adjacent_temp', '21');
    set('rad_utility_test_len', '3.7');
    set('rad_utility_test_wid', '2.8');
    set('hl_utility_test_internal_wall_count', '1');
    set('hl_utility_test_internal_segment_1_length', '8');
    set('hl_utility_test_internal_segment_1_adjacent_temp', '18');
  });
  const before = await page.evaluate(() => getData());
  expect(before._calcMethodVersion).toBe(String(await page.evaluate(() => SurveyPersistence.CURRENT_CALC_METHOD_VERSION)));

  const downloadPromise = page.waitForEvent('download');
  await page.evaluate(() => saveJson());
  const download = await downloadPromise;
  const content = await require('node:fs/promises').readFile(await download.path(), 'utf8');
  expect(JSON.parse(content)).toEqual(before);

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('#loadFile').setInputFiles({
    name: 'round-trip-survey.json',
    mimeType: 'application/json',
    buffer: Buffer.from(content)
  });

  await expect(page.locator('#appStatusMessage')).toHaveText('Survey backup imported.');
  const restored = await page.evaluate(() => getData());
  expect(restored).toEqual(before);
  await expect(page.locator('#rad_utility_test_len')).toHaveValue('3.7');
  await expect(page.locator('#hl_utility_test_internal_segment_1_adjacent_temp')).toHaveValue(
    '18'
  );
});

test('preserves current data when a newer backup is rejected', async ({ page }) => {
  await page.locator('#site_address').fill('Keep Current Survey');
  const dialogPromise = page.waitForEvent('dialog');
  await page.locator('#loadFile').setInputFiles({
    name: 'future-survey.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 99, data: {} }))
  });
  const dialog = await dialogPromise;

  expect(dialog.message()).toContain('created by a newer app version');
  await dialog.dismiss();
  await expect(page.locator('#site_address')).toHaveValue('Keep Current Survey');
});

test('imports a schema-versioned JSON backup', async ({ page }) => {
  const backup = {
    schemaVersion: 1,
    data: {
      site_address: '9 Envelope Avenue',
      rad_lounge_len: '4.2'
    }
  };

  await page.locator('#loadFile').setInputFiles({
    name: 'versioned-survey.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup))
  });

  await expect(page.locator('#site_address')).toHaveValue('9 Envelope Avenue');
  await expect(page.locator('#rad_lounge_len')).toHaveValue('4.2');
});

test('migrates old renamed fields before import filtering', async ({ page }) => {
  const backup = {
    r_address: '1 Legacy Lane',
    hl_flow_temp: '60',
    rad_lounge_len: '5'
  };

  await page.locator('#loadFile').setInputFiles({
    name: 'legacy-survey.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup))
  });

  await expect(page.locator('#site_address')).toHaveValue('1 Legacy Lane');
  await expect(page.locator('#hl_radiator_temperature')).toHaveValue('60');
  await expect(page.locator('#rad_lounge_len')).toHaveValue('5');
  await expect(page.locator('#appStatusMessage')).toContainText(
    'Legacy fields migrated: address, radiator temperature'
  );
});

test('imports one legacy aggregate wall as Wall 1 and requests review', async ({ page }) => {
  const backup = {
    schemaVersion: 1,
    data: {
      rad_lounge_len: '5',
      rad_lounge_wid: '5',
      rad_lounge_outside: '1',
      hl_lounge_internal_wall_type: 'Unheated space, single brick',
      hl_lounge_internal_wall_length: '15',
      hl_lounge_internal_adjacent_temp: '18'
    }
  };

  await page.locator('#loadFile').setInputFiles({
    name: 'aggregate-wall-survey.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup))
  });

  await expect(page.locator('#hl_lounge_internal_wall_count')).toHaveValue('1');
  await expect(page.locator('#hl_lounge_internal_segment_1_length')).toHaveValue('15');
  await expect(page.locator('#hl_lounge_internal_segment_1_adjacent_temp')).toHaveValue('18');
  await expect(page.locator('#hl_lounge_internal_wall_type')).toHaveValue(
    'Heated room, single brick'
  );
  await expect(page.locator('#appStatusMessage')).toContainText(
    'legacy internal-wall total converted to Wall 1 for review'
  );
});

test('reports an unsupported legacy wall temperature without guessing', async ({ page }) => {
  const backup = {
    schemaVersion: 1,
    data: {
      hl_lounge_internal_wall_count: '1',
      hl_lounge_internal_segment_1_length: '15',
      hl_lounge_internal_segment_1_adjacent_temp: '20'
    }
  };

  await page.locator('#loadFile').setInputFiles({
    name: 'unsupported-wall-temperature.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup))
  });

  await expect(page.locator('#hl_lounge_internal_segment_1_length')).toHaveValue('15');
  await expect(page.locator('#hl_lounge_internal_segment_1_adjacent_temp')).toHaveValue('');
  await expect(page.locator('#appStatusMessage')).toContainText(
    'Lounge Wall 1 used 20°C, which is not a standard temperature'
  );
});

test('uses property age and room type for automatic ACH and defaults radiator connection to BBOE', async ({ page }) => {
  await page.locator('#radsTab').click();
  await expect(page.locator('#hl_radiator_connection')).toHaveValue('BBOE');
  await page.evaluate(() => {
    for (const key of ['lounge', 'kitchen', 'bed_1', 'bath', 'wc']) {
      for (const [suffix, value] of [['len', '4'], ['wid', '3'], ['outside', '1']]) {
        const field = document.getElementById(`rad_${key}_${suffix}`);
        field.value = value;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  });
  await page.evaluate(() => {
    const values = {
      hl_lounge_wall_type: 'Brick, filled cavity, brick + plaster (50mm mineral wool)',
      hl_lounge_internal_wall_count: '0',
      hl_lounge_internal_wall_type: 'No internal wall included',
      hl_lounge_window_type: 'No windows',
      hl_lounge_window_count: '0',
      hl_lounge_door_type: 'No external door',
      hl_lounge_door_count: '0',
      hl_lounge_floor_type: 'Insulated solid ground floor',
      hl_lounge_loft_type: 'Plasterboard with 200mm insulation',
      hl_lounge_ventilation_mode: 'Automatic',
      hl_lounge_ventilation_device: 'No additional vent or flue'
    };
    for (const [id, value] of Object.entries(values)) {
      const field = document.getElementById(id);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  await page.locator('#hl_property_age_band').selectOption('H');
  const oldProperty = await page.evaluate(() =>
    Object.fromEntries(window.heatLossResultsV60.rooms.map(room => [room.roomName, {
      roomType: room.roomType,
      indoor: room.indoor,
      standardAch: room.standardAch
    }]))
  );
  expect(oldProperty.Lounge.standardAch).toBe(1.5);
  expect(oldProperty.Kitchen.standardAch).toBe(2);
  expect(oldProperty['Bed 1'].standardAch).toBe(1);
  expect(oldProperty.Bath.standardAch).toBe(3);
  expect(oldProperty.WC.standardAch).toBe(2);
  expect(oldProperty.Lounge.indoor).toBe(21);
  expect(oldProperty['Bed 1'].indoor).toBe(18);
  const deviceOptions = await page.locator('#hl_lounge_ventilation_device option').allTextContents();
  expect(deviceOptions).toContain('Other heater flue');
  expect(deviceOptions).toContain('Other open flue (vertical duct)');
  await expect(page.locator('#hl_bridge_method')).toHaveValue('Percentage');
  await page.locator('#hl_property_age_band').selectOption('K');
  const modernProperty = await page.evaluate(() =>
    Object.fromEntries(window.heatLossResultsV60.rooms.map(room => [room.roomName, room.indoor]))
  );
  expect(modernProperty['Bed 1']).toBe(21);
  const lounge = await page.evaluate(() =>
    window.heatLossResultsV60.rooms.find(room => room.roomName === 'Lounge')
  );
  expect(lounge.complete).toBe(true);
  expect(lounge.radiatorRequirementWatts).toBeCloseTo(lounge.totalWatts, 5);
  expect(lounge.radiatorConnectionOutputFactor).toBe(0.96);
});

test('older property age bands never fall back to a modern ventilation category', async ({ page }) => {
  await page.locator('#radsTab').click();
  await page.evaluate(() => {
    for (const [suffix, value] of [['len', '4'], ['wid', '3'], ['outside', '1']]) {
      const field = document.getElementById(`rad_lounge_${suffix}`);
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const values = {
      hl_lounge_wall_type: 'Brick, filled cavity, brick + plaster (50mm mineral wool)',
      hl_lounge_internal_wall_count: '0',
      hl_lounge_internal_wall_type: 'No internal wall included',
      hl_lounge_window_type: 'No windows',
      hl_lounge_window_count: '0',
      hl_lounge_door_type: 'No external door',
      hl_lounge_door_count: '0',
      hl_lounge_floor_type: 'Insulated solid ground floor',
      hl_lounge_loft_type: 'Plasterboard with 200mm insulation',
      hl_lounge_ventilation_mode: 'Automatic',
      hl_lounge_ventilation_device: 'No additional vent or flue'
    };
    for (const [id, value] of Object.entries(values)) {
      const field = document.getElementById(id);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  const loungeFor = async () => page.evaluate(() =>
    window.heatLossResultsV60.rooms.find(room => room.roomName === 'Lounge')
  );
  const readings = {};
  for (const band of ['H', 'B', 'C', 'I', 'M']) {
    await page.locator('#hl_property_age_band').selectOption(band);
    const room = await loungeFor();
    readings[band] = { ach: room.standardAch, total: room.totalWatts };
  }
  // B (1900-1929) and C (1930-1949) are pre-2000 property ages, so they must match H.
  expect(readings.B.ach).toBe(1.5);
  expect(readings.C.ach).toBe(1.5);
  expect(readings.B.total).toBeCloseTo(readings.H.total, 5);
  expect(readings.C.total).toBeCloseTo(readings.H.total, 5);
  expect(readings.I.ach).toBe(1);
  expect(readings.M.ach).toBe(0.5);
  expect(readings.C.total).toBeGreaterThan(readings.I.total);
  expect(readings.I.total).toBeGreaterThan(readings.M.total);
});
test('postcode lookup failure leaves manual temperatures usable', async ({ page }) => {
  await page.route('https://api.postcodes.io/**', route => route.abort());
  await page.locator('#site_postcode').fill('SW1A 1AA');
  await page.locator('#radsTab').click();
  await page.locator('#hl_lookup_postcode').click();
  await expect(page.locator('#hl_postcode_lookup_status')).toContainText(
    /could not|unavailable|check/i
  );
  await expect(page.locator('#hl_outdoor_temp')).toBeEditable();
});

test('print output contains the heat-loss sheet', async ({ page }) => {
  const html = await page.evaluate(() =>
    buildPrintHtml('Smoke test', ['Front', 'Rads'], 'portrait'));
  expect(html).toContain('Heat Loss');
  expect(html).toContain('Smoke test');
});

test('coalesces typing into one preview render and delayed autosave', async ({ page }) => {
  const result = await page.evaluate(async () => {
    if (!window.SurveyPerformance) return null;
    window.SurveyPerformance.resetStats();
    const field = document.getElementById('site_address');
    for (const value of ['1', '12', '123', '123 T', '123 Te']) {
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await new Promise(resolve => setTimeout(resolve, 250));
    const duringTyping = window.SurveyPerformance.getStats();
    field.dispatchEvent(new Event('change', { bubbles: true }));
    const afterChange = window.SurveyPerformance.getStats();
    return { duringTyping, afterChange, saved: JSON.parse(localStorage.getItem('surveyWebData')).site_address };
  });

  expect(result).not.toBeNull();
  expect(result.duringTyping.renders).toBe(1);
  expect(result.duringTyping.autosaves).toBe(0);
  expect(result.afterChange.renders).toBe(2);
  expect(result.afterChange.autosaves).toBe(1);
  expect(result.saved).toBe('123 Te');
});

test('coalesces section badge refreshes while typing', async ({ page }) => {
  const result = await page.evaluate(async () => {
    await new Promise(resolve => setTimeout(resolve, 350));
    window.SurveyPerformance.resetStats();
    const field = document.getElementById('site_address');
    for (const value of ['1', '12', '123', '123 T', '123 Te']) {
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return window.SurveyPerformance.getStats();
  });

  expect(result.badgeUpdates).toBe(1);
});

test('skips inactive legacy heat-loss processing for general survey input', async ({ page }) => {
  const result = await page.evaluate(async () => {
    await new Promise(resolve => setTimeout(resolve, 350));
    window.SurveyPerformance.resetStats();
    const field = document.getElementById('site_address');
    field.value = '12 Test Street';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(resolve => requestAnimationFrame(resolve));
    return window.SurveyPerformance.getStats();
  });

  expect(result.heatLossSyncs).toBe(0);
});

test('routes ordinary typing directly to the deferred preview scheduler', async ({ page }) => {
  const result = await page.evaluate(async () => {
    await new Promise(resolve => setTimeout(resolve, 350));
    window.SurveyPerformance.resetStats();
    const field = document.getElementById('site_address');
    for (const value of ['1', '12', '123', '123 T', '123 Te']) {
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return window.SurveyPerformance.getStats();
  });

  expect(result.inputUpdateCalls).toBe(0);
});

test('tablet layout exposes DHDG controls with touch-sized fields', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.locator('#radsTab').click();
  // Calculation allowances live in one collapsed group so the default view stays
  // short; opening it must still expose every DHDG control at tablet size.
  await expect(page.locator('#hl_calculation_assumptions')).not.toHaveAttribute('open', '');
  await page.locator('#hl_calculation_assumptions > summary').click();
  await expect(page.locator('#hl_ventilation_age_category')).toBeVisible();
  await expect(page.locator('#hl_reheat_factor')).toBeVisible();
  await expect(page.locator('#hl_high_ceiling_factor')).toBeVisible();
  await expect(page.locator('#hl_lounge_internal_segment_1_length')).toBeAttached();
  const metrics = await page.evaluate(() => {
    const summary = document.querySelector('.hl-summary-grid');
    const controls = [...document.querySelectorAll('#heatLossSummaryCard input:not([type="hidden"]), #heatLossSummaryCard select, .hl-room-body input:not([type="hidden"]), .hl-room-body select')].filter(control => control.getBoundingClientRect().height > 0);
    return {
      columns: getComputedStyle(summary).gridTemplateColumns,
      minControlHeight: Math.min(...controls.map(control => control.getBoundingClientRect().height)),
      segmentCount: document.querySelectorAll('.hl-room-dropdown[data-hl-room="lounge"] .hl-segment-card').length
    };
  });
  expect(metrics.columns).not.toBe('none');
  expect(metrics.minControlHeight).toBeGreaterThanOrEqual(44);
  expect(metrics.segmentCount).toBe(4);
});

test('construction presets include the sourced Bosch wall and DHDG floor/roof references', async ({ page }) => {
  await page.locator('#radsTab').click();
  const result = await page.evaluate(() => {
    const set = (id, value) => {
      const field = document.getElementById(id);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    set('rad_lounge_len', '4');
    set('rad_lounge_wid', '3');
    set('rad_lounge_outside', '1');
    set('hl_lounge_internal_wall_count', '0');
    set('hl_lounge_wall_type', '100mm brick, open cavity, 125mm lightweight block + 13mm plaster (Bosch)');
    set('hl_lounge_window_type', 'No windows');
    set('hl_lounge_window_count', '0');
    set('hl_lounge_door_type', 'No external door');
    set('hl_lounge_door_count', '0');
    set('hl_lounge_floor_type', 'Uninsulated solid ground floor, DHDG example');
    set('hl_lounge_loft_type', 'Flat roof, 200mm insulation, DHDG example');
    set('hl_lounge_ventilation_mode', 'Automatic');
    const oneHundred = window.heatLossResultsV60.rooms.find(room => room.roomName === 'Lounge');
    set('hl_lounge_wall_type', '100mm brick, 50mm bead fill, 125mm lightweight block + 13mm plaster (Bosch)');
    const oneTwentyFive = window.heatLossResultsV60.rooms.find(room => room.roomName === 'Lounge');
    return { oneHundred, oneTwentyFive };
  });
  expect(result.oneHundred.complete).toBe(true);
  expect(result.oneHundred.wallU).toBeCloseTo(0.86, 5);
  expect(result.oneHundred.floorU).toBeCloseTo(0.85, 5);
  expect(result.oneHundred.roofU).toBeCloseTo(0.17, 5);
  expect(result.oneTwentyFive.wallU).toBeCloseTo(0.39, 5);
});

test('external door presets carry the RdSAP 10 Table 26 default U-values', async ({ page }) => {
  await page.locator('#radsTab').click();
  const expected = {
    'No external door': 0,
    'External door, age bands A to J': 3.0,
    'External door, age band K': 2.0,
    'External door, age band L (England, Wales or NI)': 1.8,
    'External door, age band L (Scotland)': 1.6,
    'External door, age band M': 1.4,
    'Door to unheated corridor or stairwell': 1.4
  };
  const result = await page.evaluate((expectedValues) => {
    const set = (id, value) => {
      const field = document.getElementById(id);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    set('rad_lounge_len', '4');
    set('rad_lounge_wid', '3');
    set('rad_lounge_outside', '1');
    set('hl_lounge_internal_wall_count', '0');
    set('hl_lounge_window_type', 'No windows');
    set('hl_lounge_window_count', '0');
    set('hl_lounge_door_count', '1');
    set('hl_lounge_door_1_length', '0.9');
    set('hl_lounge_door_1_width', '2');
    set('hl_lounge_ventilation_mode', 'Automatic');
    const select = document.getElementById('hl_lounge_door_type');
    const options = Array.from(select.options)
      .map((option) => option.value)
      .filter((value) => value !== '');
    const resolved = {};
    options.forEach((option) => {
      set('hl_lounge_door_type', option);
      const room = window.heatLossResultsV60.rooms.find((item) => item.roomName === 'Lounge');
      resolved[option] = room.doorU;
    });
    return { options: options, resolved: resolved, expected: expectedValues };
  }, expected);
  expect(result.options).toEqual(Object.keys(expected));
  Object.keys(expected).forEach((label) => {
    expect(result.resolved[label]).toBeCloseTo(expected[label], 5);
  });
});

test('external window and rooflight presets carry the RdSAP 10 Table 24 values', async ({ page }) => {
  await page.locator('#radsTab').click();
  const expectedWindows = {
    'No windows': 0,
    'Single-glazed window, PVC or wood frame': 4.8,
    'Single glazing with secondary glazing, normal emissivity': 2.9,
    'Double-glazed window, pre-regulation, 6mm gap': 3.1,
    'Double-glazed window, pre-regulation, 12mm gap': 2.8,
    'Double-glazed window, pre-regulation, 16mm+ gap': 2.7,
    'Triple-glazed window, pre-regulation, 6mm gaps': 2.4,
    'Triple-glazed window, pre-regulation, 12mm gaps': 2.1,
    'Triple-glazed window, pre-regulation, 16mm+ gaps': 2.0,
    'Double or triple glazed window, 2002 to 2021': 2.0,
    'Double or triple glazed window, 2022+': 1.4
  };
  const expectedRooflights = {
    'No rooflights': 0,
    'Single-glazed roof window': 5.3,
    'Double-glazed roof window, pre-regulation, 6mm gap': 3.4,
    'Double-glazed roof window, pre-regulation, 12mm gap': 3.1,
    'Double-glazed roof window, pre-regulation, 16mm+ gap': 3.0,
    'Triple-glazed roof window, pre-regulation, 6mm gaps': 2.6,
    'Triple-glazed roof window, pre-regulation, 12mm gaps': 2.3,
    'Triple-glazed roof window, pre-regulation, 16mm+ gaps': 2.2,
    'Double or triple glazed roof window, 2002 to 2021': 2.3,
    'Double or triple glazed roof window, 2022+': 1.6
  };
  const result = await page.evaluate(({ windows, rooflights }) => {
    const set = (id, value) => {
      const field = document.getElementById(id);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
      if (field.value !== value) throw new Error(id + ' rejected ' + value);
    };
    set('rad_lounge_len', '4');
    set('rad_lounge_wid', '3');
    set('rad_lounge_outside', '1');
    set('hl_lounge_internal_wall_count', '0');
    set('hl_lounge_window_count', '1');
    set('hl_lounge_window_1_length', '1');
    set('hl_lounge_window_1_width', '1');
    set('hl_lounge_door_type', 'No external door');
    set('hl_lounge_door_count', '0');
    set('hl_lounge_ventilation_mode', 'Automatic');
    const resolve = (fieldId, expected) => {
      const select = document.getElementById(fieldId);
      const options = Array.from(select.options)
        .map((option) => option.value)
        .filter((value) => value !== '');
      const resolved = {};
      options.forEach((option) => {
        set(fieldId, option);
        const room = window.heatLossResultsV60.rooms.find((item) => item.roomName === 'Lounge');
        resolved[option] = fieldId.endsWith('_rooflight_type') ? room.rooflightU : room.windowU;
      });
      return { options, resolved, expected };
    };
    return {
      windows: resolve('hl_lounge_window_type', windows),
      rooflights: resolve('hl_lounge_rooflight_type', rooflights)
    };
  }, { windows: expectedWindows, rooflights: expectedRooflights });
  [['windows', expectedWindows], ['rooflights', expectedRooflights]].forEach(([kind, expected]) => {
    expect(result[kind].options).toEqual(Object.keys(expected));
    Object.keys(expected).forEach((label) => {
      expect(result[kind].resolved[label]).toBeCloseTo(expected[label], 5);
    });
  });
});

test('a survey saved with old external window, rooflight and door labels is remapped on load', async ({ page }) => {
  // The remap runs on load from stored data, so seed the envelope before the
  // app's own scripts run, the same way the calculation-review test does.
  await page.addInitScript(() => {
    const key = 'heatLossDataV60';
    const envelope = JSON.parse(localStorage.getItem(key) || '{"data":{}}');
    envelope.data = envelope.data || {};
    envelope.data.hl_lounge_door_type = 'Solid timber door, 50% single glazed';
    envelope.data.hl_bath_door_type = 'High-performance insulated door';
    envelope.data.hl_kitchen_door_type = 'Modern composite door';
    envelope.data.hl_bed_1_window_type = 'Modern low-E double glazing';
    envelope.data.hl_lounge_window_type = 'Triple glazing';
    envelope.data.hl_kitchen_window_type = 'Rooflight, double glazed';
    envelope.data.hl_bath_rooflight_type = 'Rooflight, double glazed';
    localStorage.setItem(key, JSON.stringify(envelope));
  });
  await page.reload();
  const remapped = await page.evaluate(() => ({
    loungeDoor: document.getElementById('hl_lounge_door_type').value,
    bathDoor: document.getElementById('hl_bath_door_type').value,
    kitchenDoor: document.getElementById('hl_kitchen_door_type').value,
    bedWindow: document.getElementById('hl_bed_1_window_type').value,
    loungeWindow: document.getElementById('hl_lounge_window_type').value,
    kitchenWindow: document.getElementById('hl_kitchen_window_type').value,
    bathRooflight: document.getElementById('hl_bath_rooflight_type').value
  }));
  expect(remapped.loungeDoor).toBe('External door, age bands A to J');
  expect(remapped.bathDoor).toBe('External door, age band M');
  expect(remapped.kitchenDoor).toBe('External door, age band M');
  expect(remapped.bedWindow).toBe('Double or triple glazed window, 2002 to 2021');
  expect(remapped.loungeWindow).toBe('Double or triple glazed window, 2002 to 2021');
  expect(remapped.kitchenWindow).toBe('Double or triple glazed window, 2002 to 2021');
  expect(remapped.bathRooflight).toBe(
    'Double or triple glazed roof window, 2002 to 2021'
  );
});
test('browser calculation uses signed gains, chimney ACH and room allowances', async ({ page }) => {
  await page.locator('#radsTab').click();
  await page.evaluate(() => {
    const values = {
      rad_lounge_len: '4',
      rad_lounge_wid: '3',
      rad_lounge_outside: '1',
      hl_lounge_wall_type: 'Brick, filled cavity, brick + plaster (50mm mineral wool)',
      hl_lounge_window_type: 'No windows',
      hl_lounge_window_count: '0',
      hl_lounge_door_type: 'No external door',
      hl_lounge_door_count: '0',
      hl_lounge_floor_type: 'Insulated solid ground floor',
      hl_lounge_loft_type: 'Plasterboard with 200mm insulation',
      hl_lounge_ventilation_mode: 'Automatic',
      hl_lounge_ventilation_device: 'Open chimney',
      hl_lounge_chimney_restricted: 'No',
      hl_lounge_radiator_installation: '0.8',
      hl_lounge_radiator_finish: '0.85',
      hl_lounge_internal_wall_count: '1',
      hl_lounge_internal_wall_type: 'Heated room, aerated block',
      hl_lounge_internal_segment_1_length: '3',
      hl_lounge_internal_segment_1_adjacent_temp: '22',
      hl_reheat_factor: '1.1'
    };
    for (const [id, value] of Object.entries(values)) {
      const field = document.getElementById(id);
      if (!field) throw new Error(`Missing signed-gain fixture field ${id}`);
      field.value = value;
      if (field.value !== value) throw new Error(`Rejected signed-gain fixture ${id}=${value}`);
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  await page.waitForTimeout(100);
  const lounge = await page.evaluate(() =>
    window.heatLossResultsV60.rooms.find(room => room.roomName === 'Lounge')
  );
  expect(lounge.complete, JSON.stringify({ warnings: lounge.warnings, missing: lounge.missing })).toBe(true);
  expect(lounge.internalWallWatts).toBeLessThan(0);
  expect(lounge.internalWallWatts).toBeCloseTo(3 * lounge.height * 0.82 * (lounge.indoor - 22), 8);
  expect(lounge.chimneyAch).toBe(5);
  expect(lounge.factorMultiplier).toBeCloseTo(1.1, 5);
  expect(lounge.radiatorOutputFactor).toBeCloseTo(0.68, 5);
  expect(lounge.totalWatts).toBeCloseTo(lounge.baseTotalWatts * 1.1, 5);
});

test('Lounge shows numbered internal walls with direct lengths and temperatures', async ({ page }) => {
  await page.locator('#radsTab').click();
  const result = await page.evaluate(async () => {
    const set = (id, value) => {
      const field = document.getElementById(id);
      if (!field) throw new Error(`Missing field ${id}`);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const waitForRender = () => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)));

    set('rad_lounge_len', '5');
    set('rad_lounge_wid', '5');
    set('rad_lounge_outside', '1');
    await waitForRender();

    const count = document.getElementById('hl_lounge_internal_wall_count');
    set('hl_lounge_wall_type', 'Brick, filled cavity, brick + plaster (50mm mineral wool)');
    const rows = [1, 2, 3, 4].map(index => ({
      hidden: document.getElementById(`hl_lounge_internal_segment_${index}_wrap`).hidden,
      lengthLabel: document.querySelector(
        `label[for="hl_lounge_internal_segment_${index}_length"]`
      ).textContent,
      temperatureLabel: document.querySelector(
        `label[for="hl_lounge_internal_segment_${index}_adjacent_temp"]`
      ).textContent
    }));

    set('hl_lounge_internal_wall_type', 'Heated room, aerated block');
    set('hl_lounge_internal_segment_1_length', '5');
    set('hl_lounge_internal_segment_1_adjacent_temp', '18');
    set('hl_lounge_internal_segment_2_length', '5');
    set('hl_lounge_internal_segment_2_adjacent_temp', '21');
    set('hl_lounge_internal_segment_3_length', '5');
    set('hl_lounge_internal_segment_3_adjacent_temp', '10');
    set('hl_lounge_floor_type', 'Insulated solid ground floor');
    set('hl_lounge_loft_type', 'Plasterboard with 200mm insulation');
    await waitForRender();

    const room = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');
    return {
      count: count.value,
      rows,
      help: document.getElementById('hl_lounge_internal_wall_help').textContent,
      remainingInternalWallLength: room.calculatedInternalWallLength,
      complete: room.complete,
      segmentCount: room.internalWallSegments.length,
      deltas: room.internalWallSegments.map(segment => segment.deltaT),
      internalWallWatts: room.internalWallWatts
    };
  });

  expect(result.count).toBe('3');
  expect(result.remainingInternalWallLength).toBe(15);
  expect(result.help).toContain('15 m is the remaining perimeter');
  expect(result.rows.map(row => row.hidden)).toEqual([false, false, false, true]);
  expect(result.rows[0].lengthLabel).toBe('Wall 1 length (m)');
  expect(result.rows[0].temperatureLabel).toBe('Wall 1 temperature on other side (°C)');
  expect(result.complete).toBe(true);
  expect(result.segmentCount).toBe(3);
  expect(result.deltas).toEqual([3, 0, 11]);
  expect(result.internalWallWatts).toBeCloseTo(137.76, 5);
});

test('internal wall temperatures use the standard DHDG dropdown', async ({ page }) => {
  await page.locator('#radsTab').click();
  await page.evaluate(() => {
    const count = document.getElementById('hl_lounge_internal_wall_count');
    count.value = '1';
    count.dispatchEvent(new Event('change', { bubbles: true }));
  });

  const temperature = page.locator('#hl_lounge_internal_segment_1_adjacent_temp');
  await expect(temperature).toHaveJSProperty('tagName', 'SELECT');
  await expect(temperature.locator('option')).toHaveText([
    '',
    '10°C, unheated space or party wall',
    '18°C, functional room',
    '21°C, living space',
    '22°C, bathroom or shower room',
    '23°C, vulnerable-person living temperature'
  ]);
});

test('internal doors use the global plywood-faced hollow-core survey default and replace standard door area in each room', async ({ page }) => {
  await page.locator('#radsTab').click();
  const result = await page.evaluate(async () => {
    const set = (id, value) => {
      const field = document.getElementById(id);
      if (!field) throw new Error(`Missing field ${id}`);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const waitForRender = () => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)));

    set('rad_lounge_len', '5');
    set('rad_lounge_wid', '4');
    set('rad_lounge_outside', '1');
    set('hl_lounge_external_wall_length', '5');
    set('hl_lounge_internal_wall_count', '1');
    set('hl_lounge_internal_wall_type', 'Heated room, aerated block');
    set('hl_lounge_internal_segment_1_length', '13');
    set('hl_lounge_internal_segment_1_adjacent_temp', '10');
    set('hl_lounge_wall_type', 'Brick, filled cavity, brick + plaster (50mm mineral wool)');
    set('hl_lounge_window_type', 'No windows');
    set('hl_lounge_door_type', 'No external door');
    set('hl_lounge_floor_type', 'Insulated solid ground floor');
    set('hl_lounge_loft_type', 'Plasterboard with 200mm insulation');
    set('hl_internal_door_type', 'Plywood-faced hollow-core internal door, survey default');
    set('hl_lounge_internal_door_count', '0');
    await waitForRender();
    const noDoor = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');

    set('hl_lounge_internal_door_count', '1');
    await waitForRender();
    const withDoor = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');
    const withDoorResultText = document.getElementById('hl_lounge_result').textContent;
    const withDoorPrintText = document.getElementById('preview').innerText;

    set('hl_internal_door_type', 'Known manufacturer/design U-value');
    await waitForRender();
    const missingKnownU = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');
    set('hl_internal_door_known_u', '2.35');
    await waitForRender();
    const knownU = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');
    return {
      controlLabel: document.querySelector('label[for="hl_lounge_internal_door_count"]').textContent,
      globalType: withDoor.internalDoorType,
      knownType: knownU.internalDoorType,
      knownMissingWarnings: missingKnownU.warnings,
      knownMissingComplete: missingKnownU.complete,
      knownU: knownU.internalDoorU,
      knownComplete: knownU.complete,
      noDoorWatts: noDoor.internalWallWatts,
      withDoorWatts: withDoor.internalWallWatts,
      count: withDoor.internalDoorCount,
      area: withDoor.internalDoorArea,
      u: withDoor.internalDoorU,
      deltaT: withDoor.internalWallSegments[0].deltaT,
      wallU: withDoor.internalWallSegments[0].u,
      resultText: withDoorResultText,
      printText: withDoorPrintText,
      complete: withDoor.complete,
      warnings: withDoor.warnings
    };
  });

  expect(result.controlLabel).toMatch(/number of internal doors/i);
  expect(result.globalType).toBe('Plywood-faced hollow-core internal door, survey default');
  expect(result.knownType).toBe('Known manufacturer/design U-value');
  expect(result.knownMissingComplete).toBe(false);
  expect(result.knownMissingWarnings.join(' ')).toContain('known internal-door U-value');
  expect(result.knownU).toBe(2.35);
  expect(result.knownComplete).toBe(true);
  expect(result.count).toBe(1);
  expect(result.area).toBeCloseTo(0.762 * 1.981, 9);
  expect(result.u).toBe(2);
  expect(result.withDoorWatts - result.noDoorWatts).toBeCloseTo(
    result.area * (result.u - result.wallU) * result.deltaT,
    9
  );
  expect(result.resultText).toContain('Internal doors: 1 × 1.51 m² at U 2.00');
  expect(result.printText).toContain('Internal doors: 1 × 1.51m², U 2.00');
  expect(result.complete).toBe(true);
  expect(result.warnings).toEqual([]);
});

test('10 degree internal walls remain in the property heat loss', async ({ page }) => {
  await page.locator('#radsTab').click();
  const result = await page.evaluate(async () => {
    const set = (id, value) => {
      const field = document.getElementById(id);
      if (!field) throw new Error(`Missing field ${id}`);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const waitForRender = () => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)));

    set('rad_lounge_len', '5');
    set('rad_lounge_wid', '5');
    set('rad_lounge_outside', '1');
    set('hl_lounge_internal_wall_count', '1');
    set('hl_lounge_internal_wall_type', 'Heated room, aerated block');
    set('hl_lounge_internal_segment_1_length', '15');
    set('hl_lounge_internal_segment_1_adjacent_temp', '10');
    set('hl_bridge_method', 'Percentage');
    set('hl_reheat_factor', '1');
    set('hl_exposed_location', '1');
    set('hl_high_ceiling_factor', '1');
    set('hl_lounge_wall_type', 'Brick, filled cavity, brick + plaster (50mm mineral wool)');
    set('hl_lounge_window_type', 'No windows');
    set('hl_lounge_door_type', 'No external door');
    set('hl_lounge_floor_type', 'Insulated solid ground floor');
    set('hl_lounge_loft_type', 'Plasterboard with 200mm insulation');
    await waitForRender();

    const unheated = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');
    const unheatedResult = {
      internalWallWatts: unheated.internalWallWatts,
      totalWatts: unheated.totalWatts,
      propertyWatts: unheated.propertyWatts
    };

    set('hl_lounge_internal_segment_1_adjacent_temp', '18');
    await waitForRender();
    const heated = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');

    return {
      unheated: unheatedResult,
      heated: {
        internalWallWatts: heated.internalWallWatts,
        totalWatts: heated.totalWatts,
        propertyWatts: heated.propertyWatts
      }
    };
  });

  expect(result.unheated.internalWallWatts).toBeGreaterThan(0);
  expect(result.unheated.propertyWatts).toBeCloseTo(result.unheated.totalWatts, 9);
  expect(result.heated.propertyWatts).toBeCloseTo(
    result.heated.totalWatts - result.heated.internalWallWatts * 1.1,
    9
  );
});

test('floor and roof boundaries use the correct reference temperatures', async ({ page }) => {
  await page.locator('#radsTab').click();
  const result = await page.evaluate(async () => {
    const set = (id, value) => {
      const field = document.getElementById(id);
      if (!field) throw new Error(`Missing field ${id}`);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const waitForRender = () => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)));

    set('rad_lounge_len', '5');
    set('rad_lounge_wid', '4');
    set('rad_lounge_outside', '1');
    set('hl_lounge_internal_wall_count', '0');
    set('hl_lounge_indoor_temp', '21');
    set('hl_outdoor_temp', '-4');
    set('hl_ground_temp', '6');
    set('hl_lounge_wall_type', 'Brick, filled cavity, brick + plaster (50mm mineral wool)');
    set('hl_lounge_window_type', 'No windows');
    set('hl_lounge_door_type', 'No external door');
    set('hl_lounge_floor_type', 'Insulated solid ground floor');
    set('hl_lounge_loft_type', 'Plasterboard with 200mm insulation');
    set('hl_lounge_floor_adjacent_temp', '18');
    set('hl_lounge_roof_adjacent_temp', '18');
    await waitForRender();

    const solid = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');
    const solidResult = {
      floorDeltaT: solid.floorDeltaT,
      roofDeltaT: solid.roofDeltaT,
      floorTemperatureInputType: document.getElementById(
        'hl_lounge_floor_adjacent_temp').type,
      roofTemperatureInputType: document.getElementById(
        'hl_lounge_roof_adjacent_temp').type
    };

    set('hl_lounge_floor_type', 'Suspended timber ground floor, uninsulated');
    await waitForRender();
    const suspended = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');

    return {
      solid: solidResult,
      suspendedFloorDeltaT: suspended.floorDeltaT
    };
  });

  expect(result.solid.floorDeltaT).toBe(15);
  expect(result.suspendedFloorDeltaT).toBe(25);
  expect(result.solid.roofDeltaT).toBe(25);
  expect(result.solid.floorTemperatureInputType).toBe('hidden');
  expect(result.solid.roofTemperatureInputType).toBe('hidden');
});

test('Lounge warns when entered internal walls exceed the remaining perimeter', async ({ page }) => {
  await page.locator('#radsTab').click();
  const result = await page.evaluate(async () => {
    const set = (id, value) => {
      const field = document.getElementById(id);
      if (!field) throw new Error(`Missing field ${id}`);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const waitForRender = () => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)));

    set('rad_lounge_len', '5');
    set('rad_lounge_wid', '5');
    set('rad_lounge_outside', '1');
    set('hl_lounge_internal_wall_count', '3');
    set('hl_lounge_wall_type', 'Brick, filled cavity, brick + plaster (50mm mineral wool)');
    set('hl_lounge_internal_wall_type', 'Heated room, aerated block');
    set('hl_lounge_floor_type', 'Insulated solid ground floor');
    set('hl_lounge_loft_type', 'Plasterboard with 200mm insulation');
    set('hl_lounge_internal_segment_1_length', '6');
    set('hl_lounge_internal_segment_1_adjacent_temp', '18');
    set('hl_lounge_internal_segment_2_length', '5');
    set('hl_lounge_internal_segment_2_adjacent_temp', '21');
    set('hl_lounge_internal_segment_3_length', '6');
    set('hl_lounge_internal_segment_3_adjacent_temp', '10');
    await waitForRender();

    const room = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');
    const overWarning = room.warnings.find(warning =>
      warning.startsWith('Entered internal walls total'));
    const warning = document.getElementById('hl_lounge_result').textContent;

    set('hl_lounge_internal_segment_1_length', '5');
    set('hl_lounge_internal_segment_3_length', '5');
    await waitForRender();
    const reconciled = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');

    return {
      enteredTotal: room.internalWallSegments.reduce((sum, s) => sum + s.length, 0),
      remaining: room.calculatedInternalWallLength,
      complete: room.complete,
      overWarning: Boolean(overWarning),
      warningVisible: warning.includes('Entered internal walls total 17 m'),
      reconciledWarnings: reconciled.warnings
    };
  });

  expect(result.enteredTotal).toBe(17);
  expect(result.remaining).toBe(15);
  expect(result.complete).toBe(true);
  expect(result.overWarning).toBe(true);
  expect(result.warningVisible).toBe(true);
  expect(result.reconciledWarnings).toEqual([]);
});

test('Lounge assessment explains incomplete heat loss and BBOE derates radiator output', async ({ page }) => {
  await page.locator('#radsTab').click();
  const incomplete = await page.evaluate(async () => {
    const key = 'lounge';
    const choose = (id, value) => {
      const field = document.getElementById(id);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const waitForRender = () => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)));

    choose(`rad_${key}_len`, '5');
    choose(`rad_${key}_wid`, '5');
    choose(`rad_${key}_outside`, '1');
    choose(`hl_${key}_internal_wall_count`, '0');
    choose(`hl_${key}_wall_type`, 'Brick, filled cavity, brick + plaster (50mm mineral wool)');
    const outcome = document.getElementById(`rad_${key}_outcome`);
    const existingWrap = document.getElementById(`hl_${key}_existing_radiator_fields`);
    choose(`rad_${key}_outcome`, 'New radiator required');
    await waitForRender();
    const hiddenForNewRadiator = existingWrap.hidden;
    choose(`rad_${key}_outcome`, 'Assess existing radiator');
    await waitForRender();
    const visibleForAssessment = !existingWrap.hidden;
    choose(`rad_${key}_ex_size`, '600(h) x 1000(w) K1');
    await waitForRender();
    const bboeExistingWatts = window.heatLossResultsV60.rooms.find(
      item => item.key === key
    ).existingRadiator.watts;
    choose('hl_radiator_connection', 'TBOE');
    await waitForRender();
    const tboeExistingWatts = window.heatLossResultsV60.rooms.find(
      item => item.key === key
    ).existingRadiator.watts;
    choose('hl_radiator_connection', 'BBOE');
    await waitForRender();

    const newSize = document.getElementById(`rad_${key}_new_size`);
    const room = window.heatLossResultsV60.rooms.find(item => item.key === key);
    return {
      outcomeLabels: [...outcome.options].map(option => option.textContent),
      existingSizeVisibleForNewRadiator: !hiddenForNewRadiator,
      visibleForAssessment,
      complete: room.complete,
      warnings: room.warnings,
      summary: document.getElementById(`hl_${key}_summary`).textContent,
      requiredKw: document.getElementById(`rad_${key}_kw`).value,
      requiredKwPlaceholder: document.getElementById(`rad_${key}_kw`).placeholder,
      existingOutput: document.getElementById(`rad_${key}_output`).value,
      bboeExistingWatts,
      tboeExistingWatts,
      newSizeDisabled: newSize.disabled,
      newSizeLabels: [...newSize.options].map(option => option.textContent)
    };
  });

  expect(incomplete.outcomeLabels).toEqual([
    'Size a new radiator',
    'Assess the existing radiator',
    'Customer refused radiator work'
  ]);
  expect(incomplete.existingSizeVisibleForNewRadiator).toBe(true);
  expect(incomplete.visibleForAssessment).toBe(true);
  expect(incomplete.complete).toBe(false);
  expect(incomplete.warnings).toContain('Select floor construction, ceiling or loft construction');
  expect(incomplete.summary).toBe('Incomplete heat loss');
  expect(incomplete.requiredKw).toBe('');
  expect(incomplete.requiredKwPlaceholder).toBe('Complete heat loss details');
  expect(incomplete.existingOutput).toBe('0.94');
  expect(incomplete.bboeExistingWatts).toBeCloseTo(
    incomplete.tboeExistingWatts * 0.96,
    9
  );
  expect(incomplete.newSizeDisabled).toBe(true);
  expect(incomplete.newSizeLabels).toEqual([
    'Complete heat loss details to assess this radiator'
  ]);

  const complete = await page.evaluate(async () => {
    const choose = (id, value) => {
      const field = document.getElementById(id);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    choose('hl_lounge_floor_type', 'Insulated solid ground floor');
    choose('hl_lounge_loft_type', 'Plasterboard with 200mm insulation');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const newSize = document.getElementById('rad_lounge_new_size');
    const room = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');
    return {
      complete: room.complete,
      roomHeatLossWatts: room.totalWatts,
      requiredWatts: room.radiatorRequirementWatts,
      requiredKw: document.getElementById('rad_lounge_kw').value,
      resultText: document.getElementById('hl_lounge_result').textContent,
      newSizeDisabled: newSize.disabled,
      newSizeLabels: Array.from(newSize.options).map((option) => option.textContent)
    };
  });
  expect(complete.complete).toBe(true);
  expect(complete.requiredWatts).toBeCloseTo(complete.roomHeatLossWatts, 9);
  expect(complete.requiredKw).toBe((complete.roomHeatLossWatts / 1000).toFixed(2));
  expect(complete.resultText).toContain('BBOE output factor: ×0.96');
  expect(complete.newSizeDisabled).toBe(false);
  expect(complete.newSizeLabels.some(label => label.includes('kW'))).toBe(true);
  expect(complete.newSizeLabels).not.toContain('Replace existing radiator like for like');
});

test('shows the radiator outcome, required kW and usable laptop input width', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.locator('#radsTab').click();
  await page.evaluate(() => {
    let element = document.getElementById('rad_lounge_len');
    while (element) {
      if (element.tagName === 'DETAILS') element.open = true;
      element = element.parentElement;
    }
    document.querySelector('details[data-hl-room="lounge"]').open = true;
  });

  const values = {
    rad_lounge_len: '5',
    rad_lounge_wid: '4',
    rad_lounge_outside: '1',
    hl_lounge_internal_wall_count: '0',
    hl_lounge_wall_type: 'Brick, filled cavity, brick + plaster (50mm mineral wool)',
    hl_lounge_window_type: 'No windows',
    hl_lounge_window_count: '0',
    hl_lounge_door_type: 'No external door',
    hl_lounge_door_count: '0',
    hl_lounge_floor_type: 'Insulated solid ground floor',
    hl_lounge_loft_type: 'Plasterboard with 200mm insulation',
    hl_lounge_ventilation_mode: 'Automatic'
  };
  await page.evaluate((values) => {
    for (const [id, value] of Object.entries(values)) {
      const field = document.getElementById(id);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, values);
  const outcome = page.locator('#rad_lounge_outcome');
  await expect(outcome).toBeVisible();
  await expect(outcome).toHaveValue('New radiator required');
  await expect(outcome.locator('option')).toHaveText([
    'Size a new radiator',
    'Assess the existing radiator',
    'Customer refused radiator work'
  ]);
  await expect(page.locator('#hl_lounge_existing_radiator_fields')).toBeVisible();
  await page.locator('#rad_lounge_ex_size').selectOption('600(h) x 2000(w) K3');
  const existingRecordedWithNewSizing = await page.evaluate(() => {
    const room = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');
    return {
      outcome: room.radiatorOutcome,
      existingSize: room.existingRadiator && room.existingRadiator.size,
      existingOutput: room.existingRadiator && room.existingRadiator.watts,
      resultText: document.getElementById('hl_lounge_result').textContent,
      replacementAvailable: document.getElementById('rad_lounge_new_size').disabled === false
    };
  });
  expect(existingRecordedWithNewSizing.outcome).toBe('New radiator required');
  expect(existingRecordedWithNewSizing.existingSize).toBe('600(h) x 2000(w) K3');
  expect(existingRecordedWithNewSizing.existingOutput).toBeGreaterThan(0);
  expect(existingRecordedWithNewSizing.resultText).toContain('Existing radiator:');
  expect(existingRecordedWithNewSizing.replacementAvailable).toBe(true);
  await page.locator('#rad_lounge_outcome').selectOption('Assess existing radiator');
  await page.locator('#rad_lounge_ex_size').selectOption('300(h) x 500(w) K1');
  const undersizedOptions = await page.evaluate(() => {
    const field = document.getElementById('rad_lounge_new_size');
    const room = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');
    return {
      adequate: room.existingRadiatorAdequate,
      sizeCount: Array.from(field.options).filter(
        option => option.value && option.value !== 'No new radiator selected'
      ).length
    };
  });
  expect(undersizedOptions.adequate).toBe(false);
  expect(undersizedOptions.sizeCount).toBeGreaterThan(2);

  await page.locator('#rad_lounge_ex_size').selectOption('600(h) x 2000(w) K3');
  const adequateOptions = await page.evaluate(() => {
    const field = document.getElementById('rad_lounge_new_size');
    const room = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');
    return {
      adequate: room.existingRadiatorAdequate,
      selected: field.value,
      options: Array.from(field.options).map(option => ({
        value: option.value,
        label: option.textContent
      }))
    };
  });
  expect(adequateOptions.adequate).toBe(true);
  expect(adequateOptions.selected).toBe('');
  expect(adequateOptions.options[0].label).toMatch(/adequate/i);
  const existingReplacement = adequateOptions.options.find(option =>
    option.value === '600(h) x 2000(w) K3');
  expect(existingReplacement.label).toContain('existing size');
  const suitableRecommendation = adequateOptions.options.find(option =>
    option.value && option.value !== '600(h) x 2000(w) K3');
  expect(suitableRecommendation.label).toMatch(/kW/);

  await page.locator('#rad_lounge_new_size').selectOption('600(h) x 2000(w) K3');
  const sameSizeReplacement = await page.evaluate(() => {
    const room = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');
    const field = document.getElementById('rad_lounge_new_size');
    return {
      selected: field.value,
      suitableRecommendationCount: Array.from(field.options).filter(option =>
        option.value && option.value !== '600(h) x 2000(w) K3'
      ).length,
      effectiveSize: room.effectiveRadiator && room.effectiveRadiator.size,
      resultText: document.getElementById('hl_lounge_result').textContent
    };
  });
  expect(sameSizeReplacement.selected).toBe('600(h) x 2000(w) K3');
  expect(sameSizeReplacement.suitableRecommendationCount).toBeGreaterThan(0);
  expect(sameSizeReplacement.effectiveSize).toBe('600(h) x 2000(w) K3');
  expect(sameSizeReplacement.resultText).toContain('Same-size replacement');

  await page.locator('#rad_lounge_new_size').selectOption(suitableRecommendation.value);
  const recommendedReplacement = await page.evaluate(() => {
    const room = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');
    return {
      effectiveSize: room.effectiveRadiator && room.effectiveRadiator.size,
      resultText: document.getElementById('hl_lounge_result').textContent
    };
  });
  expect(recommendedReplacement.effectiveSize).toBe(suitableRecommendation.value);
  expect(recommendedReplacement.resultText).toContain('Recommended replacement');

  await page.locator('#rad_lounge_new_size').selectOption('');
  const keptExisting = await page.evaluate(() => {
    const room = window.heatLossResultsV60.rooms.find(item => item.key === 'lounge');
    return {
      effectiveSize: room.effectiveRadiator && room.effectiveRadiator.size,
      resultText: document.getElementById('hl_lounge_result').textContent
    };
  });
  expect(keptExisting.effectiveSize).toBe('600(h) x 2000(w) K3');
  expect(keptExisting.resultText).toContain('No new radiator is required');
  await expect(page.locator('#hl_lounge_radiator_requirement')).toHaveText(
    /^Required radiator output: \d+\.\d{2} kW \(\d+ W\)$/
  );
  await expect(page.locator('label[for="rad_lounge_new_size"]')).toContainText('Replacement radiator');
  await expect(page.locator('#rad_lounge_new_size option').filter({ hasText: 'kW' }).first()).toBeAttached();

  const metrics = await page.evaluate(() => {
    const heatLoss = document.querySelector('details[data-hl-room="lounge"]');
    const radiatorPanel = document.querySelector('.hl-radiator-panel');
    const radiatorControls = [
      'rad_lounge_outcome',
      'hl_lounge_radiator_requirement',
      'rad_lounge_ex_size',
      'rad_lounge_ex_loc',
      'rad_lounge_new_size',
      'rad_lounge_new_loc',
      'rad_lounge_kw',
      'rad_lounge_output'
    ].map(id => document.getElementById(id));
    return {
      sidebarWidth: document.querySelector('.sidebar').getBoundingClientRect().width,
      mainMinWidth: getComputedStyle(document.querySelector('.main')).minWidth,
      outcomeWidth: document.getElementById('rad_lounge_outcome').getBoundingClientRect().width,
      appColumns: getComputedStyle(document.querySelector('.app')).gridTemplateColumns,
      radiatorPanelOutsideHeatLoss: !radiatorPanel.closest('details[data-hl-room]'),
      heatLossBeforeRadiatorPanel: Boolean(
        heatLoss.compareDocumentPosition(radiatorPanel) & Node.DOCUMENT_POSITION_FOLLOWING
      ),
      radiatorControlsTogether: radiatorControls.every(control =>
        control && radiatorPanel.contains(control)
      ),
      existingRadiatorControlsFirst: (() => {
        const first = radiatorPanel.querySelector('.hl-radiator-controls').firstElementChild;
        return first && first.classList.contains('hl-radiator-group') &&
          first.querySelector('h5')?.textContent === 'Existing radiator' &&
          first.contains(document.getElementById('hl_lounge_existing_radiator_fields'));
      })()
    };
  });
  expect(metrics.sidebarWidth).toBeGreaterThanOrEqual(440);
  expect(metrics.mainMinWidth).toBe('0px');
  expect(metrics.outcomeWidth).toBeGreaterThanOrEqual(300);
  // The input column must stay wide enough for side-by-side fields without
  // squeezing the spreadsheet preview out of a usable width.
  const [inputColumn, previewColumn] = metrics.appColumns.split(' ').map(parseFloat);
  expect(inputColumn).toBeGreaterThanOrEqual(500);
  expect(previewColumn).toBeGreaterThanOrEqual(400);
  expect(metrics.radiatorPanelOutsideHeatLoss).toBe(true);
  expect(metrics.heatLossBeforeRadiatorPanel).toBe(true);
  expect(metrics.radiatorControlsTogether).toBe(true);
  expect(metrics.existingRadiatorControlsFirst).toBe(true);
});
