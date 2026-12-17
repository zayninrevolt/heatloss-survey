(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SurveyPersistence = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CURRENT_SCHEMA_VERSION = 4;
  var CURRENT_CALC_METHOD_VERSION = 6;
  var STANDARD_ADJACENT_TEMPERATURES = ['10', '18', '21', '22', '23'];

  var CALC_METHOD_REVIEW =
    'Saved before the calculation fixes: ventilation for 1900 to 1949 properties, ' +
    'rooflight areas, heated-transfer allowances, external door U-values and external ' +
    'window U-values are now calculated differently. External doors and windows now use ' +
    'the RdSAP 10 Table 26 and Table 24 defaults; any older door, glazing or rooflight ' +
    'label has been remapped and may carry a different U-value. Recheck the room results ' +
    'and verify the observed glazing installation date before issuing this survey.';

  function plainObject(value) {
    return value && typeof value === 'object' && !Array.isArray(value);
  }

  function migrateLegacyFields(source) {
    var data = Object.assign({}, source);
    if (data.r_address && !data.site_address) data.site_address = data.r_address;
    if (!data.hl_radiator_temperature) {
      var oldTemperature = Number(data.hl_flow_temp || data.front_boiler_temp);
      if (Number.isFinite(oldTemperature) && oldTemperature > 0) {
        data.hl_radiator_temperature = String(Math.min(75, Math.max(45,
          Math.round(oldTemperature / 5) * 5)));
      }
    }
    Object.keys(data).forEach(function (key) {
      var match = key.match(/^hl_(.+)_window_type$/);
      if (match && data[key] === 'Double glazing') {
        data[key] = 'Older standard double glazing';
      }
      match = key.match(/^hl_(.+)_floor_type$/);
      if (match && data[key] === 'Uninsulated ground or exposed floor') {
        data[key] = 'Uninsulated solid ground floor';
      } else if (match && data[key] === 'Insulated ground floor') {
        data[key] = 'Insulated solid ground floor';
      }
      match = key.match(/^hl_(.+)_internal_wall_type$/);
      if (match) {
        var internalWalls = {
          'None': 'No internal wall included',
          'Single brick wall': 'Unheated space, single brick',
          'Stud and plasterboard': 'Unheated space, stud and plasterboard'
        };
        if (internalWalls[data[key]]) data[key] = internalWalls[data[key]];
      }
    });
    data._schemaVersion = 1;
    return data;
  }

  function roomLabel(roomKey) {
    return String(roomKey || '').split('_').map(function (part) {
      return part ? part.charAt(0).toUpperCase() + part.slice(1) : '';
    }).join(' ');
  }

  function numberedInternalWallType(value) {
    if (typeof value !== 'string') return value;
    if (value.indexOf('Unheated space, ') === 0) {
      return value.replace(/^Unheated space, /, 'Heated room, ');
    }
    return value;
  }

  function migrateNumberedInternalWalls(source, review) {
    var data = Object.assign({}, source);
    Object.keys(data).forEach(function (key) {
      var match = key.match(/^hl_(.+)_internal_wall_length$/);
      if (!match || !(Number(data[key]) > 0)) return;
      var roomKey = match[1];
      var countKey = 'hl_' + roomKey + '_internal_wall_count';
      var hasExplicitCount = data[countKey] != null &&
        String(data[countKey]).trim() !== '';
      if (hasExplicitCount) return;
      var segmentPrefix = 'hl_' + roomKey + '_internal_segment_';
      var hasNumberedLength = [1, 2, 3, 4].some(function (index) {
        return Number(data[segmentPrefix + index + '_length']) > 0;
      });
      if (hasNumberedLength) return;

      data['hl_' + roomKey + '_internal_wall_count'] = '1';
      data[segmentPrefix + '1_length'] = String(data[key]);
      var oldTemperature = data['hl_' + roomKey + '_internal_adjacent_temp'];
      if (oldTemperature != null && String(oldTemperature).trim() !== '') {
        data[segmentPrefix + '1_adjacent_temp'] = String(oldTemperature);
      }
      var typeKey = 'hl_' + roomKey + '_internal_wall_type';
      data[typeKey] = numberedInternalWallType(data[typeKey]);
      if (review) {
        review.push(roomLabel(roomKey) +
          ': legacy internal-wall total converted to Wall 1 for review.');
      }
    });

    Object.keys(data).forEach(function (key) {
      var match = key.match(/^hl_(.+)_internal_segment_(\d+)_adjacent_temp$/);
      if (!match) return;
      var value = String(data[key] == null ? '' : data[key]).trim();
      if (!value || STANDARD_ADJACENT_TEMPERATURES.includes(value)) return;
      data[key] = '';
      if (review) {
        review.push(roomLabel(match[1]) + ' Wall ' + match[2] + ' used ' + value +
          '°C, which is not a standard temperature; select 10, 18, 21, 22 or 23°C.');
      }
    });
    data._schemaVersion = 2;
    return data;
  }

  function updateCalculationMethod(data, review) {
    var stamped = Number(data._calcMethodVersion);
    if (stamped > CURRENT_CALC_METHOD_VERSION) {
      throw new Error('Saved survey uses a newer calculation method than this app supports.');
    }
    if (!Number.isFinite(stamped) || stamped < 3) {
      if (review) review.push(CALC_METHOD_REVIEW);
    }
    if (!Number.isFinite(stamped) || stamped < 4) {
      if (review) review.push('Emitter manufacturer data updated: Myson Kickspace model ratings and dimensions are corrected; fan-convector outputs use published ΔT30/50 tables instead of a fitted exponent. Low-temperature radiator corrections are also extended. Recorded sizes and temperatures are retained. Recheck emitter adequacy and the boiler range-rate recommendation before issuing this survey.');
    }
    if (!Number.isFinite(stamped) || stamped < 5) Object.keys(data).forEach(function (key) {
      var match = key.match(/^hl_(.+)_wall_preset$/);
      if (match && !/_internal_wall_preset$/.test(key) && data['hl_' + match[1] + '_wall_type'] == null && data[key]) {
        data['hl_' + match[1] + '_wall_type'] = data[key];
      }
    });
    if ((!Number.isFinite(stamped) || stamped < 5) && Object.keys(data).some(function (key) {
      return (key === 'hl_default_wall' || /^hl_.+_wall_type$/.test(key) && !/_internal_wall_type$/.test(key)) && data[key];
    })) {
      if (review) review.push('External-wall catalogue audited: review the recorded wall constructions and their source/age/thickness assumptions. Old wall labels are retained, not silently substituted. Retired or unrecognised selections cannot be used for radiator sizing until a sourced wall or known whole-wall U-value is selected. Recheck room heat losses before issuing this survey.');
    }
    if (review && (!Number.isFinite(stamped) || stamped < 6)) {
      var keys = Object.keys(data);
      if (keys.some(function (key) {
        return /^hl_.+_(floor_type|interstorey_floor_remainder)$/.test(key) && data[key] === 'Uninsulated exposed floor';
      })) review.push('Recheck uninsulated exposed floors. Age bands A to G now use U 1.20 instead of 0.70. Verify other ages separately.');
      if (keys.some(function (key) {
        return /^hl_.+_rooflight_type$/.test(key) && data[key] === 'Single-glazed roof window';
      })) review.push('Recheck room totals and radiator sizes: a single-glazed roof window (U 5.30) no longer blocks calculation.');
      if (keys.some(function (key) {
        var room = key.match(/^rad_(.+)_outside$/);
        return room && String(data[key]) === '0' && Number(data['hl_' + room[1] + '_external_wall_length']) > 0;
      })) review.push('Review the outside wall count and measured length before sizing. Conflicting measurements have been retained.');
      var doorU = Number(data.hl_internal_door_known_u);
      if (data.hl_internal_door_type === 'Known manufacturer/design U-value' && !(doorU >= 0.05 && doorU <= 5) &&
          keys.some(function (key) { return /^hl_.+_internal_door_count$/.test(key) && Number(data[key]) > 0; })) {
        review.push('Check the recorded internal door U-value against manufacturer data before sizing.');
      }
    }

    data._calcMethodVersion = CURRENT_CALC_METHOD_VERSION;
  }

  function migrateCalculationMethod(source, review) {
    var data = Object.assign({}, source);
    updateCalculationMethod(data, review);
    data._schemaVersion = 3;
    return data;
  }

  // Schema-only upgrade. Preserve the legacy calculation version and every old
  // room input. No smaller-footprint area, room pairing or insulation is invented.
  function migrateSharedInterfaces(source, review) {
    var data = Object.assign({}, source);
    var heated = Object.keys(data).some(function(key) {
      return (/^hl_.+_floor_type$/.test(key) && data[key] === 'Heated room below') ||
        (/^hl_.+_loft_type$/.test(key) && data[key] === 'Heated room above');
    });
    if (heated && !data.hl_interstorey_interfaces) {
      data.hl_interstorey_interfaces = '[]';
      if (review) review.push('Shared interfaces now need the measured area, insulation and adjoining room. Previous implicit assumptions are unresolved; legacy boiler figures are unchanged.');
    }
    data._schemaVersion = 4;
    return data;
  }

  var migrations = {
    0: migrateLegacyFields,
    1: migrateNumberedInternalWalls,
    2: migrateCalculationMethod,
    3: migrateSharedInterfaces
  };

  function migrateSurvey(source, review) {
    if (!plainObject(source)) throw new TypeError('Survey data must be an object.');
    var data = Object.assign({}, source);
    var version = Number(data._schemaVersion) || 0;
    if (version > CURRENT_SCHEMA_VERSION) {
      throw new Error('This survey was created by a newer app version.');
    }
    while (version < CURRENT_SCHEMA_VERSION) {
      if (typeof migrations[version] !== 'function') {
        throw new Error('No migration is available for survey schema ' + version + '.');
      }
      data = migrations[version](data, review);
      version = Number(data._schemaVersion);
    }
    // A calculation-data revision is independent of the saved-data schema.
    // Current-schema surveys also need the review, not just schema migrations.
    updateCalculationMethod(data, review);
    return data;
  }

  function encode(data) {
    return JSON.stringify({
      schemaVersion: CURRENT_SCHEMA_VERSION,
      data: migrateSurvey(data)
    });
  }

  function decodeWithReport(serialized) {
    if (!serialized) return { data: {}, review: [], migrated: [] };
    var parsed = typeof serialized === 'string' ? JSON.parse(serialized) : serialized;
    if (!plainObject(parsed)) throw new TypeError('Saved survey must be an object.');
    var source = parsed;
    if (plainObject(parsed.data) && parsed.schemaVersion != null) {
      if (Number(parsed.schemaVersion) > CURRENT_SCHEMA_VERSION) {
        throw new Error('Saved survey schema is newer than this app supports.');
      }
      source = Object.assign({}, parsed.data);
      if (source._schemaVersion == null) {
        source._schemaVersion = Number(parsed.schemaVersion) || 0;
      }
    }
    var migrated = [];
    if (source.r_address && !source.site_address) migrated.push('address');
    if (!source.hl_radiator_temperature &&
        Number(source.hl_flow_temp || source.front_boiler_temp) > 0) {
      migrated.push('radiator temperature');
    }
    var review = [];
    return {
      data: migrateSurvey(source, review),
      review: review,
      migrated: migrated
    };
  }

  function decode(serialized) {
    return decodeWithReport(serialized).data;
  }

  return {
    CURRENT_SCHEMA_VERSION: CURRENT_SCHEMA_VERSION,
    CURRENT_CALC_METHOD_VERSION: CURRENT_CALC_METHOD_VERSION,
    decode: decode,
    decodeWithReport: decodeWithReport,
    encode: encode,
    migrateSurvey: migrateSurvey
  };
});
