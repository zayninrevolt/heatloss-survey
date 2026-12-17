const { test, expect } = require('@playwright/test');

// Use the real survey restore path so tests also exercise custom rooms and hidden editors.
async function survey(page, count) {
  await page.goto('/index.html');
  await page.locator('#radsTab').click();
  const actual = await page.evaluate(n => {
    const extra = Array.from({ length: Math.max(0, n - 11) }, (_, i) => 'Study ' + (i + 1));
    const keys = heatLossResultsV60.rooms.map(r => r.key).concat(extra.map(name => roomKeyFromName(name)));
    const data = { ...getData(), _customRooms: extra, r_ceiling: '2.4', hl_property_age_band: 'C',
      hl_outdoor_temp: '-3', hl_ground_temp: '10', hl_radiator_temperature: '55', hl_bridge_method: 'Percentage' };
    for (const key of keys.slice(0, n)) {
      const rad = { len: 4, wid: 3, outside: 2, outcome: 'Assess existing radiator', ex_size: '600(h) x 1000(w) K2' };
      const room = {
        indoor_temp: 21, external_wall_length: 7, wall_type: 'Brick, filled cavity, brick + plaster (50mm mineral wool)',
        window_type: 'Double or triple glazed window, 2002 to 2021', window_count: 1, window_1_length: 2,
        window_1_width: 1.2, door_type: 'No external door', door_count: 0, floor_type: 'Insulated solid ground floor',
        loft_type: 'Plasterboard with 200mm insulation', ventilation_mode: 'Automatic',
        ventilation_device: 'No additional vent or flue', internal_wall_count: 2, internal_wall_count_mode: 'manual',
        internal_wall_type: 'Heated room, stud and plasterboard', internal_segment_1_length: 4,
        internal_segment_1_adjacent_temp: 18, internal_segment_2_length: 3, internal_segment_2_adjacent_temp: 18,
        internal_door_count: 1
      };
      for (const [name, value] of Object.entries(rad)) data[`rad_${key}_${name}`] = String(value);
      for (const [name, value] of Object.entries(room)) data[`hl_${key}_${name}`] = String(value);
    }
    setData(data);
    selectRadiatorRoomV60('lounge');
    return heatLossResultsV60.includedRooms.length;
  }, count);
  expect(actual).toBe(count);
}

async function observeWork(page) {
  await page.evaluate(() => {
    SurveyPerformance.resetStats();
    window.work = { calls: 0, writes: {} };
    const compute = HeatLossCalculations.computeHeatLossValues;
    HeatLossCalculations.computeHeatLossValues = function (...args) {
      work.calls++;
      return compute.apply(this, args);
    };
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      work.writes[key] = (work.writes[key] || 0) + 1;
      return set.call(this, key, value);
    };
  });
}

test('ordinary edits leave room storage alone but reordering still persists', async ({ page }) => {
  await survey(page, 15);
  await observeWork(page);
  await page.locator('#hl_lounge_floor_type').selectOption('Uninsulated solid ground floor');
  const writes = await page.evaluate(() => work.writes);
  for (const key of ['surveyHiddenRoomsV50', 'surveyRoomOrderV50', 'surveyHiddenRoomDataV63']) {
    expect(writes[key] || 0, key).toBe(0);
  }
  const order = await page.evaluate(() => {
    const before = JSON.parse(localStorage.surveyRoomOrderV50);
    moveRoomV50(before[0], 1);
    return [before, JSON.parse(localStorage.surveyRoomOrderV50)];
  });
  const [a, b, ...rest] = order[0];
  expect(order[1]).toEqual([b, a, ...rest]);
});

for (const n of [1, 5, 10, 15, 20, 30]) {
  test(`one update per material change with ${n} rooms`, async ({ page }) => {
    await survey(page, n);
    const before = await page.evaluate(() => heatLossResultsV60.totalWatts);
    await observeWork(page);
    await page.locator('#hl_lounge_floor_type').selectOption('Uninsulated solid ground floor');
    const state = await page.evaluate(() => ({
      ...work, ...SurveyPerformance.getStats(), count: heatLossResultsV60.includedRooms.length,
      editors: heatLossResultsV60.rooms.length, watts: heatLossResultsV60.totalWatts,
      saved: JSON.parse(localStorage.heatLossDataV60).data.hl_lounge_floor_type
    }));
    expect(state.count).toBe(n);
    expect(state.watts).toBeGreaterThan(before);
    expect(state.saved).toBe('Uninsulated solid ground floor');
    expect(state.calls).toBe(state.editors);
    expect(state.renders).toBe(1);
    expect(state.writes.heatLossDataV60).toBe(1);
    expect(state.writes.surveyWebData).toBe(1);
  });
}

test('heat-loss typing reaches the draft and active saved job before blur or timers', async ({ page }) => {
  await survey(page, 15);
  await page.waitForFunction(() => !window._surveyRestoreInProgressV77 && !window._sigRestoreInProgressV57);
  const result = await page.evaluate(() => {
    document.getElementById('site_address').value = 'Synthetic crash recovery';
    document.getElementById('r_job').value = 'TEST-15';
    update();
    saveSurveyAsNewV76();
    const id = window._activeSurveyIdV57;
    const key = 'hl_lounge_window_1_width';
    const width = document.getElementById(key);
    const original = localStorage.getItem('surveyDataV57_' + id);
    width.focus();
    width.value = '1.7';
    width.dispatchEvent(new Event('input', { bubbles: true }));
    // Read in the same task: an abrupt tab crash cannot run a timer or pagehide.
    return {
      focused: document.activeElement === width,
      before: JSON.parse(original)[key],
      heat: JSON.parse(localStorage.heatLossDataV60).data[key],
      draft: JSON.parse(localStorage.surveyWebData)[key],
      named: JSON.parse(localStorage.getItem('surveyDataV57_' + id))[key],
      recovery: localStorage.getItem('surveyRecoveryV77_' + id) === original
    };
  });
  expect(result).toEqual({ focused: true, before: '1.2', heat: '1.7', draft: '1.7', named: '1.7', recovery: true });
});

