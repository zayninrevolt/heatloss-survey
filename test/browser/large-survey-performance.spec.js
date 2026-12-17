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