test('first click after editing a window opens the floor menu without repeated updates', async ({ page }) => {
  await survey(page, 15);
  const width = page.locator('#hl_lounge_window_1_width');
  const floor = page.locator('#hl_lounge_floor_type');
  await width.fill('1.3');
  await observeWork(page);
  // Count the click itself, not a scheduled typing preview while scrolling.
  await page.evaluate(() => document.addEventListener('mousedown', () => {
    SurveyPerformance.resetStats();
    work.calls = 0;
  }, { once: true, capture: true }));
  await floor.click();
  await expect(floor).toBeFocused();
  const state = await page.evaluate(() => ({
    ...work, ...SurveyPerformance.getStats(), open: document.activeElement.matches(':open'),
    saved: JSON.parse(localStorage.heatLossDataV60).data.hl_lounge_window_1_width
  }));
  await page.keyboard.press('Escape');
  expect(state.open).toBe(true);
  expect(state.saved).toBe('1.3');
  expect(state.calls).toBeLessThanOrEqual(15);
  expect(state.renders).toBeLessThanOrEqual(1);
});

test('radiator dropdowns commit linked values before one calculation', async ({ page }) => {
  await survey(page, 15);
  await observeWork(page);
  for (const [id, value] of [['rad_lounge_ex_quantity', '2'], ['rad_lounge_ex_size', ''],
    ['hl_radiator_temperature', '75']]) {
    const state = await page.evaluate(([id, value]) => {
      work.calls = 0;
      work.writes = {};
      const field = document.getElementById(id);
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
      const data = JSON.parse(localStorage.heatLossDataV60).data;
      return { calls: work.calls, saved: data[id], quantity: data.hl_lounge_rad_quantity,
        temperature: document.getElementById('front_boiler_temp').value, saves: work.writes.heatLossDataV60 };
    }, [id, value]);
    expect(state.saved, id).toBe(value);
    expect(state.quantity).toBe('2');
    if (id === 'hl_radiator_temperature') expect(state.temperature).toBe('75');
    expect(state.calls, id).toBe(15);
    expect(state.saves, id).toBe(1);
  }
});

test('unchanged rooms retain their results and replacement menus, but shared edits refresh them', async ({ page }) => {
  await survey(page, 15);
  await page.evaluate(() => {
    const choices = document.getElementById('rad_kitchen_new_size');
    const result = document.getElementById('hl_kitchen_result');
    window.kitchenSnapshot = { first: choices.options[1], text: choices.textContent, result: result.firstElementChild };
  });
  const kitchen = () => page.evaluate(() => {
    const choices = document.getElementById('rad_kitchen_new_size');
    const result = document.getElementById('hl_kitchen_result');
    return {
      sameOption: !!choices.options[1] && choices.options[1] === kitchenSnapshot.first,
      sameResult: !!result.firstElementChild && result.firstElementChild === kitchenSnapshot.result,
      sameText: choices.textContent === kitchenSnapshot.text
    };
  });
  const lounge = page.locator('#hl_lounge_result');
  const original = await lounge.textContent();
  await page.locator('#hl_lounge_floor_type').selectOption('Uninsulated solid ground floor');
  expect(await lounge.textContent()).not.toBe(original);
  expect(await kitchen()).toEqual({ sameOption: true, sameResult: true, sameText: true });
  await page.evaluate(() => {
    const design = document.getElementById('hl_radiator_temperature');
    design.value = '75';
    design.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect((await kitchen()).sameText).toBe(false);
});

test('existing radiator lists survive unrelated changes and refresh at new temperatures', async ({ page }) => {
  await survey(page, 15);
  await page.evaluate(() => {
    window.firstOptions = ['rad_lounge_ex_size', 'rad_kitchen_ex_size', 'rad_kitchen_ex_size_2']
      .map(id => document.getElementById(id).options[1]);
  });
  const read = () => page.evaluate(() => ['rad_lounge_ex_size', 'rad_kitchen_ex_size', 'rad_kitchen_ex_size_2']
    .map((id, i) => {
      const field = document.getElementById(id);
      const model = Array.from(field.options).find(o => o.value === '600(h) x 1000(w) K2');
      return { same: field.options[1] === firstOptions[i], value: field.value, watts: model.dataset.watts };
    }));
  const before = await read();
  expect(before[0].value).toBe('600(h) x 1000(w) K2');
  await page.locator('#hl_lounge_floor_type').selectOption('Uninsulated solid ground floor');
  expect(await read()).toEqual(before);
  await page.locator('#hl_lounge_indoor_temp').selectOption('18');
  const changed = await read();
  expect(changed[0].watts).not.toBe(before[0].watts);
  expect(changed[0].value).toBe(before[0].value);
  expect(changed.slice(1)).toEqual(before.slice(1));
  await page.evaluate(() => {
    const field = document.getElementById('hl_radiator_temperature');
    field.value = '75';
    field.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const hotter = await read();
  hotter.forEach((option, i) => expect(Number(option.watts)).toBeGreaterThan(Number(changed[i].watts)));
});
