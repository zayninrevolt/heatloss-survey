/* Combined radiator survey and room heat-loss calculator. */
(function () {
  var STORAGE_KEY = 'heatLossDataV60';
  var pendingReviewNotes = [];
  var NO_NEW_RADIATOR_SELECTION = 'No new radiator selected';
  var CUSTOM_EXISTING_RADIATOR_SELECTION = 'Custom radiator or towel rail';
  var persistenceReady = false;
  var postcodeLookupTimer = null;
  var postcodeLookupInProgress = false;
  var postcodeLookupActivePostcode = '';
  var RADIATOR_OUTCOMES = [
    { label: 'Size a new radiator', value: 'New radiator required' },
    { label: 'Assess the existing radiator', value: 'Assess existing radiator' },
    { label: 'Customer refused radiator work', value: 'Customer refused' }
  ];
  var DESIGN_STATIONS = [
    { location: 'Belfast', station: 'Aldergrove', latitude: 54.6575, longitude: -6.2158, temperature: -3.2, altitude: 63 },
    { location: 'Birmingham', station: 'Coleshill', latitude: 52.4800, longitude: -1.6890, temperature: -5.1, altitude: 96 },
    { location: 'Cardiff', station: 'St Athan', latitude: 51.4050, longitude: -3.4400, temperature: -3.1, altitude: 49 },
    { location: 'Edinburgh', station: 'Gogarbank', latitude: 55.9290, longitude: -3.3430, temperature: -5.4, altitude: 57 },
    { location: 'Glasgow', station: 'Bishopton', latitude: 55.9070, longitude: -4.5330, temperature: -5.6, altitude: 59 },
    { location: 'Leeds', station: 'Church Fenton', latitude: 53.8340, longitude: -1.1950, temperature: -3.3, altitude: 8 },
    { location: 'London', station: 'Heathrow', latitude: 51.4790, longitude: -0.4490, temperature: -3.0, altitude: 25 },
    { location: 'Manchester', station: 'Woodford', latitude: 53.3380, longitude: -2.1490, temperature: -4.5, altitude: 88 },
    { location: 'Newcastle', station: 'Albemarle', latitude: 55.0190, longitude: -1.8800, temperature: -3.7, altitude: 142 },
    { location: 'Norwich', station: 'Marham', latitude: 52.6510, longitude: 0.5690, temperature: -4.6, altitude: 21 },
    { location: 'Nottingham', station: 'Watnall', latitude: 53.0050, longitude: -1.2500, temperature: -3.9, altitude: 117 },
    { location: 'Plymouth', station: 'Mountbatten', latitude: 50.3540, longitude: -4.1210, temperature: -1.5, altitude: 50 },
    { location: 'Southampton', station: 'Hurn', latitude: 50.7790, longitude: -1.8350, temperature: -4.8, altitude: 10 },
    { location: 'Swindon', station: 'Brize Norton', latitude: 51.7580, longitude: -1.5760, temperature: -4.6, altitude: 82 }
  ];
  var GROUND_TEMPERATURE_STATIONS = [
    { region: 'Borders', station: 'Boulmer', latitude: 55.42085, longitude: -1.60126, temperature: 9.0 },
    { region: 'East Pennines', station: 'Finningley', latitude: 53.4747, longitude: -0.9946, temperature: 10.0 },
    { region: 'East Scotland', station: 'Leuchars', latitude: 56.37734, longitude: -2.8620, temperature: 8.8 },
    { region: 'East Anglia', station: 'Honington', latitude: 52.3426, longitude: 0.7729, temperature: 10.1 },
    { region: 'Midlands', station: 'Elmdon', latitude: 52.4539, longitude: -1.7480, temperature: 9.8 },
    { region: 'North East England', station: 'Leeming', latitude: 54.29698, longitude: -1.53301, temperature: 9.4 },
    { region: 'North East Scotland', station: 'Dyce', latitude: 57.20486, longitude: -2.20531, temperature: 8.5 },
    { region: 'North West England', station: 'Carlisle', latitude: 54.93428, longitude: -2.96364, temperature: 9.4 },
    { region: 'North West Scotland', station: 'Stornoway', latitude: 58.21345, longitude: -6.31882, temperature: 8.6 },
    { region: 'Northern Ireland', station: 'Aldergrove', latitude: 54.66365, longitude: -6.22534, temperature: 9.4 },
    { region: 'Severn Valley', station: 'Filton', latitude: 51.5194, longitude: -2.5908, temperature: 10.6 },
    { region: 'South East England', station: 'Gatwick', latitude: 51.1481, longitude: -0.1903, temperature: 10.2 },
    { region: 'South West England', station: 'Plymouth', latitude: 50.35493, longitude: -4.12097, temperature: 11.0 },
    { region: 'Southern England', station: 'Hurn', latitude: 50.77946, longitude: -1.83622, temperature: 10.4 },
    { region: 'Thames Valley', station: 'Heathrow', latitude: 51.47922, longitude: -0.45061, temperature: 11.3 },
    { region: 'Wales', station: 'Aberporth', latitude: 52.13951, longitude: -4.57110, temperature: 9.9 },
    { region: 'West Pennines', station: 'Ringway', latitude: 53.3537, longitude: -2.2749, temperature: 10.0 },
    { region: 'West Scotland', station: 'Abbotsinch', latitude: 55.8719, longitude: -4.4331, temperature: 9.1 },
    { region: 'Channel Islands', station: 'St Helier', latitude: 49.1860, longitude: -2.1070, temperature: 12.4 }
  ];
  var STELRAD_ELITE_WATTS_PER_METRE_600 = {
    K1: 1000, 'P+': 1409, K2: 1778, K3: 2514
  };
  var STELRAD_STANDARD_WIDTHS = [
    400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1400, 1600,
    1800, 2000, 2200, 2400, 2600, 2800, 3000
  ];
  var STELRAD_300_WIDTHS = [500, 1000, 1500, 2000, 2500, 3000];
  var STELRAD_P_PLUS_300_WIDTHS = [500, 1000, 1500, 2000, 2500];
  var STELRAD_P_PLUS_450_600_WIDTHS = [
    400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1400, 1600,
    1800, 2000
  ];
  var STELRAD_P_PLUS_700_WIDTHS = [
    400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1400, 1600,
    1800
  ];
  var STELRAD_ELITE_MODELS = [
    { type: 'K1', height: 300, wattsPerMetre: 517, widths: STELRAD_300_WIDTHS },
    { type: 'K1', height: 450, wattsPerMetre: 768, widths: STELRAD_STANDARD_WIDTHS },
    { type: 'K1', height: 600, wattsPerMetre: 1000, widths: STELRAD_STANDARD_WIDTHS },
    { type: 'K1', height: 700, wattsPerMetre: 1142, widths: STELRAD_STANDARD_WIDTHS },
    { type: 'P+', height: 300, wattsPerMetre: 776, widths: STELRAD_P_PLUS_300_WIDTHS },
    { type: 'P+', height: 450, wattsPerMetre: 1106, widths: STELRAD_P_PLUS_450_600_WIDTHS },
    { type: 'P+', height: 600, wattsPerMetre: 1409, widths: STELRAD_P_PLUS_450_600_WIDTHS },
    { type: 'P+', height: 700, wattsPerMetre: 1597, widths: STELRAD_P_PLUS_700_WIDTHS },
    { type: 'K2', height: 300, wattsPerMetre: 1012, widths: STELRAD_300_WIDTHS },
    { type: 'K2', height: 450, wattsPerMetre: 1409, widths: STELRAD_STANDARD_WIDTHS },
    { type: 'K2', height: 600, wattsPerMetre: 1778, widths: STELRAD_STANDARD_WIDTHS },
    { type: 'K2', height: 700, wattsPerMetre: 2011, widths: STELRAD_STANDARD_WIDTHS },
    { type: 'K3', height: 300, wattsPerMetre: 1418, widths: [1000, 2000] },
    { type: 'K3', height: 500, wattsPerMetre: 2169, widths: [600, 700, 800, 900, 1000, 1100, 1200, 1400, 1600, 1800, 2000, 2400] },
    { type: 'K3', height: 600, wattsPerMetre: 2514, widths: [400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1400, 1600, 1800, 2000, 2400] },
    { type: 'K3', height: 700, wattsPerMetre: 2841, widths: [500, 600, 700, 800, 900, 1000, 1100, 1200, 1400, 1600, 1800, 2000] }
  ];
  var MYSON_FAN_CONVECTOR_MODELS = window.MysonFanConvectors.models;
  var STELRAD_CORRECTION_FACTORS = {
    20: 0.302, 21: 0.322, 22: 0.342, 23: 0.363, 24: 0.383,
    25: 0.404, 26: 0.426, 27: 0.447, 28: 0.469, 29: 0.491,
    30: 0.513, 31: 0.535, 32: 0.558, 33: 0.581, 34: 0.604,
    35: 0.627, 36: 0.651, 37: 0.675, 38: 0.699, 39: 0.723,
    40: 0.747, 41: 0.7714, 42: 0.796, 43: 0.821, 44: 0.846,
    45: 0.871, 46: 0.897, 47: 0.922, 48: 0.948, 49: 0.974,
    50: 1, 51: 1.026, 52: 1.052, 53: 1.079, 54: 1.105,
    55: 1.132, 56: 1.159, 57: 1.186, 58: 1.213, 59: 1.241,
    60: 1.268, 61: 1.296, 62: 1.324, 63: 1.352, 64: 1.38,
    65: 1.408
  };
  var BRICK_CAVITY_HELP = 'Brick/brick examples: U 1.49 unfilled; U 0.52 with 50mm mineral wool (conductivity 0.035 W/mK). Assumes 115mm brick leaves and 13mm plaster. Source: Open University, Energy in buildings, Activity 7. Use only where the recorded build-up matches.';
  var BRICK_CAVITY_NOTES = {
    'Brick, unfilled cavity, brick + plaster': 'Open University, Energy in buildings, Activity 7(a), Table 7: 115mm brick leaves and 13mm plaster, unfilled cavity example.',
    'Brick, filled cavity, brick + plaster (50mm mineral wool)': 'Open University, Energy in buildings, Activity 7(b), Table 8: 115mm brick leaves and 13mm plaster, 50mm mineral wool, conductivity 0.035 W/mK. Confirm the fill and cavity width.'
  };
  var VALUES = {
    externalWall: window.WallPresets.entries.reduce(function (map, entry) {
      map[entry.label] = entry.u;
      return map;
    }, {}),
    internalWall: {
      'No internal wall included': 0,
      'Heated room, aerated block': 0.82,
      'Heated room, breeze block': 2.76,
      'Heated room, single brick': 2.05,
      'Heated room, stud and plasterboard': 1.76,
      'Unheated space, aerated block': 0.82,
      'Unheated space, breeze block': 2.76,
      'Unheated space, single brick': 2.05,
      'Unheated space, stud and plasterboard': 1.76
    },
    internalDoor: {
      // The MCS/CIBSE lookup below only specifies solid-timber leaves. Zayn's
      // normal surveyed door is a lightweight plywood-faced hollow-core flush
      // leaf, so use the 2.0 W/m²K internal-doorset manufacturer benchmark as
      // the explicit survey default rather than mislabelling it as solid wood.
      'Plywood-faced hollow-core internal door, survey default': 2.0,
      // CIBSE DHDG 2026 Table 2-42 whole-door values, separate from external doors.
      'Solid wood internal door': 3.0,
      'Internal door, 25% single glazing': 3.5,
      'Internal door, 50% single glazing': 3.9,
      'Internal door, 75% single glazing': 4.4,
      'Internal door, 25% double glazing': 3.0,
      'Internal door, 50% double glazing': 2.9,
      'Internal door, 75% double glazing': 2.9,
      'Known manufacturer/design U-value': 0
    },
    window: {
      // RdSAP 10 Table 24 default whole-window U-values, including the frame.
      // They are NOT manufacturer/product U-values: documentary evidence is
      // required to use an actual U-value. Pre-regulation dates are England/
      // Wales before 2002, Scotland before 2003 and Northern Ireland before 2006.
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
    },
    rooflight: {
      // RdSAP 10 Table 24 roof-window column, assumed 45 degree pitch with
      // a PVC or wooden frame. Keep this separate from vertical windows.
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
    },
    door: {
      // RdSAP 10 Table 26 default U-values for a door opening outside. A door
      // only counts as insulated with documentary evidence of its U-value. A
      // door with 60% or more glazing is recorded as a window instead.
      'No external door': 0,
      'External door, age bands A to J': 3.0,
      'External door, age band K': 2.0,
      'External door, age band L (England, Wales or NI)': 1.8,
      'External door, age band L (Scotland)': 1.6,
      'External door, age band M': 1.4,
      'Door to unheated corridor or stairwell': 1.4
    },
    floor: {
      'Heated room below': 0,
      'Uninsulated solid ground floor': 0.7,
      'Uninsulated solid ground floor, DHDG example': 0.85,
      'Insulated solid ground floor': 0.25,
      'Suspended timber ground floor, uninsulated': 1.2,
      'Suspended timber ground floor, 50mm insulation': 0.5,
      'Suspended timber ground floor, 100mm insulation': 0.3,
      'Suspended timber ground floor, 150mm insulation': 0.22,
      'Floor above unheated cellar or garage': 0.7,
      'Floor above partially heated premises': 0.7,
      'Uninsulated exposed floor': 0.7,
      'Insulated exposed floor': 0.25
    },
    loft: {
      'Heated room above': 0,
      // Party ceilings: MCS published defaults derived from CIBSE DHDG 2026
      // Table 2-45. Use the adjacent dwelling temperature, never outdoor delta-T.
      'Solid concrete ceiling to another flat, uninsulated': 1.82,
      'Solid concrete ceiling to another flat, 100mm insulation': 0.57,
      'Plasterboard, no loft insulation': 2.3,
      'Plasterboard with 50mm insulation': 0.68,
      'Plasterboard with 100mm insulation': 0.4,
      'Plasterboard with 200mm insulation': 0.21,
      'Plasterboard with 270mm insulation': 0.16,
      'Plasterboard with 300mm insulation': 0.14,
      'Flat roof, uninsulated': 2.3,
      'Flat roof, 200mm insulation, DHDG example': 0.17,
      'Flat roof, insulated': 0.25,
      'Sloping roof or room-in-roof, uninsulated': 2.3,
      'Sloping roof or room-in-roof, 100mm insulation': 0.4,
      'Sloping roof or room-in-roof, 150mm insulation': 0.25,
      'Sloping roof or room-in-roof, 200mm insulation': 0.18
    },
    airChange: {
      'Standard room': 0.5,
      'Draughty room': 1.0,
      'Very draughty room': 1.5
    },
    ventilationDevice: {
      'No additional vent or flue': 0,
      'Intermittent extract fan': 10,
      'Passive wall or window vent': 10,
      'Closed fireplace or chimney': 10,
      'Blocked chimney': 20,
      'Solid-fuel chimney': 20,
      'Other heater flue': 35,
      'Other open flue (vertical duct)': 20,
      'Flueless gas fire': 40,
      'Open chimney': 80
    }
  };

  var PROPERTY_AGE_BANDS = [
    { label: 'Unknown', value: 'Unknown' },
    { label: 'A, before 1900', value: 'A' },
    { label: 'B, 1900 to 1929', value: 'B' },
    { label: 'C, 1930 to 1949', value: 'C' },
    { label: 'D, 1950 to 1966', value: 'D' },
    { label: 'E, 1967 to 1975', value: 'E' },
    { label: 'F, 1976 to 1982', value: 'F' },
    { label: 'G, 1983 to 1990', value: 'G' },
    { label: 'H, 1991 to 1995', value: 'H' },
    { label: 'I, 1996 to 2002', value: 'I' },
    { label: 'J, 2003 to 2006', value: 'J' },
    { label: 'K, 2007 to 2011', value: 'K' },
    { label: 'L, 2012 to 2022', value: 'L' },
    { label: 'M, 2023 onwards', value: 'M' }
  ];
  var STANDARD_INTERNAL_DOOR_WIDTH_METRES = 0.762;
  var STANDARD_INTERNAL_DOOR_HEIGHT_METRES = 1.981;
  var STANDARD_INTERNAL_DOOR_AREA = STANDARD_INTERNAL_DOOR_WIDTH_METRES *
    STANDARD_INTERNAL_DOOR_HEIGHT_METRES;
  var DHDG_ADJACENT_TEMPERATURES = [
    { label: '10°C, unheated space or party wall', value: '10' },
    { label: '18°C, functional room', value: '18' },
    { label: '21°C, living space', value: '21' },
    { label: '22°C, bathroom or shower room', value: '22' },
    { label: '23°C, vulnerable-person living temperature', value: '23' }
  ];
  var ADJACENT_SPACES = [
    { label: 'Use standard unheated-space assumption', value: 'Standard' },
    { label: 'Attached garage', value: 'Attached garage' },
    { label: 'Built-in garage', value: 'Built-in garage' },
    { label: 'Unheated cellar or basement', value: 'Unheated cellar or basement' },
    { label: 'Internal cupboard', value: 'Internal cupboard' },
    { label: 'Communal corridor or stairwell', value: 'Communal corridor or stairwell' },
    { label: 'Unheated conservatory', value: 'Unheated conservatory' },
    { label: 'Roof void', value: 'Roof void' },
    { label: 'Neighbouring dwelling', value: 'Neighbouring dwelling' },
    { label: 'Outside air', value: 'Outside air' }
  ];
  var ADJACENT_SPACE_FACTORS = {
    'Standard': 0.5,
    'Attached garage': 0.7,
    'Built-in garage': 0.5,
    'Unheated cellar or basement': 0.5,
    'Internal cupboard': 0.25,
    'Communal corridor or stairwell': 0.5,
    'Unheated conservatory': 0.8,
    'Roof void': 1,
    'Neighbouring dwelling': 0,
    'Outside air': 1
  };
  var THERMAL_BRIDGE_FACTORS = { A: 0.15, B: 0.15, C: 0.15, D: 0.15, E: 0.15, F: 0.15, G: 0.15, H: 0.15, I: 0.15, J: 0.11, K: 0.08, L: 0.08, M: 0.08, Unknown: 0.15 };

  var VENTILATION_SYSTEMS = [
    { label: 'Natural ventilation', value: 'Natural ventilation' },
    { label: 'Mechanical extract ventilation (MEV)', value: 'Mechanical extract ventilation (MEV)' },
    { label: 'Mechanical ventilation (MV)', value: 'Mechanical ventilation (MV)' },
    { label: 'Mechanical ventilation with heat recovery (MVHR)', value: 'Mechanical ventilation with heat recovery (MVHR)' },
    { label: 'Positive input ventilation (PIV)', value: 'Positive input ventilation (PIV)' }
  ];
  var AIR_CHANGE_MODES = [
    { label: 'Automatic, MCS/CIBSE room and age minimum', value: 'Automatic' },
    { label: 'Manual override', value: 'Manual override' }
  ];
  var RADIATOR_CONNECTIONS = [
    { label: 'BBOE, 4% lower emitter output', value: 'BBOE' },
    { label: 'TBOE, recommended reference connection', value: 'TBOE' }
  ];
  var VENTILATION_AGE_CATEGORIES = [
    { label: 'Use property age band', value: '' },
    { label: 'Pre-2000: 1.5 ACH baseline', value: 'pre-2000' },
    { label: '2000 to 2006: 1.0 ACH baseline', value: '2000-2006' },
    { label: '2006 onwards: 0.5 ACH baseline', value: '2006+' }
  ];
  var REHEAT_FACTORS = [
    { label: 'No intermittent-heating allowance', value: '1' },
    { label: 'Setback up to 8 hours: +10%', value: '1.1' },
    { label: 'Setback 8 to 11 hours: +15%', value: '1.15' },
    { label: 'Setback over 11 hours: +20%', value: '1.2' }
  ];
  var CEILING_FACTORS = [
    { label: 'Ceiling up to 2.4m: no allowance', value: '1' },
    { label: 'Ceiling up to 3.0m: +2%', value: '1.02' },
    { label: 'Ceiling up to 4.0m: +5%', value: '1.05' },
    { label: 'Ceiling above 4.0m: +8%', value: '1.08' }
  ];
  var RADIATOR_INSTALLATION_FACTORS = [
    { label: 'Standard wall-mounted, unobstructed', value: '1' },
    { label: 'Shelf above radiator: -5%', value: '0.95' },
    { label: 'Enclosed cabinet with top grille: -20%', value: '0.8' },
    { label: 'Enclosed cabinet with front grille: -30%', value: '0.7' }
  ];
  var RADIATOR_FINISH_FACTORS = [
    { label: 'Factory, oil or water-based finish', value: '1' },
    { label: 'Metallic paint: -15%', value: '0.85' }
  ];

  var HEAT_LOSS_SUFFIXES = [
    'indoor_temp',
    'external_wall_length',
    'wall_type',
    'wall_known_u',
    'wall_known_u_source',
    'alternative_wall_length',
    'alternative_wall_type',
    'alternative_wall_known_u',
    'alternative_wall_known_u_source',
    'internal_wall_length',
    'internal_wall_count',
    'internal_wall_count_mode',
    'internal_wall_type',
    'internal_door_count',
    'internal_adjacent_room',
    'internal_adjacent_space',
    'internal_adjacent_temp',
    'window_area',
    'window_width',
    'window_height',
    'window_count',
    'window_1_length',
    'window_1_width',
    'window_2_length',
    'window_2_width',
    'window_3_length',
    'window_3_width',
    'window_type',
    'door_area',
    'door_width',
    'door_height',
    'door_count',
    'door_1_length',
    'door_1_width',
    'door_2_length',
    'door_2_width',
    'door_type',
    'floor_type',
    'floor_exposed_perimeter',
    'floor_adjacent_temp',
    'loft_type',
    'roof_adjacent_temp',
    'rooflight_area',
    'rooflight_type',
    'internal_segment_1_length',
    'internal_segment_1_type',
    'internal_segment_1_adjacent_room',
    'internal_segment_1_adjacent_space',
    'internal_segment_1_adjacent_temp',
    'internal_segment_2_length',
    'internal_segment_2_type',
    'internal_segment_2_adjacent_room',
    'internal_segment_2_adjacent_space',
    'internal_segment_2_adjacent_temp',
    'internal_segment_3_length',
    'internal_segment_3_type',
    'internal_segment_3_adjacent_room',
    'internal_segment_3_adjacent_space',
    'internal_segment_3_adjacent_temp',
    'internal_segment_4_length',
    'internal_segment_4_type',
    'internal_segment_4_adjacent_room',
    'internal_segment_4_adjacent_space',
    'internal_segment_4_adjacent_temp',
    'building_part',
    'element_age_band',
    'assumption_quality',
    'ventilation_mode',
    'manual_ach',
    'ventilation_device',
    'chimney_restricted',
    'shared_radiator_with',
    'rad_max_height',
    'rad_max_width',
    'rad_preferred_width',
    'rad_panel_type',
    'radiator_installation',
    'radiator_finish',
    'rad_quantity'
  ];

  function numberValue(id, fallback) {
    var field = document.getElementById(id);
    if (!field || field.value === '') return Number(fallback || 0);
    var number = Number(field && field.value);
    return Number.isFinite(number) ? number : Number(fallback || 0);
  }

  function stringValue(id) {
    var field = document.getElementById(id);
    return field ? String(field.value || '') : '';
  }

  function isPartyCeiling(type) {
    return String(type || '').indexOf('Solid concrete ceiling to another flat, ') === 0;
  }

  function setValue(id, value) {
    var field = document.getElementById(id);
    if (field && String(field.value) !== String(value)) {
      field.value = value;
    }
  }

  function optionsFromMap(map) {
    return Object.keys(map).map(function (label) {
      return { label: label, value: label };
    });
  }

  function fieldHtml(id, label, type, options, help) {
    var safeId = escapeHtml(id);
    var control = '';
    if (type === 'textarea') {
      control = '<textarea id="' + safeId + '" data-id="' + safeId +
        '" rows="3"></textarea>';
    } else if (type === 'select') {
      var selectOptions = (options || []).slice();
      if (id !== 'hl_bridge_pct' && !id.endsWith('_outcome')) {
        selectOptions.unshift({ label: '', value: '' });
      }
      control = '<select id="' + safeId + '" data-id="' + safeId + '">' +
        selectOptions.map(function (option) {
          var item = typeof option === 'string'
            ? { label: option, value: option }
            : option;
          return '<option value="' + escapeHtml(item.value) + '">' +
            escapeHtml(item.label) + '</option>';
        }).join('') +
        '</select>';
    } else {
      var inputType = type || 'number';
      var numberInput = inputType === 'number';
      control = '<input id="' + safeId + '" data-id="' + safeId +
        '" type="' + escapeHtml(inputType) + '"' +
        (numberInput ? ' step="any" inputmode="decimal"' : '') +
        (id === 'hl_mvhr_efficiency' ? ' max="100"' : '') +
        (numberInput && !(id === 'hl_outdoor_temp' || id === 'hl_property_altitude' ||
          id.endsWith('_internal_adjacent_temp') || id.endsWith('_floor_adjacent_temp') ||
          id.endsWith('_roof_adjacent_temp') || id.endsWith('_segment_1_adjacent_temp') ||
          id.endsWith('_segment_2_adjacent_temp') || id.endsWith('_segment_3_adjacent_temp') ||
          id.endsWith('_segment_4_adjacent_temp'))
          ? ' min="0"' : '') + '>';
    }
    return '<div class="field"><label for="' + safeId + '">' +
      escapeHtml(label) + '</label>' + control +
      (help ? '<small>' + escapeHtml(help) + '</small>' : '') + '</div>';
  }

  function derivedSurveyRecordFieldHtml(id, label, type, sourceDescription) {
    var safeId = escapeHtml(id);
    return '<div class="field hl-derived-survey-record"><label for="' + safeId + '">' +
      escapeHtml(label) + '</label><input id="' + safeId + '" data-id="' + safeId +
      '" type="' + escapeHtml(type || 'text') + '" readonly aria-readonly="true">' +
      '<small>' + escapeHtml(sourceDescription) + '</small></div>';
  }

  function internalWallConstructionOptions() {
    return Object.keys(VALUES.internalWall).filter(function (option) {
      return option.indexOf('Heated room, ') === 0;
    }).map(function (option) {
      return {
        label: option.replace(/^Heated room, /, ''),
        value: option
      };
    });
  }

  function internalWallFieldHtml(key) {
    return fieldHtml('hl_' + key + '_internal_wall_type',
      'Internal wall construction', 'select', internalWallConstructionOptions(),
      'This construction is used for every numbered internal wall below.');
  }

  function normaliseDefaultInternalWall(value) {
    // Older property defaults combined material and neighbour type. Preserve the
    // material only; applying a default must never rewrite recorded temperatures
    // or infer wall counts from the retired "No internal wall included" choice.
    var candidate = String(value || '').replace(/^Unheated space, /, 'Heated room, ');
    return internalWallConstructionOptions().some(function (option) {
      return option.value === candidate;
    }) ? candidate : '';
  }

  function internalWallSegmentsHtml(key) {
    var countOptions = [0, 1, 2, 3, 4].map(function (count) {
      return {
        label: count === 0 ? '0, no internal walls' : String(count),
        value: String(count)
      };
    });
    var rows = [1, 2, 3, 4].map(function (index) {
      var prefix = 'hl_' + key + '_internal_segment_' + index;
      return '<div class="hl-segment-card" id="' + escapeHtml(prefix) +
        '_wrap" hidden><h5>Wall ' + index + '</h5>' +
        '<div class="hl-wall-row-grid">' +
        fieldHtml(prefix + '_length', 'Wall ' + index + ' length (m)', 'number') +
        fieldHtml(prefix + '_adjacent_temp', 'Wall ' + index +
          ' temperature on other side (°C)', 'select', DHDG_ADJACENT_TEMPERATURES) +
        '</div>' +
        '<input type="hidden" id="' + escapeHtml(prefix) + '_type" data-id="' +
        escapeHtml(prefix) + '_type">' +
        '<input type="hidden" id="' + escapeHtml(prefix) +
        '_adjacent_room" data-id="' + escapeHtml(prefix) + '_adjacent_room">' +
        '<input type="hidden" id="' + escapeHtml(prefix) +
        '_adjacent_space" data-id="' + escapeHtml(prefix) + '_adjacent_space">' +
        '</div>';
    }).join('');
    return '<div class="hl-wall-segments">' +
      '<input type="hidden" id="hl_' + escapeHtml(key) +
        '_internal_wall_count_mode" data-id="hl_' + escapeHtml(key) + '_internal_wall_count_mode">' +
      '<div class="hl-fields-grid">' +
      fieldHtml('hl_' + key + '_internal_wall_count', 'Number of internal walls',
        'select', countOptions,
        'Initially estimated as four minus the outside wall count. Change it for irregular rooms.') +
      fieldHtml('hl_' + key + '_internal_door_count', 'Number of internal doors', 'number', null,
        'Each door uses the standard 762 × 1981 mm opening (1.51 m²), deducted from the internal walls.') +
      internalWallFieldHtml(key) + '</div>' +
      '<p class="hl-help">Enter the measured length and the temperature on the other side of each wall.</p>' +
      rows + '</div>';
  }

  function sharedRadiatorFieldHtml(key) {
    var options = [{ label: 'No, size this room separately', value: '' }].concat(
      allRoomNames().filter(function (roomName) {
        return roomKeyFromName(roomName) !== key;
      }).map(function (roomName) {
        return { label: roomName, value: roomKeyFromName(roomName) };
      })
    );
    return fieldHtml('hl_' + key + '_shared_radiator_with',
      'Radiator supplied by another room', 'select', options,
      'Select the room containing the shared radiator. Each room keeps its own heat-loss calculation, but the host room sizes one radiator for both loads.');
  }

  function isBathroomRoomName(roomName) {
    return /bath|shower|en[\s-]*suite/i.test(String(roomName || ''));
  }

  function targetTemperature(roomName) {
    var name = String(roomName || '').toLowerCase();
    if (isBathroomRoomName(roomName)) return 22;
    if (name.includes('lounge') || name.includes('living')) return 21;
    return 18;
  }

  function previousTargetTemperature(roomName) {
    var name = String(roomName || '').toLowerCase();
    if (isBathroomRoomName(roomName)) return 22;
    if (name.includes('lounge') || name.includes('living') ||
        name.includes('dining')) return 21;
    if (name.includes('kitchen')) return 20;
    if (name.includes('bed')) return 18;
    if (name.includes('hall') || name.includes('landing') ||
        name.includes('wc') || name.includes('toilet')) return 18;
    return 20;
  }

  function targetTemperatureForAge(roomName, ageBand) {
    return window.HeatLossCalculations.roomDesignTemperature(roomName, ageBand);
  }

  function previousTargetTemperatureForAge(roomName, ageBand) {
    if (isBathroomRoomName(roomName)) return 22;
    if (['K', 'L', 'M'].includes(String(ageBand || 'Unknown'))) return 21;
    return previousTargetTemperature(roomName);
  }

  function windowFieldsHtml(key, maximumWindows) {
    return '<input type="hidden" id="hl_' + escapeHtml(key) + '_window_area" data-id="hl_' +
      escapeHtml(key) + '_window_area">' +
      '<input type="hidden" id="hl_' + escapeHtml(key) + '_window_width" data-id="hl_' +
      escapeHtml(key) + '_window_width"><input type="hidden" id="hl_' +
      escapeHtml(key) + '_window_height" data-id="hl_' + escapeHtml(key) +
      '_window_height">' +
      fieldHtml('hl_' + key + '_window_type', 'Windows', 'select', optionsFromMap(VALUES.window)) +
      '<div id="hl_' + escapeHtml(key) + '_window_count_wrap" hidden>' +
      fieldHtml('hl_' + key + '_window_count', 'Number of windows', 'select', ['0', '1', '2', '3'], 'Choose the number first. Each window can be measured separately.') +
      '</div>' +
      '<div class="hl-opening-measurements" id="hl_' + escapeHtml(key) +
      '_window_measurements_wrap" hidden>' +
      Array.from({ length: maximumWindows }, function (unused, index) {
        return openingMeasurementFieldsHtml(key, 'window', index + 1, 'Window ' + (index + 1));
      }).join('') +
      '</div>';
  }

  function openingMeasurementFieldsHtml(key, opening, number, label) {
    var fieldPrefix = 'hl_' + key + '_' + opening + '_' + number;
    return '<div class="hl-opening-measurement" id="' + escapeHtml(fieldPrefix) +
      '_wrap" hidden><div class="hl-fields-grid">' +
      fieldHtml(fieldPrefix + '_length', label + ' length (m)', 'number') +
      fieldHtml(fieldPrefix + '_width', label + ' width (m)', 'number') +
      '</div></div>';
  }

  function radiatorPanelHtml(roomName) {
    var key = roomKeyFromName(roomName);
    return '<section class="hl-radiator-panel" id="hl_' + escapeHtml(key) +
      '_radiator_panel"><div class="hl-radiator-panel-heading"><h4>Radiator assessment and selection</h4>' +
      '<p>Record the existing radiator if useful, choose the outcome, then select any replacement.</p></div>' +
      fieldHtml('rad_' + key + '_outcome', roomName + ' - Radiator outcome', 'select',
        RADIATOR_OUTCOMES,
        'Size a new radiator, assess the installed radiator, or record that the customer refused radiator work. The existing size can be recorded for any outcome.') +
      '<div class="hl-radiator-requirement" id="hl_' + escapeHtml(key) +
      '_radiator_requirement">Required radiator output: complete the room details to calculate.</div>' +
      '<div class="hl-radiator-controls" id="hl_' + escapeHtml(key) +
      '_radiator_controls"></div></section>';
  }

  function roomDropdownHtml(roomName) {
    var key = roomKeyFromName(roomName);
    var ageBand = stringValue('hl_property_age_band') || 'Unknown';
    var temperatures = [
      { label: '18°C, all other rooms', value: '18' },
      { label: '20°C, manual selection', value: '20' },
      { label: '21°C, living room or lounge', value: '21' },
      { label: '22°C, bathroom or shower room', value: '22' }
    ];
    var adjacentRooms = [{ label: 'Same design temperature', value: '' }].concat(
      allRoomNames().filter(function (candidate) {
        return roomKeyFromName(candidate) !== key;
      }).map(function (candidate) {
        return {
          label: candidate + ' (' + targetTemperatureForAge(candidate, ageBand) + '°C)',
          value: roomKeyFromName(candidate)
        };
      })
    );
    return '<details class="hl-room-dropdown" data-hl-room="' +
      escapeHtml(key) + '">' +
      '<summary><span>Heat loss details</span><span id="hl_' +
      escapeHtml(key) + '_summary">Uses room dimensions</span></summary>' +
      '<div class="hl-room-body">' +
      '<p class="hl-room-intro">Length and width come from this room. Ceiling height comes from the top of the Rads page. Construction choices apply standard values automatically.</p>' +
      '<div class="hl-room-geometry" id="hl_' + escapeHtml(key) +
      '_geometry" aria-live="polite">Enter the room length and width to see its wall geometry.</div>' +
      '<section class="hl-room-section hl-room-section-basics"><h4>Room basics and external walls</h4>' +
      '<div class="hl-fields-grid">' +
      fieldHtml('hl_' + key + '_indoor_temp', 'Room design temperature', 'select', temperatures) +
      sharedRadiatorFieldHtml(key) +
      fieldHtml('hl_' + key + '_external_wall_length', 'Exposed wall length (m)', 'number', null, 'Leave blank to estimate it from the outside wall count above.') +
      fieldHtml('hl_' + key + '_wall_type', 'External wall construction', 'select', optionsFromMap(VALUES.externalWall), BRICK_CAVITY_HELP) +
      fieldHtml('hl_' + key + '_wall_known_u', 'Known whole-wall U-value (W/m²K)', 'number') +
      fieldHtml('hl_' + key + '_wall_known_u_source', 'Wall U-value source and assumptions', 'textarea', null, 'Identify the manufacturer/design report or applicable published table, including construction, insulation and age assumptions.') +
      '</div></section>' +
      '<section class="hl-internal-wall" id="hl_' + escapeHtml(key) +
      '_internal_wall" hidden><div class="hl-internal-wall-heading"><h4>Internal wall details</h4><p id="hl_' +
      escapeHtml(key) + '_internal_wall_help"></p></div>' +
      internalWallSegmentsHtml(key) +
      '<input type="hidden" id="hl_' + escapeHtml(key) +
      '_internal_wall_length" data-id="hl_' + escapeHtml(key) + '_internal_wall_length">' +
      '<input type="hidden" id="hl_' + escapeHtml(key) +
      '_internal_adjacent_room" data-id="hl_' + escapeHtml(key) + '_internal_adjacent_room">' +
      '<input type="hidden" id="hl_' + escapeHtml(key) +
      '_internal_adjacent_space" data-id="hl_' + escapeHtml(key) + '_internal_adjacent_space">' +
      '<input type="hidden" id="hl_' + escapeHtml(key) +
      '_internal_adjacent_temp" data-id="hl_' + escapeHtml(key) + '_internal_adjacent_temp">' +
      '</section><section class="hl-room-section hl-room-section-fabric"><h4>Openings, fabric and ventilation</h4><div class="hl-fields-grid">' +
      windowFieldsHtml(key, 3) +
      '<input type="hidden" id="hl_' + escapeHtml(key) + '_door_area" data-id="hl_' +
      escapeHtml(key) + '_door_area">' +
      '<input type="hidden" id="hl_' + escapeHtml(key) + '_door_width" data-id="hl_' +
      escapeHtml(key) + '_door_width"><input type="hidden" id="hl_' +
      escapeHtml(key) + '_door_height" data-id="hl_' + escapeHtml(key) +
      '_door_height">' +
      fieldHtml('hl_' + key + '_door_type', 'External door', 'select', optionsFromMap(VALUES.door)) +
      '<div id="hl_' + escapeHtml(key) + '_door_count_wrap" hidden>' +
      fieldHtml('hl_' + key + '_door_count', 'Number of doors', 'select', ['0', '1', '2'], 'Choose the number first. Each door can be measured separately.') +
      '</div>' +
      '<div class="hl-opening-measurements" id="hl_' + escapeHtml(key) +
      '_door_measurements_wrap" hidden>' +
      openingMeasurementFieldsHtml(key, 'door', 1, 'Door 1') +
      openingMeasurementFieldsHtml(key, 'door', 2, 'Door 2') +
      '</div>' +
      fieldHtml('hl_' + key + '_floor_type', 'Floor', 'select', optionsFromMap(VALUES.floor),
        'Solid ground floors use the property ground temperature. Suspended and exposed floors use the outdoor design temperature. Uninsulated exposed floors use U 1.20 for bands A to G (RdSAP 10 Table 20 as-built estimate); otherwise verify the legacy U 0.70.') +
      '<input type="hidden" id="hl_' + escapeHtml(key) +
      '_floor_adjacent_temp" data-id="hl_' + escapeHtml(key) + '_floor_adjacent_temp">' +
      fieldHtml('hl_' + key + '_loft_type', 'Ceiling or loft', 'select', optionsFromMap(VALUES.loft),
        'Roof and loft constructions use the outdoor design temperature. Concrete ceilings to another flat use a fixed 10°C unheated-space assumption; choose 100mm insulation only where confirmed.') +
      '<input type="hidden" id="hl_' + escapeHtml(key) +
      '_roof_adjacent_temp" data-id="hl_' + escapeHtml(key) + '_roof_adjacent_temp">' +
      '<div class="field" id="hl_' + escapeHtml(key) + '_interstorey_links" data-if-host="' + escapeHtml(key) + '" hidden></div>' +
      fieldHtml('hl_' + key + '_interstorey_floor_remainder', 'Unshared floor construction (reference check)', 'select', ['', 'Uninsulated exposed floor','Insulated exposed floor']) +
      fieldHtml('hl_' + key + '_interstorey_roof_remainder', 'Unshared ceiling construction (reference check)', 'select', [''].concat(Object.keys(VALUES.loft).filter(function(type){return type !== 'Heated room above' && !isPartyCeiling(type) && !/Sloping/.test(type);}))) +
      fieldHtml('hl_' + key + '_rooflight_type', 'Rooflights', 'select',
        optionsFromMap(VALUES.rooflight)) +
      fieldHtml('hl_' + key + '_rooflight_area', 'Total rooflight area (m²)', 'number', null, 'Keep rooflights separate from the roof or ceiling area.') +
      fieldHtml('hl_' + key + '_assumption_quality', 'Construction evidence', 'select', ['Measured and confirmed', 'Visually estimated', 'Age-based assumption', 'General default']) +
      fieldHtml('hl_' + key + '_ventilation_mode', 'Room air-change rate', 'select', AIR_CHANGE_MODES, 'Automatic uses the MCS/CIBSE minimum for this room type and the selected property age band, or 0 ACH where the room has no external envelope.') +
      fieldHtml('hl_' + key + '_manual_ach', 'Manual ACH override', 'number', null, 'Only used when Manual override is selected.') +
      fieldHtml('hl_' + key + '_ventilation_device', 'Additional vent, fan or flue', 'select', optionsFromMap(VALUES.ventilationDevice), 'Adds the published default airflow for this room. Open chimney uses the room-volume and throat-restriction ACH table.') +
      fieldHtml('hl_' + key + '_chimney_restricted', 'Open chimney throat restrictor', 'select', [
        { label: 'No restrictor', value: 'No' },
        { label: 'Restrictor fitted', value: 'Yes' }
      ], 'Only used for Open chimney. The airflow is selected from room volume: up to 40m³ or over 40m³.') +
      fieldHtml('hl_' + key + '_radiator_installation', 'Radiator installation', 'select', RADIATOR_INSTALLATION_FACTORS, 'The selected factor reduces actual emitter output for a shelf or enclosure.') +
      fieldHtml('hl_' + key + '_radiator_finish', 'Radiator finish', 'select', RADIATOR_FINISH_FACTORS, 'Metallic paint reduces output by 15%; factory, oil or water-based finishes use 1.00.') +
      fieldHtml('hl_' + key + '_rad_quantity', 'Number of new radiators', 'select', ['Automatic', '1', '2'], 'Automatic tries one radiator first, then two independently sized radiators if required.') +
      '</div></section>' +
      '<div class="hl-room-result" id="hl_' + escapeHtml(key) + '_result">' +
      '<div class="hl-result-main">Enter the room length and width</div>' +
      '</div></div></details>';
  }

  function propertySummaryHtml() {
    // 45 to 75 in 5 degC steps. The nominal ΔT label is the mean water
    // temperature minus a 20 degC room, and the recorded system spread stays a
    // 10 degC flow-to-return drop, so 45°C gives a 19 K ΔT in a 21 degC room.
    var radiatorTemperatures = window.RadiatorSizing.SUPPORTED_FLOW_TEMPERATURES
      .map(function (value) {
        return { label: value + '°C, nominal ΔT' + (value - 25), value: String(value) };
      });
    var bridgeMethods = [
      { label: 'Age-based RdSAP factor', value: 'Age-based' },
      { label: 'Standard allowance, 10%', value: 'Percentage' },
      { label: 'No thermal-bridge allowance', value: 'None' }
    ];
    return '<div class="card hl-summary-card" id="heatLossSummaryCard">' +
      '<h3>Property setup</h3>' +
      '<input type="hidden" id="hl_interstorey_interfaces" data-id="hl_interstorey_interfaces" value="[]">' +
      '<input type="hidden" id="survey_schema_version" data-id="_schemaVersion" value="' +
      window.SurveyPersistence.CURRENT_SCHEMA_VERSION + '">' +
      '<input type="hidden" id="survey_calc_method_version" data-id="_calcMethodVersion" value="' +
      window.SurveyPersistence.CURRENT_CALC_METHOD_VERSION + '">' +
      '<div class="hl-postcode-lookup">' +
      '<button type="button" id="hl_lookup_postcode">Use property postcode</button>' +
      '<div id="hl_postcode_lookup_status" role="status">Enter a property postcode above to set the design temperature, altitude and ground temperature.</div>' +
      '</div>' +
      '<p>Open Heat loss details inside each room. The room load is calculated automatically, then suitable Stelrad Elite or Myson fan-convector options can be selected in the radiator schedule.</p>' +
      '<p class="hl-help" id="hl_calculation_method_notice"><b>Calculation method:</b> This survey currently uses the legacy room-by-room ventilation method. The MCS / BS EN 12831 reference ventilation calculation is under validation and is not yet used for equipment sizing.</p>' +
      '<div class="hl-workflow-output" aria-live="polite"><span>Calculated recommended system output</span><strong id="hl_recommended_system_output">12.00 kW</strong></div>' +
      '<div class="hl-summary-grid" id="hl_property_setup_grid">' +
      fieldHtml('hl_property_age_band', 'Main property age band', 'select', PROPERTY_AGE_BANDS, 'Select Unknown when there is no reliable record. The surveyor can verify the age separately before finalising the survey.') +
      '<div class="field" id="hl_build_year_wrap" hidden><label for="hl_build_year">Year built</label>' +
      '<input id="hl_build_year" data-id="hl_build_year" type="number" step="1" inputmode="numeric" aria-describedby="hl_build_year_status">' +
      '<small id="hl_build_year_status" role="status"></small></div>' +
      fieldHtml('hl_property_age_source', 'Property age evidence', 'select', ['Title deeds or building-control record', 'Homeowner or landlord', 'Visual estimate', 'Unknown']) +
      fieldHtml('hl_outdoor_temp', 'Outdoor design temperature (°C)', 'number', null, 'Automatically uses the nearest 99.6% reference value for the property postcode.') +
      fieldHtml('hl_bridge_method', 'Thermal bridge method', 'select', bridgeMethods, 'The percentage method applies the allowance to the complete room load before the room factors.') +
      fieldHtml('hl_ventilation_age_category', 'Ventilation age category', 'select', VENTILATION_AGE_CATEGORIES, 'Matches the presentation bands: pre-2000, 2000 to 2006, and 2006 onwards. Override the property age band when it crosses a band.') +
      fieldHtml('hl_exposed_location', 'Exposed location allowance', 'select', [
        { label: 'No additional exposed-location allowance', value: '1' },
        { label: 'Exposed site: +10%', value: '1.1' }
      ]) +
      fieldHtml('hl_reheat_factor', 'Intermittent heating / reheat allowance', 'select', REHEAT_FACTORS, 'Use the setback duration from the heating design. This is applied after the room heat loss is calculated.') +
      fieldHtml('hl_high_ceiling_factor', 'High-ceiling allowance', 'select', CEILING_FACTORS, 'The standard room height is 2.4m. Choose the nearest higher band for rooms with high ceilings.') +
      fieldHtml('hl_property_altitude', 'Property altitude (m)', 'number', null, 'Estimated from postcode coordinates using Elevation API EU and Copernicus terrain data. If higher than the reference station, the outdoor temperature is reduced by 0.6°C per complete 100m.') +
      fieldHtml('hl_ground_temp', 'Ground temperature (°C)', 'number', null, 'Uses the annual mean temperature from the nearest MCS reference station for solid ground floors.') +
      fieldHtml('hl_radiator_temperature', 'Radiator design temperature', 'select', radiatorTemperatures, 'System flow temperature, recorded in 5°C steps from 45°C to 75°C. The return is 10°C below the flow. Below 65°C the emitters need to be larger; the lowest temperatures fall below Stelrad’s published ΔT20 table and are calculated from the manufacturer’s output exponent instead.') +
      fieldHtml('hl_radiator_connection', 'Radiator pipe connection', 'select', RADIATOR_CONNECTIONS, 'BBOE reduces each radiator’s effective output by 4%, multiplying it by 0.96. It does not change the calculated room heat loss. TBOE uses the temperature-corrected radiator output without this connection reduction.') +
      fieldHtml('hl_radiator_plan', 'Whole-property radiator outcome', 'select', [
        { label: 'Survey radiators room by room', value: 'Room by room' },
        { label: 'Customer refused all radiator work', value: 'Customer refused all' }
      ], 'Refusal marks every room as Refused while leaving the boiler and materials choices available.') +
      fieldHtml('hl_shielding_class', 'Site shielding (ventilation exposure)', 'select', [
        { label: 'Intensive shielding, inner city or forest', value: 'Intensive shielding' },
        { label: 'Normal shielding, a few buildings or trees', value: 'Normal shielding' },
        { label: 'No shielding, open site', value: 'No shielding, open site' }
      ], 'Recorded for the heat-pump design review exposure allowance. It does not change the boiler heat loss.') +
      fieldHtml('hl_ventilation_system', 'Property ventilation system', 'select', VENTILATION_SYSTEMS, 'The current live calculation uses the legacy automatic room ACH table. MVHR applies its heat-recovery efficiency to that legacy ventilation loss; additional vents and flues remain additive. The separate MCS / BS EN 12831 method is under validation and is not used here yet.') +
      fieldHtml('hl_mvhr_efficiency', 'MVHR heat recovery (%)', 'number', null, 'Only used for MVHR. Enter the design efficiency, normally taken from the unit data.') +
      '</div>' +
      '<p class="hl-help hl-age-guidance">If the age is unknown, leave it as Unknown and search separately using reliable property records. Do not infer the age from neighbouring homes.</p>' +
      '<details class="hl-property-defaults"><summary>Property construction defaults</summary>' +
      '<p class="hl-help">Choose common external-wall, internal-wall and window materials, then press Apply to all rooms. Blank choices leave room selections unchanged. You will be asked before replacing existing room choices. The internal-door type is property-wide; wall counts, lengths and temperatures on the other side stay room-specific. Floor, loft and ventilation devices must be selected inside each room.</p>' +
      '<div class="hl-summary-grid">' +
      fieldHtml('hl_default_wall', 'External wall', 'select', optionsFromMap(VALUES.externalWall), BRICK_CAVITY_HELP) +
      fieldHtml('hl_default_wall_known_u', 'Known default wall U-value (W/m²K)', 'number') +
      fieldHtml('hl_default_wall_known_u_source', 'Default wall U-value source and assumptions', 'textarea') +
      fieldHtml('hl_default_internal_wall', 'Internal wall construction', 'select', internalWallConstructionOptions(),
        'Choose a common material to apply to rooms. A blank choice leaves their construction unchanged. Record wall counts and temperatures on the other side inside each room.') +
      fieldHtml('hl_default_window', 'Windows', 'select', optionsFromMap(VALUES.window)) +
      fieldHtml('hl_internal_door_type', 'Internal door type', 'select', optionsFromMap(VALUES.internalDoor),
        'Plywood-faced hollow-core flush doors use the 2.0 W/m²K survey default. Solid-wood and glazed options are CIBSE DHDG Table 2-42 values. Use a known U-value only with manufacturer or design evidence.') +
      fieldHtml('hl_internal_door_known_u', 'Known internal-door U-value (W/m²K)', 'number', null,
        'For a known internal-door rating enter 0.05–5 W/m²K. Check the decimal point and record the evidence in Audit record and standards-reference evidence.' ) +
      '</div><button type="button" id="hl_apply_defaults">Apply to all rooms</button></details>' +
      '<details class="hl-property-defaults" id="hl_audit_evidence_details"><summary>Audit record and standards-reference evidence</summary>' +
      '<p class="hl-help"><b>Recorded for review:</b> these inputs build an auditable property record and prepare the future BS EN 12831 reference route. They do not alter the legacy boiler heat-loss calculation or radiator recommendation.</p>' +
      '<div class="hl-summary-grid">' +
      derivedSurveyRecordFieldHtml('hl_surveyor_name', 'Surveyor name', 'text',
        'Taken from Main Property Details → Surveyor.') +
      derivedSurveyRecordFieldHtml('hl_survey_date', 'Survey date', 'date',
        'Taken from Main Property Details → Survey date.') +
      derivedSurveyRecordFieldHtml('hl_survey_reference', 'Survey reference', 'text',
        'Taken from Property setup → Job Number.') +
      fieldHtml('hl_dwelling_attachment', 'Dwelling attachment', 'select', [
        'Detached', 'Semi-detached', 'End terrace', 'Mid terrace', 'Enclosed end-terrace flat', 'Enclosed mid-terrace flat'
      ], 'Used by the future reference method to determine exposed façades.') +
      fieldHtml('hl_ventilation_storeys', 'Ventilation-zone storeys', 'select', ['1', '2', '3', '4+'], 'Record the storeys served by this ventilation zone.') +
      fieldHtml('hl_ventilation_sheltered_sides', 'Sheltered external sides', 'select', ['0', '1', '2', '3', '4'], 'Sides sheltered by nearby buildings, trees or tall hedges. Record the observed basis below.') +
      fieldHtml('hl_ventilation_base_height', 'Ventilation-zone base height (m)', 'number', null, 'For flats or a zone beginning above ground level.') +
      fieldHtml('hl_airtightness_method', 'Airtightness evidence method', 'select', [
        'Standard default', 'Measured 50 Pa permeability', 'Design infiltration ACH'
      ], 'Use the standard default unless an air test or justified design rate is available.') +
      fieldHtml('hl_measured_air_permeability_50', 'Measured air permeability at 50 Pa (m³/h·m²)', 'number') +
      fieldHtml('hl_measured_envelope_area', 'Air-test envelope area (m²)', 'number', null, 'Only where it is the area recorded for the air test.') +
      fieldHtml('hl_measured_envelope_volume', 'Air-test envelope volume (m³)', 'number', null, 'Only where it is the volume recorded for the air test.') +
      fieldHtml('hl_design_infiltration_ach', 'Justified design infiltration ACH', 'number') +
      '</div>' +
      fieldHtml('hl_ventilation_evidence_notes', 'Ventilation and shelter evidence', 'textarea', null, 'Record observed vents, flues, mechanical equipment, shelter and the evidence source.') +
      fieldHtml('hl_calculation_override_reason', 'Calculation override or review reason', 'textarea', null, 'Explain any manual temperature, U-value, ACH or other material assumption override.') +
      '<p class="hl-help" id="hl_reference_readiness" role="status">Reference inputs have not yet been assessed.</p>' +
      '</details>' +
      '<input type="hidden" id="hl_calculation_method_version" data-id="hl_calculation_method_version" value="legacy-boiler-v1">' +
      '<input type="hidden" id="hl_reference_method_status" data-id="hl_reference_method_status" value="reference-inputs-recorded-not-used">' +
      '<input type="hidden" id="hl_design_postcode" data-id="hl_design_postcode">' +
      '<input type="hidden" id="hl_design_station" data-id="hl_design_station">' +
      '<input type="hidden" id="hl_design_base_temp" data-id="hl_design_base_temp">' +
      '<input type="hidden" id="hl_design_station_altitude" data-id="hl_design_station_altitude">' +
      '<input type="hidden" id="hl_ground_station" data-id="hl_ground_station">' +
      '<input type="hidden" id="hl_design_manual" data-id="hl_design_manual">' +
      '<input type="hidden" id="hl_temperature_defaults_v62" data-id="hl_temperature_defaults_v62">' +
      '<input type="hidden" id="hl_temperature_defaults_v64" data-id="hl_temperature_defaults_v64">' +
      '<input type="hidden" id="hl_temperature_defaults_v65" data-id="hl_temperature_defaults_v65">' +
      '<input type="hidden" id="hl_applied_age_band" data-id="hl_applied_age_band">' +
      '<div class="hl-property-result"><div class="hl-total-number" id="hl_property_total">0.00 kW</div>' +
      '<div id="hl_property_detail">Enter at least one room to begin.</div></div>' +
      '<p class="hl-help"><b>Survey disclaimer:</b> Some property construction materials, insulation levels and dimensions may be presumed from visible evidence or typical construction where they cannot be verified. Confirm them before equipment selection.</p>' +
      '<p class="hl-help">This is a practical survey estimate. Confirm the property construction and postcode-derived location assumptions before selecting equipment.</p>' +
      '</div>';
  }

  function normalisePostcode(postcode) {
    return String(postcode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  function postcodeOutcode(postcode) {
    var compact = normalisePostcode(postcode);
    return compact.length > 3 ? compact.slice(0, -3) : compact;
  }

  function setPostcodeLookupStatus(message, state) {
    var status = document.getElementById('hl_postcode_lookup_status');
    if (!status) return;
    status.textContent = message;
    status.dataset.state = state || '';
  }

  function degreesToRadians(value) {
    return value * Math.PI / 180;
  }

  function distanceBetweenCoordinates(latitude1, longitude1, latitude2, longitude2) {
    var earthRadiusKm = 6371;
    var latitudeDifference = degreesToRadians(latitude2 - latitude1);
    var longitudeDifference = degreesToRadians(longitude2 - longitude1);
    var a = Math.sin(latitudeDifference / 2) * Math.sin(latitudeDifference / 2) +
      Math.cos(degreesToRadians(latitude1)) * Math.cos(degreesToRadians(latitude2)) *
      Math.sin(longitudeDifference / 2) * Math.sin(longitudeDifference / 2);
    return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function nearestDesignStation(latitude, longitude) {
    return DESIGN_STATIONS.reduce(function (nearest, station) {
      var distance = distanceBetweenCoordinates(
        latitude,
        longitude,
        station.latitude,
        station.longitude
      );
      if (!nearest || distance < nearest.distance) {
        return { station: station, distance: distance };
      }
      return nearest;
    }, null);
  }

  function nearestGroundTemperatureStation(latitude, longitude) {
    return GROUND_TEMPERATURE_STATIONS.reduce(function (nearest, station) {
      var distance = distanceBetweenCoordinates(
        latitude,
        longitude,
        station.latitude,
        station.longitude
      );
      if (!nearest || distance < nearest.distance) {
        return { station: station, distance: distance };
      }
      return nearest;
    }, null);
  }

  async function fetchPostcodeResult(url) {
    var controller = typeof AbortController === 'function'
      ? new AbortController()
      : null;
    var timeout = controller
      ? setTimeout(function () { controller.abort(); }, 7000)
      : null;
    try {
      var response = await fetch(url, controller ? { signal: controller.signal } : {});
      if (!response.ok) return null;
      var body = await response.json();
      return body && body.result ? body.result : null;
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }

  async function postcodeCoordinates(postcode) {
    var compact = normalisePostcode(postcode);
    var fullResult = await fetchPostcodeResult(
      'https://api.postcodes.io/postcodes/' + encodeURIComponent(compact)
    );
    if (fullResult && Number.isFinite(fullResult.latitude) &&
        Number.isFinite(fullResult.longitude)) {
      return {
        latitude: fullResult.latitude,
        longitude: fullResult.longitude,
        postcode: fullResult.postcode || postcode
      };
    }

    var outcode = postcodeOutcode(compact);
    if (!outcode) return null;
    var outcodeResult = await fetchPostcodeResult(
      'https://api.postcodes.io/outcodes/' + encodeURIComponent(outcode)
    );
    if (outcodeResult && Number.isFinite(outcodeResult.latitude) &&
        Number.isFinite(outcodeResult.longitude)) {
      return {
        latitude: outcodeResult.latitude,
        longitude: outcodeResult.longitude,
        postcode: outcode
      };
    }
    return null;
  }

  async function propertyElevation(latitude, longitude) {
    var controller = typeof AbortController === 'function'
      ? new AbortController()
      : null;
    var timeout = controller
      ? setTimeout(function () { controller.abort(); }, 7000)
      : null;
    var url = 'https://www.elevation-api.eu/v1/elevation/' +
      encodeURIComponent(latitude) + '/' + encodeURIComponent(longitude) + '?json';
    try {
      var response = await fetch(url, controller ? { signal: controller.signal } : {});
      if (!response.ok) return null;
      var body = await response.json();
      var elevation = body ? Number(body.elevation) : NaN;
      return Number.isFinite(elevation) ? Math.round(elevation) : null;
    } catch (error) {
      return null;
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }

  function specialPostcodeStation(postcode) {
    var compact = normalisePostcode(postcode);
    if (compact.startsWith('JE') || compact.startsWith('GY')) {
      return {
        station: {
          location: 'Channel Islands',
          station: 'Maison St Louis Observatory',
          temperature: 0.1,
          altitude: 53
        },
        distance: 0
      };
    }
    if (compact.startsWith('IM')) {
      return {
        station: DESIGN_STATIONS[0],
        distance: 0
      };
    }
    return null;
  }

  function applyPostcodeDesignTemperature(postcode, match, locationDefaults) {
    var station = match.station;
    var elevation = locationDefaults ? locationDefaults.elevation : null;
    var groundMatch = locationDefaults ? locationDefaults.groundMatch : null;
    postcodeLookupInProgress = true;
    if (Number.isFinite(elevation)) {
      setValue('hl_property_altitude', elevation);
    } else {
      setValue('hl_property_altitude', '');
    }
    if (groundMatch && groundMatch.station) {
      setValue('hl_ground_temp', groundMatch.station.temperature.toFixed(1));
      setValue('hl_ground_station', groundMatch.station.region +
        ' (' + groundMatch.station.station + ')');
    }
    var propertyAltitudeText = stringValue('hl_property_altitude');
    var propertyAltitude = propertyAltitudeText === '' ? null : Number(propertyAltitudeText);
    var stationAltitude = Number(station.altitude) || 0;
    var altitudeSteps = propertyAltitude == null || !Number.isFinite(propertyAltitude)
      ? 0
      : Math.max(0, Math.floor((propertyAltitude - stationAltitude) / 100));
    var correctedTemperature = station.temperature - altitudeSteps * 0.6;
    setValue('hl_outdoor_temp', correctedTemperature.toFixed(1));
    setValue('hl_design_postcode', normalisePostcode(postcode));
    setValue('hl_design_station', station.location + ' (' + station.station + ')');
    setValue('hl_design_base_temp', station.temperature.toFixed(1));
    setValue('hl_design_station_altitude', stationAltitude);
    setValue('hl_design_manual', 'no');
    postcodeLookupInProgress = false;
    var locationMessage = Number.isFinite(elevation)
      ? ' Altitude ' + elevation + 'm.'
      : ' Altitude was unavailable and can be entered manually.';
    if (groundMatch && groundMatch.station) {
      locationMessage += ' Ground temperature ' +
        groundMatch.station.temperature.toFixed(1) + '°C from ' +
        groundMatch.station.region + ' (' + groundMatch.station.station + ').';
    }
    setPostcodeLookupStatus(
      'Using ' + station.location + ' (' + station.station + '), ' +
      correctedTemperature.toFixed(1) + '°C' +
      (altitudeSteps ? ' after a ' + (altitudeSteps * 0.6).toFixed(1) +
        '°C altitude correction.' : '.') + locationMessage +
        ' You can edit these values manually.',
      'success'
    );
    calculateHeatLoss();
    if (typeof update === 'function') update();
    persistCombinedData();
  }

  async function performPostcodeLookup() {
    if (postcodeLookupTimer) {
      clearTimeout(postcodeLookupTimer);
      postcodeLookupTimer = null;
    }
    var postcodeField = document.getElementById('site_postcode');
    var postcode = postcodeField ? postcodeField.value : '';
    var compact = normalisePostcode(postcode);
    if (compact.length < 2) {
      setPostcodeLookupStatus(
        'Enter a property postcode above to set the design temperature, altitude and ground temperature.',
        ''
      );
      return;
    }
    if (postcodeLookupActivePostcode === compact) return;

    postcodeLookupActivePostcode = compact;
    setPostcodeLookupStatus('Finding the local design temperature, altitude and ground temperature...', 'loading');
    try {
      var coordinates = await postcodeCoordinates(postcode);
      if (normalisePostcode(postcodeField && postcodeField.value) !== compact) return;
      if (!coordinates) {
        setPostcodeLookupStatus(
          'Postcode not recognised. Enter the location values manually.',
          'error'
        );
        return;
      }
      var match = specialPostcodeStation(compact) ||
        nearestDesignStation(coordinates.latitude, coordinates.longitude);
      var groundMatch = nearestGroundTemperatureStation(
        coordinates.latitude,
        coordinates.longitude
      );
      var elevation = await propertyElevation(
        coordinates.latitude,
        coordinates.longitude
      );
      if (normalisePostcode(postcodeField && postcodeField.value) !== compact) return;
      applyPostcodeDesignTemperature(postcode, match, {
        elevation: elevation,
        groundMatch: groundMatch
      });
    } catch (error) {
      setPostcodeLookupStatus(
        'Postcode lookup is unavailable. Enter the location values manually.',
        'error'
      );
    } finally {
      if (postcodeLookupActivePostcode === compact) {
        postcodeLookupActivePostcode = '';
      }
    }
  }

  function schedulePostcodeLookup() {
    if (postcodeLookupTimer) clearTimeout(postcodeLookupTimer);
    postcodeLookupTimer = setTimeout(performPostcodeLookup, 650);
  }

  function markOutdoorTemperatureManual() {
    if (postcodeLookupInProgress) return;
    setValue('hl_design_manual', 'yes');
    var postcode = stringValue('site_postcode');
    setValue('hl_design_postcode', normalisePostcode(postcode));
    setPostcodeLookupStatus(
      'Manual outdoor design temperature selected for this postcode.',
      'manual'
    );
    persistCombinedData();
  }

  function markGroundTemperatureManual() {
    if (postcodeLookupInProgress) return;
    setValue('hl_ground_station', 'Manual value');
    persistCombinedData();
  }

  function refreshPostcodeLookupStatus() {
    var postcode = normalisePostcode(stringValue('site_postcode'));
    var matchedPostcode = stringValue('hl_design_postcode');
    var station = stringValue('hl_design_station');
    var groundStation = stringValue('hl_ground_station');
    var altitudeText = stringValue('hl_property_altitude');
    if (!postcode) {
      setPostcodeLookupStatus(
        'Enter a property postcode above to set the design temperature, altitude and ground temperature.',
        ''
      );
      return;
    }
    if (postcode === matchedPostcode && stringValue('hl_design_manual') === 'yes') {
      setPostcodeLookupStatus(
        'Manual outdoor design temperature selected for this postcode.',
        'manual'
      );
      return;
    }
    if (postcode === matchedPostcode && station) {
      setPostcodeLookupStatus(
        'Using ' + station + ', ' + numberValue('hl_outdoor_temp', 0).toFixed(1) +
        '°C. Altitude ' + (altitudeText === ''
          ? 'not set'
          : Number(altitudeText).toFixed(0) + 'm') +
        '. Ground temperature ' + numberValue('hl_ground_temp', 10).toFixed(1) +
        '°C' + (groundStation === 'Manual value'
          ? ' (manual)'
          : groundStation ? ' from ' + groundStation : '') +
        '. You can edit these values manually.',
        'success'
      );
      return;
    }
    performPostcodeLookup();
  }

  function recalculateAltitudeCorrection() {
    if (stringValue('hl_design_manual') === 'yes') return;
    var baseTemperature = Number(stringValue('hl_design_base_temp'));
    var stationAltitude = Number(stringValue('hl_design_station_altitude')) || 0;
    var propertyAltitudeText = stringValue('hl_property_altitude');
    if (!Number.isFinite(baseTemperature) || propertyAltitudeText === '') return;
    var propertyAltitude = Number(propertyAltitudeText);
    if (!Number.isFinite(propertyAltitude)) return;
    var groundStation = stringValue('hl_ground_station');
    var altitudeResult = window.HeatLossCalculations.altitudeAdjustedTemperature(
      baseTemperature, propertyAltitude, stationAltitude
    );
    if (!altitudeResult) return;
    var steps = altitudeResult.steps;
    postcodeLookupInProgress = true;
    setValue('hl_outdoor_temp', altitudeResult.temperature.toFixed(1));
    postcodeLookupInProgress = false;
    setPostcodeLookupStatus(
      'Using ' + stringValue('hl_design_station') + ', ' +
      numberValue('hl_outdoor_temp', 0).toFixed(1) + '°C' +
      (steps ? ' after a ' + altitudeResult.correction.toFixed(1) +
        '°C altitude correction.' : '.') +
      ' Ground temperature ' + numberValue('hl_ground_temp', 10).toFixed(1) +
      '°C' + (groundStation === 'Manual value'
        ? ' (manual)'
        : groundStation ? ' from ' + groundStation : '') + '.',
      'success'
    );
    calculateHeatLoss();
    persistCombinedData();
  }

  function wirePostcodeLookup() {
    var postcodeField = document.getElementById('site_postcode');
    if (postcodeField && postcodeField.dataset.hlPostcodeWired !== 'yes') {
      postcodeField.dataset.hlPostcodeWired = 'yes';
      postcodeField.addEventListener('input', schedulePostcodeLookup);
      postcodeField.addEventListener('change', performPostcodeLookup);
      postcodeField.addEventListener('blur', performPostcodeLookup);
    }

    var lookupButton = document.getElementById('hl_lookup_postcode');
    if (lookupButton && lookupButton.dataset.hlPostcodeWired !== 'yes') {
      lookupButton.dataset.hlPostcodeWired = 'yes';
      lookupButton.addEventListener('click', performPostcodeLookup);
    }

    var outdoorTemperature = document.getElementById('hl_outdoor_temp');
    if (outdoorTemperature && outdoorTemperature.dataset.hlManualWired !== 'yes') {
      outdoorTemperature.dataset.hlManualWired = 'yes';
      outdoorTemperature.addEventListener('input', markOutdoorTemperatureManual);
    }
    var altitude = document.getElementById('hl_property_altitude');
    if (altitude && altitude.dataset.hlAltitudeWired !== 'yes') {
      altitude.dataset.hlAltitudeWired = 'yes';
      altitude.addEventListener('input', recalculateAltitudeCorrection);
      altitude.addEventListener('change', recalculateAltitudeCorrection);
    }
    var groundTemperature = document.getElementById('hl_ground_temp');
    if (groundTemperature && groundTemperature.dataset.hlGroundWired !== 'yes') {
      groundTemperature.dataset.hlGroundWired = 'yes';
      groundTemperature.addEventListener('input', markGroundTemperatureManual);
    }
    refreshPostcodeLookupStatus();
  }

  window.lookupOutdoorDesignTemperatureV61 = performPostcodeLookup;

  function storedSurveyData() {
    try {
      return JSON.parse(localStorage.getItem('surveyWebData') || '{}') || {};
    } catch (error) {
      if (typeof showAppStatus === 'function') {
        showAppStatus('The autosaved survey is damaged and could not be restored. Import a JSON backup or continue with a new survey.', 'warning');
      }
      console.error('Could not restore autosaved survey:', error);
      return {};
    }
  }

  function showReviewNotes(notes) {
    if (!notes || !notes.length) return;
    var host = document.querySelector('.buttons') || document.body;
    var existing = document.getElementById('surveyReviewNotes');
    if (existing) existing.remove();
    var banner = document.createElement('div');
    banner.id = 'surveyReviewNotes';
    banner.className = 'app-status-message show';
    banner.setAttribute('role', 'alert');
    banner.textContent = notes.join(' ');
    banner.style.background = '#fff7ed';
    banner.style.borderColor = '#fed7aa';
    banner.style.color = '#7c2d12';
    host.insertAdjacentElement('afterend', banner);
  }

  function storedCombinedData() {
    try {
      var restored = window.SurveyPersistence.decodeWithReport(localStorage.getItem(STORAGE_KEY));
      // A saved survey that predates a calculation change must say so on screen.
      // The notes are held until the form has been rebuilt, otherwise the notice
      // is destroyed by the rebuild, and the shared status message is no good
      // either because the autosave banner overwrites it during load.
      pendingReviewNotes = restored.review;
      return restored.data;
    } catch (error) {
      if (typeof showAppStatus === 'function') {
        showAppStatus('Saved heat-loss details could not be restored. The current form is still usable.', 'warning');
      }
      console.error('Could not restore heat-loss data:', error);
      return {};
    }
  }

  function persistCombinedData() {
    if (!persistenceReady) return;
    var data = {};
    document.querySelectorAll('#radsForm [data-id]').forEach(function (field) {
      data[field.dataset.id] = field.value;
    });
    data._schemaVersion = window.SurveyPersistence.CURRENT_SCHEMA_VERSION;
    try {
      localStorage.setItem(STORAGE_KEY, window.SurveyPersistence.encode(data));
    } catch (error) {
      if (typeof showAppStatus === 'function') {
        showAppStatus('Could not save heat-loss details. Browser storage may be full; export JSON now.', 'warning');
      }
      console.error('Could not save heat-loss data:', error);
    }
  }

  function restoreValues(data) {
    Object.entries(data || {}).forEach(function (entry) {
      var field = document.querySelector('[data-id="' + CSS.escape(entry[0]) + '"]');
      if (!field) return;
      if (field.tagName === 'SELECT' &&
          (field.id === 'hl_default_wall' || /_wall_type$/.test(field.id) && !/_internal_wall_type$/.test(field.id)) &&
          entry[1] && !Array.prototype.some.call(field.options, function (option) { return option.value === entry[1]; })) {
        var retired = new Option('Review required: ' + entry[1], entry[1]);
        retired.disabled = true;
        field.add(retired);
      }
      if (field.tagName === 'SELECT' && /_new_size_2$/.test(field.id)) {
        if (entry[1]) field.dataset.restoredValue = entry[1];
        else delete field.dataset.restoredValue;
      }
      if (/_new_size(?:_2)?$/.test(field.id) && entry[1] &&
          entry[1] !== NO_NEW_RADIATOR_SELECTION) {
        field.dataset.userSelected = 'yes';
      }
      field.value = entry[0] === 'hl_default_internal_wall'
        ? normaliseDefaultInternalWall(entry[1]) : entry[1];
      if (/_internal_wall_count$/.test(entry[0])) {
        // Preserve recorded choices (including zero) and retain the provenance of
        // new automatic suggestions across reloads and form rebuilds.
        field.dataset.hlCountManual = data[entry[0] + '_mode'] === 'automatic' ||
          field.value === '' ? 'no' : 'yes';
      }
    });
    migrateOldHeatLossValues(data || {});
  }

  function auditSurveyRecordValue(sourceId, auditId) {
    return stringValue(sourceId) || stringValue(auditId);
  }

  function syncDerivedAuditSurveyRecord() {
    [
      { source: 'site_surveyor', audit: 'hl_surveyor_name' },
      { source: 'site_date', audit: 'hl_survey_date' },
      { source: 'r_job', audit: 'hl_survey_reference' }
    ].forEach(function (mapping) {
      setValue(mapping.audit, stringValue(mapping.source));
    });
  }

  function migrateLegacyAuditSurveyRecord() {
    [
      { source: 'site_surveyor', audit: 'hl_surveyor_name' },
      { source: 'site_date', audit: 'hl_survey_date' },
      { source: 'r_job', audit: 'hl_survey_reference' }
    ].forEach(function (mapping) {
      var source = document.getElementById(mapping.source);
      var audit = document.getElementById(mapping.audit);
      if (source && audit && !String(source.value || '').trim() &&
          String(audit.value || '').trim()) {
        source.value = audit.value;
      }
    });
  }

  function wireDerivedAuditSurveyRecord() {
    ['site_surveyor', 'site_date', 'r_job'].forEach(function (id) {
      var field = document.getElementById(id);
      if (!field || field.dataset.hlAuditRecordWired === 'yes') return;
      field.dataset.hlAuditRecordWired = 'yes';
      ['input', 'change'].forEach(function (eventName) {
        field.addEventListener(eventName, function () {
          syncDerivedAuditSurveyRecord();
          persistCombinedData();
        });
      });
    });
  }

  function migrateOldHeatLossValues(data) {
    if (data.hl_property_age_source === 'Official EPC' ||
        data.hl_property_age_source === 'EPC developer data') {
      setValue('hl_property_age_source', 'Unknown');
    }
    if (!stringValue('hl_radiator_temperature')) {
      var oldTemperature = Number(data.hl_flow_temp || data.front_boiler_temp);
      if (Number.isFinite(oldTemperature) && oldTemperature > 0) {
        setValue('hl_radiator_temperature', String(Math.min(75, Math.max(45,
          Math.round(oldTemperature / 5) * 5))));
      }
    }
    allRoomNames().forEach(function (roomName) {
      var key = roomKeyFromName(roomName);
      var oldWall = data['hl_' + key + '_wall_preset'];
      var oldWindow = data['hl_' + key + '_window_preset'];
      var oldInternalWall = data['hl_' + key + '_internal_wall_type'];
      var internalWallMigration = {
        'None': 'No internal wall included',
        'Single brick wall': 'Unheated space, single brick',
        'Stud and plasterboard': 'Unheated space, stud and plasterboard'
      };
      if (internalWallMigration[oldInternalWall]) {
        setValue('hl_' + key + '_internal_wall_type', internalWallMigration[oldInternalWall]);
      }
      if (!stringValue('hl_' + key + '_wall_type') && oldWall) {
        if (VALUES.externalWall[oldWall] != null) {
          setValue('hl_' + key + '_wall_type', oldWall);
        }
      }
      if (!stringValue('hl_' + key + '_window_type') && oldWindow) {
        if (oldWindow === 'Single glazing') {
          setValue('hl_' + key + '_window_type',
            'Single-glazed window, PVC or wood frame');
        } else if (oldWindow.toLowerCase().includes('double')) {
          setValue('hl_' + key + '_window_type',
            'Double-glazed window, pre-regulation, 12mm gap');
        }
      }
      var windowMigration = {
        'Single glazing': 'Single-glazed window, PVC or wood frame',
        'Single glazing with secondary glazing':
          'Single glazing with secondary glazing, normal emissivity',
        'Older standard double glazing':
          'Double-glazed window, pre-regulation, 12mm gap',
        // Older vague labels cannot prove a product U-value. They are mapped
        // to conservative RdSAP defaults and the calculation-version review
        // tells the surveyor to verify the glazing installation date/evidence.
        'Modern low-E double glazing':
          'Double or triple glazed window, 2002 to 2021',
        'Triple glazing': 'Double or triple glazed window, 2002 to 2021',
        'Rooflight, double glazed':
          'Double or triple glazed window, 2002 to 2021',
        'Double glazing': 'Double-glazed window, pre-regulation, 12mm gap'
      };
      var storedWindow = data['hl_' + key + '_window_type'];
      if (windowMigration[storedWindow]) {
        setValue('hl_' + key + '_window_type', windowMigration[storedWindow]);
      }
      var rooflightMigration = {
        'Rooflight, double glazed':
          'Double or triple glazed roof window, 2002 to 2021',
        'Single glazing': 'Single-glazed roof window'
      };
      var storedRooflight = data['hl_' + key + '_rooflight_type'];
      if (rooflightMigration[storedRooflight]) {
        setValue('hl_' + key + '_rooflight_type', rooflightMigration[storedRooflight]);
      }
      if (data['hl_' + key + '_roof_exposed'] === 'Yes' &&
          !data['hl_' + key + '_loft_type']) {
        setValue('hl_' + key + '_loft_type', 'Plasterboard with 100mm insulation');
      }
      if (data['hl_' + key + '_floor_exposed'] === 'Yes' &&
          !data['hl_' + key + '_floor_type']) {
        setValue('hl_' + key + '_floor_type', 'Insulated solid ground floor');
      }
      if (data['hl_' + key + '_floor_type'] === 'Uninsulated ground or exposed floor') {
        setValue('hl_' + key + '_floor_type', 'Uninsulated solid ground floor');
      }
      if (data['hl_' + key + '_floor_type'] === 'Insulated ground floor') {
        setValue('hl_' + key + '_floor_type', 'Insulated solid ground floor');
      }
      // External door labels were replaced by the RdSAP 10 Table 26 values.
      // The older list mixed internal-door U-values and a notional target into
      // an external-door control, so every saved value needs an explicit route.
      var doorMigration = {
        'Solid timber door': 'External door, age bands A to J',
        'Solid timber door, 25% single glazed': 'External door, age bands A to J',
        'Solid timber door, 50% single glazed': 'External door, age bands A to J',
        'Insulated external door': 'External door, age band L (England, Wales or NI)',
        'Modern composite door': 'External door, age band M',
        'High-performance insulated door': 'External door, age band M',
        'Uninsulated external door': 'External door, age bands A to J',
        'Uninsulated external door, age band K': 'External door, age band K',
        'Insulated external door, age band L':
          'External door, age band L (England, Wales or NI)',
        'Insulated external door, age band M': 'External door, age band M'
      };
      var storedDoor = data['hl_' + key + '_door_type'];
      if (doorMigration[storedDoor]) {
        setValue('hl_' + key + '_door_type', doorMigration[storedDoor]);
      }
      var ventilationModeId = 'hl_' + key + '_ventilation_mode';
      var manualAchId = 'hl_' + key + '_manual_ach';
      var oldAirChange = data['hl_' + key + '_air_change'];
      if (!stringValue(ventilationModeId)) {
        if (oldAirChange === 'Draughty room' || oldAirChange === 'Very draughty room') {
          setValue(ventilationModeId, 'Manual override');
          if (!stringValue(manualAchId)) {
            setValue(manualAchId, VALUES.airChange[oldAirChange]);
          }
        } else {
          setValue(ventilationModeId, 'Automatic');
        }
      }
      if (!stringValue('hl_' + key + '_ventilation_device')) {
        setValue('hl_' + key + '_ventilation_device', 'No additional vent or flue');
      }
    });
  }

  function applyDefaults() {
    if (!stringValue('r_ceiling')) setValue('r_ceiling', 2.4);
    if (!stringValue('hl_outdoor_temp')) setValue('hl_outdoor_temp', -3);
    if (!stringValue('hl_bridge_pct')) setValue('hl_bridge_pct', 10);
    if (!stringValue('hl_ground_temp')) setValue('hl_ground_temp', 10);
    if (!stringValue('hl_property_age_band')) setValue('hl_property_age_band', 'Unknown');
    if (!stringValue('hl_property_age_source')) setValue('hl_property_age_source', 'Unknown');
    if (!stringValue('hl_bridge_method')) setValue('hl_bridge_method', 'Percentage');
    if (!stringValue('hl_ventilation_age_category')) setValue('hl_ventilation_age_category', '');
    if (!stringValue('hl_exposed_location')) setValue('hl_exposed_location', '1');
    if (!stringValue('hl_reheat_factor')) setValue('hl_reheat_factor', '1');
    if (!stringValue('hl_high_ceiling_factor')) setValue('hl_high_ceiling_factor', '1');
    if (!stringValue('hl_ventilation_system')) {
      setValue('hl_ventilation_system', 'Natural ventilation');
    }
    if (!stringValue('hl_mvhr_efficiency')) setValue('hl_mvhr_efficiency', 75);
    if (!window.RadiatorSizing.SUPPORTED_FLOW_TEMPERATURES.map(String)
        .includes(stringValue('hl_radiator_temperature'))) {
      setValue('hl_radiator_temperature', 75);
    }
    if (!stringValue('hl_radiator_connection')) setValue('hl_radiator_connection', 'BBOE');
    if (!stringValue('hl_radiator_plan')) {
      setValue('hl_radiator_plan', 'Room by room');
    }
    setValue('front_boiler_temp', stringValue('hl_radiator_temperature'));
    var propertyDefaults = {
      hl_default_wall: '',
      hl_default_window: 'Older standard double glazing',
      hl_internal_door_type: 'Plywood-faced hollow-core internal door, survey default'
    };
    Object.entries(propertyDefaults).forEach(function (entry) {
      if (!stringValue(entry[0])) setValue(entry[0], entry[1]);
    });
    var migrateTemperatureDefaults = stringValue('hl_temperature_defaults_v62') !== 'yes';
    var migrateSimplifiedTemperatureDefaults =
      stringValue('hl_temperature_defaults_v64') !== 'yes';
    var migrateAgeTemperatureDefaults =
      stringValue('hl_temperature_defaults_v65') !== 'yes';
    allRoomNames().forEach(function (roomName) {
      var key = roomKeyFromName(roomName);
      var ageBand = stringValue('hl_property_age_band') || 'Unknown';
      var newIndoorDefault = targetTemperatureForAge(roomName, ageBand);
      var currentIndoorTemperature = stringValue('hl_' + key + '_indoor_temp');
      if (migrateTemperatureDefaults && currentIndoorTemperature === '20' &&
          previousTargetTemperature(roomName) === 20 &&
          newIndoorDefault !== 20) {
        setValue('hl_' + key + '_indoor_temp', newIndoorDefault);
      }
      if (migrateSimplifiedTemperatureDefaults &&
          Number(currentIndoorTemperature) === previousTargetTemperatureForAge(roomName, ageBand) &&
          newIndoorDefault !== previousTargetTemperatureForAge(roomName, ageBand)) {
        setValue('hl_' + key + '_indoor_temp', newIndoorDefault);
      }
      if (migrateAgeTemperatureDefaults &&
          Number(currentIndoorTemperature) === targetTemperature(roomName) &&
          newIndoorDefault !== targetTemperature(roomName)) {
        setValue('hl_' + key + '_indoor_temp', newIndoorDefault);
      }
      var defaults = {
        indoor_temp: newIndoorDefault,
        wall_type: '',
        internal_door_count: '0',
        window_count: '0',
        window_type: 'Older standard double glazing',
        door_count: '0',
        door_type: 'No external door',
        internal_adjacent_space: 'Standard',
        building_part: 'Main dwelling',
        element_age_band: 'Unknown',
        assumption_quality: 'General default',
        ventilation_mode: 'Automatic',
        ventilation_device: 'No additional vent or flue',
        chimney_restricted: 'No',
        radiator_installation: '1',
        radiator_finish: '1',
        rooflight_type: 'No rooflights',
        rad_max_height: 'Any',
        rad_panel_type: 'Any'
      };
      if (!stringValue('hl_' + key + '_window_count') &&
          numberValue('hl_' + key + '_window_area', 0) > 0) {
        setValue('hl_' + key + '_window_count', '1');
      }
      if (!stringValue('hl_' + key + '_door_count') &&
          numberValue('hl_' + key + '_door_area', 0) > 0) {
        setValue('hl_' + key + '_door_count', '1');
      }
      Object.entries(defaults).forEach(function (entry) {
        var id = 'hl_' + key + '_' + entry[0];
        if (!stringValue(id)) setValue(id, entry[1]);
      });
      if (!stringValue('rad_' + key + '_ex_quantity')) {
        setValue('rad_' + key + '_ex_quantity', '1');
      }
      if (!stringValue('hl_' + key + '_rad_quantity')) {
        setValue('hl_' + key + '_rad_quantity', String(Math.max(1,
          Math.min(2, Math.round(numberValue('rad_' + key + '_ex_quantity', 1)) || 1))));
      }
      if (!stringValue('rad_' + key + '_outcome')) {
        setValue('rad_' + key + '_outcome', 'New radiator required');
      }
      if (stringValue('rad_' + key + '_outcome') ===
          'Replace existing radiator like for like') {
        setValue('rad_' + key + '_outcome', 'New radiator required');
      }
    });
    setValue('hl_temperature_defaults_v62', 'yes');
    setValue('hl_temperature_defaults_v64', 'yes');
    setValue('hl_temperature_defaults_v65', 'yes');
    if (!stringValue('hl_applied_age_band')) {
      setValue('hl_applied_age_band', stringValue('hl_property_age_band') || 'Unknown');
    }
  }

  function applyPropertyConstructionDefaults() {
    var defaults = {
      wall_type: stringValue('hl_default_wall'),
      internal_wall_type: stringValue('hl_default_internal_wall'),
      window_type: stringValue('hl_default_window')
    };
    var changes = [];
    var invalidChoice = false;
    if (defaults.wall_type === window.WallPresets.KNOWN) {
      defaults.wall_known_u = stringValue('hl_default_wall_known_u');
      defaults.wall_known_u_source = stringValue('hl_default_wall_known_u_source');
    }
    if (defaults.wall_type === window.WallPresets.KNOWN &&
        window.WallPresets.resolve(defaults.wall_type, {
          knownU: stringValue('hl_default_wall_known_u'), source: stringValue('hl_default_wall_known_u_source')
        }).issue) {
      window.alert('Record a valid default wall U-value and its source before applying it. No room selections have been changed.');
      return;
    }
    allRoomNames().forEach(function (roomName) {
      var key = roomKeyFromName(roomName);
      Object.entries(defaults).forEach(function (entry) {
        if (!entry[1]) return;
        var id = 'hl_' + key + '_' + entry[0];
        var field = document.getElementById(id);
        if (!field) return;
        // Validate every target before changing any room. A select silently
        // clears itself when assigned a value it does not offer.
        var available = field.tagName !== 'SELECT' || Array.prototype.some.call(field.options, function (option) {
          return option.value === entry[1] && !option.disabled;
        });
        if (!available) {
          invalidChoice = true;
          return;
        }
        if (field.value !== entry[1]) {
          changes.push({ id: id, value: entry[1], previous: field.value });
        }
      });
    });
    if (invalidChoice) {
      window.alert('A property construction choice is not available in a room. No room selections have been changed.');
      return;
    }
    var replacingExisting = changes.some(function (change) { return change.previous !== ''; });
    if (replacingExisting && !window.confirm(
      'This will replace existing room construction choices for external walls, internal walls or windows wherever a property default is selected. Wall counts, dimensions and temperatures will not be changed. Continue?')) {
      return;
    }
    changes.forEach(function (change) { setValue(change.id, change.value); });

    calculateHeatLoss();
    if (typeof update === 'function') update();
    persistCombinedData();
  }

  function wirePropertyDefaults() {
    var button = document.getElementById('hl_apply_defaults');
    if (button && button.dataset.hlDefaultsWired !== 'yes') {
      button.dataset.hlDefaultsWired = 'yes';
      button.addEventListener('click', applyPropertyConstructionDefaults);
    }
    var ageField = document.getElementById('hl_property_age_band');
    if (ageField && ageField.dataset.hlAgeWired !== 'yes') {
      ageField.dataset.hlAgeWired = 'yes';
      ageField.addEventListener('change', function () {
        var oldAge = stringValue('hl_applied_age_band') || 'Unknown';
        var newAge = ageField.value || 'Unknown';
        allRoomNames().forEach(function (roomName) {
          var id = 'hl_' + roomKeyFromName(roomName) + '_indoor_temp';
          if (numberValue(id, 0) === targetTemperatureForAge(roomName, oldAge)) {
            setValue(id, targetTemperatureForAge(roomName, newAge));
          }
        });
        setValue('hl_applied_age_band', newAge);
        calculateHeatLoss();
        persistCombinedData();
      });
    }
  }

  function estimatedWallLength(length, width, wallCount) {
    return window.HeatLossCalculations.estimatedWallLength(length, width, wallCount);
  }

  function remainingInternalWallLength(length, width, exposedWallLength) {
    return window.HeatLossCalculations.remainingInternalWallLength(
      length, width, exposedWallLength
    );
  }

  function mappedValue(group, selected) {
    var value = VALUES[group][selected];
    return Number.isFinite(value) ? value : 0;
  }

  // RdSAP 10 §5.13 Table 20: use the A to G as-built benchmark only.
  // Later as-built ratings assume insulation not evidenced by this selection.
  function floorRating(type, age) {
    if (type !== 'Uninsulated exposed floor') return { u: mappedValue('floor', type) };
    if (/^[A-G]$/.test(age)) return { u: 1.2, source: 'RdSAP 10 Table 20, A to G as-built estimate' };
    return {
      u: mappedValue('floor', type), source: 'Legacy estimate, verify construction',
      warning: 'Uninsulated exposed floor: U 0.70 is a legacy estimate outside confirmed age bands A to G. Verify the floor construction before sizing.'
    };
  }

  function radiatorOutputFactor(key) {
    var installation = numberValue('hl_' + key + '_radiator_installation', 1);
    var finish = numberValue('hl_' + key + '_radiator_finish', 1);
    installation = installation > 0 && installation <= 1 ? installation : 1;
    finish = finish > 0 && finish <= 1 ? finish : 1;
    return installation * finish;
  }

  function radiatorConnectionOutputFactor() {
    return window.HeatLossCalculations.radiatorConnectionOutputFactor(
      stringValue('hl_radiator_connection') || 'BBOE'
    );
  }

  function effectiveRadiatorOutputFactor(key) {
    return radiatorOutputFactor(key) * radiatorConnectionOutputFactor();
  }

  function internalWallTemperatureFactor(selected) {
    return String(selected || '').indexOf('Unheated space') === 0 ? 0.5 : 0;
  }

  function isHeatedInternalWall(selected) {
    return String(selected || '').indexOf('Heated room') === 0;
  }

  function floorTemperatureDifference(floorType, indoor, outdoor, ground, adjacentTemperature) {
    return window.HeatLossCalculations.floorTemperatureDifference(
      floorType, indoor, outdoor, ground, adjacentTemperature
    );
  }

  function stelradCorrectionFactor(deltaT) {
    return window.RadiatorSizing.correctionFactor(deltaT, STELRAD_CORRECTION_FACTORS);
  }

  function stelradModel(type, height) {
    return STELRAD_ELITE_MODELS.find(function (model) {
      return model.type === type && model.height === Number(height || 600);
    });
  }

  function stelradOutput(type, width, correctionFactor, height) {
    var model = stelradModel(type, height || 600);
    return window.RadiatorSizing.output(model, width, correctionFactor);
  }

  function minimumStelradFallback(correctionFactor, filters, requiredWatts) {
    var model = STELRAD_ELITE_MODELS.find(function (candidate) {
      return candidate.type === 'K1' && candidate.height === 450 &&
        candidate.widths.includes(400);
    });
    if (!model || (filters.maxHeight && model.height > filters.maxHeight) ||
        (filters.maxWidth && 400 > filters.maxWidth) ||
        (filters.panelType && filters.panelType !== 'Any' &&
          filters.panelType !== model.type)) {
      return null;
    }
    var watts = model.wattsPerMetre * 0.4 * correctionFactor *
      (Number(filters.outputFactor) || 1);
    return {
      type: model.type,
      height: model.height,
      width: 400,
      watts: watts,
      unitWatts: watts,
      quantity: 1,
      ratedWatts: model.wattsPerMetre * 0.4,
      oversizePercent: (watts / requiredWatts - 1) * 100,
      minimumSizeFallback: true,
      size: '450(h) x 400(w) K1'
    };
  }

  function roomIsBathroom(roomName) {
    return isBathroomRoomName(roomName);
  }

  function sortRadiatorOptions(options, filters) {
    return options.sort(function (a, b) {
      if (filters.preferredWidth) {
        var aDistance = Math.abs(a.width - filters.preferredWidth);
        var bDistance = Math.abs(b.width - filters.preferredWidth);
        if (aDistance !== bDistance) return aDistance - bDistance;
      }
      return a.height - b.height || a.width - b.width || a.type.localeCompare(b.type) ||
        a.size.localeCompare(b.size);
    });
  }

  function mysonFanConvectorOptions(deltaT, filters, roomName) {
    if (window.MysonFanConvectors.output('Myson Kickspace 500', deltaT) === null) return [];
    var bathroom = roomIsBathroom(roomName);
    return MYSON_FAN_CONVECTOR_MODELS.filter(function (model) {
      if (bathroom !== Boolean(model.bathroomOnly)) return false;
      if (filters.maxHeight && model.height > filters.maxHeight) return false;
      if (filters.maxWidth && model.width > filters.maxWidth) return false;
      return !filters.panelType || filters.panelType === 'Any';
    }).map(function (model) {
      var watts = window.MysonFanConvectors.output(model.size, deltaT) *
        (Number(filters.outputFactor) || 1);
      return {
        type: model.type,
        height: model.height,
        width: model.width,
        watts: watts,
        unitWatts: watts,
        quantity: 1,
        ratedWatts: model.wattsAtDt50,
        manufacturer: 'Myson',
        fanConvector: true,
        bathroomOnly: Boolean(model.bathroomOnly),
        size: model.size
      };
    });
  }

  function stelradIndividualOptions(correctionFactor, filters, roomName, deltaT,
    newInstallation) {
    filters = filters || {};
    var options = [];
    STELRAD_ELITE_MODELS.forEach(function (model) {
      // 500 mm high models are retained for an existing-radiator assessment,
      // but cannot be selected for a new installation.
      if (newInstallation && model.height === 500) return;
      if (filters.maxHeight && model.height > filters.maxHeight) return;
      if (filters.panelType && filters.panelType !== 'Any' &&
          model.type !== filters.panelType) return;
      model.widths.forEach(function (width) {
        if (filters.maxWidth && width > filters.maxWidth) return;
        var watts = model.wattsPerMetre * (width / 1000) * correctionFactor *
          (Number(filters.outputFactor) || 1);
        options.push({
          type: model.type,
          height: model.height,
          width: width,
          watts: watts,
          unitWatts: watts,
          quantity: 1,
          ratedWatts: model.wattsPerMetre * (width / 1000),
          manufacturer: 'Stelrad',
          size: model.height + '(h) x ' + width + '(w) ' + model.type
        });
      });
    });
    options = options.concat(mysonFanConvectorOptions(deltaT, filters, roomName));
    return sortRadiatorOptions(options, filters);
  }

  function suitableStelradOptions(requiredWatts, correctionFactor, filters, quantity,
    roomName, deltaT) {
    filters = filters || {};
    quantity = Math.max(1, Math.round(Number(quantity) || 1));
    if (requiredWatts <= 0) return [];
    var options = window.RadiatorSizing.suitableOptions(
      requiredWatts,
      stelradIndividualOptions(correctionFactor, filters, roomName, deltaT, true),
      quantity
    );
    var minimumFallback = quantity === 1
      ? minimumStelradFallback(correctionFactor, filters, requiredWatts)
      : null;
    if (!options.length && minimumFallback && requiredWatts < minimumFallback.watts) {
      options.push(minimumFallback);
    }
    return sortRadiatorOptions(options, filters);
  }

  function suitableStelradPairData(requiredWatts, correctionFactor, filters, roomName,
    deltaT) {
    return window.RadiatorSizing.suitablePairs(
      requiredWatts,
      stelradIndividualOptions(correctionFactor, filters, roomName, deltaT, true)
    );
  }

  function legacyPairSize(selection) {
    var match = String(selection || '').match(/^2\s+x\s+(.+)$/i);
    return match ? match[1] : String(selection || '');
  }

  // Keep the bathroom LV discoverable without treating it as an automatic
  // recommendation or inventing capacity outside the manufacturer's tables.
  function bathroomLvDisplayOptions(options, requiredWatts, deltaT, filters, roomName, otherWatts) {
    if (!roomIsBathroom(roomName)) return options;
    var model = MYSON_FAN_CONVECTOR_MODELS.find(function (row) { return row.bathroomOnly; });
    var publishedOutput = window.MysonFanConvectors.output(model.size, deltaT);
    var watts = publishedOutput === null ? 0 : publishedOutput * (Number(filters.outputFactor) || 1);
    var combined = watts + (Number(otherWatts) || 0);
    var reason = publishedOutput === null ? 'output unverified at this design temperature'
      : (filters.maxHeight && model.height > filters.maxHeight) ||
        (filters.maxWidth && model.width > filters.maxWidth) ||
        (filters.panelType && filters.panelType !== 'Any')
        ? 'does not fit recorded size/type limits'
        : combined < requiredWatts ? 'below required output' : '';
    var lv = Object.assign({}, model, {
      watts: watts, unitWatts: watts, ratedWatts: model.wattsAtDt50,
      quantity: 1, manufacturer: 'Myson', fanConvector: true,
      bathroomLvChoice: true, outputUnverified: publishedOutput === null,
      unavailableReason: reason, disabled: Boolean(reason && reason !== 'below required output'),
      oversizePercent: Math.max(0, (combined / requiredWatts - 1) * 100),
      oversizeAlternative: combined > requiredWatts * 1.5 + 0.01
    });
    var existing = options.find(function (option) { return option.size === model.size; });
    if (existing) lv = Object.assign({}, existing, lv);
    return options.filter(function (option) { return option.size !== model.size; }).concat(lv);
  }

  // The recorded existing radiator is a summary object, not a catalogue row, so it
  // may carry no height/width of its own. Both are needed for the dropdown's
  // height grouping and sorting, so recover them from the size label when absent.
  function existingReplacementOption(existingRadiator) {
    if (!existingRadiator || existingRadiator.complete === false ||
        existingRadiator.quantity !== 1 || existingRadiator.customOutput ||
        !existingRadiator.size) return null;
    var label = String(existingRadiator.size);
    var heightMatch = label.match(/(\d+)\s*\(h\)/i) || label.match(/^\s*(\d+)/);
    var widthMatch = label.match(/x\s*(\d+)/i);
    var option = Object.assign({}, existingRadiator, {
      height: Number(existingRadiator.height) || Number(heightMatch && heightMatch[1]) || 0,
      width: Number(existingRadiator.width) || Number(widthMatch && widthMatch[1]) || 0,
      existingReplacement: true
    });
    delete option.minimumSizeFallback;
    return option;
  }

  function recommendStelradElite(requiredWatts, indoor, currentSelection, key, roomName,
    existingReplacement, forceSingle) {
    var temperature = window.RadiatorSizing.meanWaterDeltaT({
      flow: Number(stringValue('hl_radiator_temperature')) || 75, room: indoor
    });
    var flow = temperature.meanWater + temperature.drop / 2;
    var returnTemperature = flow - temperature.drop;
    var meanWater = temperature.meanWater;
    var deltaT = temperature.deltaT;
    var correctionFactor = stelradCorrectionFactor(deltaT);
    var validTemperature = temperature.usable;
    var filters = {
      maxHeight: Number(stringValue('hl_' + key + '_rad_max_height')) || 0,
      maxWidth: numberValue('hl_' + key + '_rad_max_width', 0),
      preferredWidth: numberValue('hl_' + key + '_rad_preferred_width', 0),
      panelType: stringValue('hl_' + key + '_rad_panel_type') || 'Any',
      outputFactor: effectiveRadiatorOutputFactor(key)
    };
    var quantityChoice = stringValue('hl_' + key + '_rad_quantity') || 'Automatic';
    var currentFirstSize = legacyPairSize(currentSelection);
    var currentSecondField = document.getElementById('rad_' + key + '_new_size_2');
    var currentSecondSize = stringValue('rad_' + key + '_new_size_2') ||
      (currentSecondField && currentSecondField.dataset.restoredValue) || '';
    if (!currentSecondSize && String(currentSelection || '').match(/^2\s+x\s+/i)) {
      currentSecondSize = currentFirstSize;
    }
    var options = [];
    var secondOptions = [];
    var selectedFirst = null;
    var selectedSecond = null;
    var selected = null;
    var pairCount = 0;
    var usesTwo = false;
    if (validTemperature) {
      var singleOptions = suitableStelradOptions(
        requiredWatts, correctionFactor, filters, 1, roomName, deltaT
      );
      // An adequate existing radiator remains the default, and its recorded size
      // stays selectable for a like-for-like replacement. The surveyor can also
      // see the catalogue sizes that meet the calculated load, so a replacement
      // can be sized deliberately rather than being limited to the old emitter.
      var existingOnly = existingReplacementOption(existingReplacement);
      var recommendedSingleOptions = existingOnly
        ? singleOptions.filter(function (option) {
          return option.size !== existingOnly.size;
        })
        : singleOptions;
      usesTwo = !forceSingle && !existingOnly && (quantityChoice === '2' ||
        (quantityChoice === 'Automatic' && !singleOptions.length));
      if (!usesTwo) {
        options = existingOnly ? [existingOnly].concat(recommendedSingleOptions) : singleOptions;
        selectedFirst = options.find(function (option) {
          return option.size === currentFirstSize;
        }) || options.find(function (option) {
          return option.height === 600 && option.type === 'K2';
        }) || options.reduce(function (closest, option) {
          return !closest || option.watts < closest.watts ? option : closest;
        }, null);
        selected = selectedFirst;
      } else {
        var pairData = suitableStelradPairData(requiredWatts, correctionFactor, filters,
          roomName, deltaT);
        pairCount = pairData.pairs.length;
        options = pairData.units;
        var currentFirst = options.find(function (option) {
          return option.size === currentFirstSize;
        });
        var currentSecond = options.find(function (option) {
          return option.size === currentSecondSize;
        });
        var currentWatts = currentFirst && currentSecond
          ? currentFirst.watts + currentSecond.watts
          : 0;
        var currentPairValid = currentWatts >= requiredWatts &&
          currentWatts <= requiredWatts * 1.5 + 0.01;
        var bestPair = currentPairValid
          ? { first: currentFirst, second: currentSecond, watts: currentWatts }
          : pairData.pairs.find(function (pair) {
            return currentFirst &&
              (pair.first.size === currentFirst.size || pair.second.size === currentFirst.size);
          }) || pairData.pairs[0];
        if (bestPair) {
          selectedFirst = currentPairValid
            ? currentFirst
            : bestPair.first.size === (currentFirst && currentFirst.size)
              ? bestPair.first
              : bestPair.second.size === (currentFirst && currentFirst.size)
                ? bestPair.second
                : bestPair.first;
          secondOptions = options.filter(function (option) {
            var combined = selectedFirst.watts + option.watts;
            return combined >= requiredWatts && combined <= requiredWatts * 1.5 + 0.01;
          });
          selectedSecond = currentPairValid
            ? currentSecond
            : secondOptions.find(function (option) {
              return option.size === currentSecondSize;
            }) || secondOptions.reduce(function (closest, option) {
              return !closest || option.watts < closest.watts ? option : closest;
            }, null);
          if (selectedSecond) {
            selected = {
              first: selectedFirst,
              second: selectedSecond,
              watts: selectedFirst.watts + selectedSecond.watts,
              size: selectedFirst.size + ' + ' + selectedSecond.size,
              quantity: 2,
              oversizePercent: Math.max(0,
                (selectedFirst.watts + selectedSecond.watts - requiredWatts) /
                requiredWatts * 100)
            };
          }
        }
      }
    }
    var displayOptions = options.slice();
    var displaySecondOptions = secondOptions.slice();
    if (validTemperature && requiredWatts > 0) {
      var catalogue = stelradIndividualOptions(correctionFactor, filters, roomName, deltaT, true);
      var firstField = document.getElementById('rad_' + key + '_new_size');
      var manualFirst = firstField && firstField.dataset.userSelected === 'yes';
      var manualSecond = currentSecondField && currentSecondField.dataset.userSelected === 'yes';
      if (!usesTwo) {
        displayOptions = window.RadiatorSizing.closestReplacementChoices(requiredWatts, options, catalogue);
        displayOptions = bathroomLvDisplayOptions(displayOptions, requiredWatts, deltaT, filters, roomName);
        var manualSingle = manualFirst && displayOptions.find(function (option) {
          return option.size === currentFirstSize && !option.disabled;
        });
        if (manualSingle) selected = selectedFirst = manualSingle;
      } else {
        displayOptions = window.RadiatorSizing.closestPairChoices(requiredWatts, options, catalogue);
        displayOptions = bathroomLvDisplayOptions(displayOptions, requiredWatts, deltaT, filters,
          roomName, selectedSecond && selectedSecond.watts);
        var manualPairFirst = (manualFirst || manualSecond) && displayOptions.find(function (option) {
          return option.size === currentFirstSize && !option.disabled;
        });
        var displayedFirst = manualPairFirst || selectedFirst;
        if (displayedFirst) {
          var normalPartners = catalogue.filter(function (option) {
            var combined = displayedFirst.watts + option.watts;
            return combined >= requiredWatts && combined <= requiredWatts * 1.5 + 0.01;
          });
          displaySecondOptions = window.RadiatorSizing.closestReplacementChoices(
            requiredWatts, normalPartners, catalogue, { otherWatts: displayedFirst.watts });
          displaySecondOptions = bathroomLvDisplayOptions(displaySecondOptions, requiredWatts, deltaT,
            filters, roomName, displayedFirst.watts);
          if (manualPairFirst) {
            var displayedSecond = displaySecondOptions.find(function (option) {
              return option.size === currentSecondSize && !option.disabled;
            }) || displaySecondOptions.filter(function (option) { return !option.disabled; }).reduce(function (closest, option) {
              return !closest || option.watts < closest.watts ? option : closest;
            }, null);
            if (displayedSecond) {
              selectedFirst = displayedFirst;
              selectedSecond = displayedSecond;
              selected = {
                first: selectedFirst, second: selectedSecond,
                watts: selectedFirst.watts + selectedSecond.watts,
                size: selectedFirst.size + ' + ' + selectedSecond.size, quantity: 2,
                oversizePercent: Math.max(0, (selectedFirst.watts + selectedSecond.watts -
                  requiredWatts) / requiredWatts * 100)
              };
            }
          }
        }
      }
    }
    if (requiredWatts > 0 && !validTemperature) {
      displayOptions = bathroomLvDisplayOptions(displayOptions, requiredWatts, deltaT, filters, roomName);
    }
    if (requiredWatts > 0 && usesTwo && !displaySecondOptions.length) {
      displaySecondOptions = bathroomLvDisplayOptions(displaySecondOptions, requiredWatts, deltaT, filters,
        roomName, selectedFirst && selectedFirst.watts);
    }
    return {
      flow: flow,
      returnTemperature: returnTemperature,
      meanWater: meanWater,
      nominalDeltaT: flow - 25,
      deltaT: deltaT,
      correctionFactor: correctionFactor,
      filters: filters,
      quantityChoice: quantityChoice,
      usesTwo: usesTwo,
      options: options,
      secondOptions: secondOptions,
      displayOptions: displayOptions,
      displaySecondOptions: displaySecondOptions,
      selectedFirst: selectedFirst,
      selectedSecond: selectedSecond,
      pairCount: pairCount,
      selected: selected,
      tabulated: temperature.tabulated,
      temperatureWarning: !validTemperature
    };
  }

  function recommendedSystemOutputKw(radiatorOutputWatts) {
    return window.RadiatorSizing.recommendedSystemOutputKw(radiatorOutputWatts);
  }
  window.stelradEliteSizingV63 = {
    wattsPerMetre: STELRAD_ELITE_WATTS_PER_METRE_600,
    models: STELRAD_ELITE_MODELS,
    correctionFactor: stelradCorrectionFactor,
    output: stelradOutput,
    suitableOptions: suitableStelradOptions,
    recommendedSystemOutputKw: recommendedSystemOutputKw
  };

  function radiatorOutcomeForRoom(key) {
    if (stringValue('hl_radiator_plan') === 'Customer refused all') {
      return 'Customer refused';
    }
    var outcome = stringValue('rad_' + key + '_outcome');
    return outcome === 'Replace existing radiator like for like'
      ? 'New radiator required'
      : outcome || 'New radiator required';
  }

  function currentRadiatorDesign(indoor) {
    return window.RadiatorSizing.meanWaterDeltaT({
      flow: Number(stringValue('hl_radiator_temperature')) || 75, room: indoor
    });
  }

  function currentRadiatorDeltaT(indoor) {
    return currentRadiatorDesign(indoor).deltaT;
  }

  function recordCustomOutputBasis(key, indoor, index) {
    var suffix = index > 1 ? '_' + index : '';
    var field = document.getElementById('rad_' + key + '_ex_custom_temp' + suffix);
    if (!field) return;
    var currentIndoor = numberValue('hl_' + key + '_indoor_temp', indoor);
    field.value = currentRadiatorDeltaT(currentIndoor).toFixed(1);
  }

  // A manually entered radiator rating only means something at the design
  // temperature it was read off. When the design temperature moves, the old figure
  // is stale and the surveyor has to confirm it rather than inherit it silently.
  function customOutputBasisWarning(key, indoor, existingRadiator) {
    if (!existingRadiator || !existingRadiator.customOutput) return '';
    var current = currentRadiatorDeltaT(indoor);
    var quantity = Math.max(1, Math.min(2,
      Math.round(numberValue('rad_' + key + '_ex_quantity', 1)) || 1));
    var warnings = [];
    for (var index = 1; index <= quantity; index += 1) {
      var suffix = index > 1 ? '_' + index : '';
      if (stringValue('rad_' + key + '_ex_size' + suffix) !==
          CUSTOM_EXISTING_RADIATOR_SELECTION ||
          numberValue('rad_' + key + '_ex_custom_kw' + suffix, 0) <= 0) continue;
      var recordedText = stringValue('rad_' + key + '_ex_custom_temp' + suffix);
      var recorded = Number(recordedText);
      var label = 'Custom radiator' + (quantity > 1 ? ' ' + index : '') + ' output';
      if (recordedText.trim() === '' || !Number.isFinite(recorded) || recorded <= 0) {
        warnings.push(label + ' has no recorded design temperature. Confirm the ' +
          'manufacturer output at the current ' + current.toFixed(1) +
          ' K design temperature, or re-enter it.');
      } else if (Math.abs(current - recorded) >= 0.05) {
        warnings.push(label + ' was entered at a ' + recorded.toFixed(1) +
          ' K design temperature, but this room is now assessed at ' +
          current.toFixed(1) + ' K. Confirm the manufacturer output at the selected ' +
          'design temperature, or re-enter it.');
      }
    }
    return warnings.join(' ');
  }

  function existingRadiatorUnitForRoom(key, indoor, roomName, index) {
    var suffix = index > 1 ? '_' + index : '';
    var size = stringValue('rad_' + key + '_ex_size' + suffix);
    if (!size) return null;
    var radiatorFactor = effectiveRadiatorOutputFactor(key);
    if (size === CUSTOM_EXISTING_RADIATOR_SELECTION) {
      var customKw = numberValue('rad_' + key + '_ex_custom_kw' + suffix, 0);
      if (customKw <= 0) return null;
      return {
        type: 'Custom radiator or towel rail',
        size: CUSTOM_EXISTING_RADIATOR_SELECTION,
        unitSize: CUSTOM_EXISTING_RADIATOR_SELECTION,
        watts: customKw * 1000 * radiatorFactor,
        unitWatts: customKw * 1000 * radiatorFactor,
        quantity: 1,
        ratedWatts: customKw * 1000,
        customOutput: true
      };
    }
    var deltaT = currentRadiatorDeltaT(indoor);
    if (!currentRadiatorDesign(indoor).usable) return null;
    var correctionFactor = stelradCorrectionFactor(deltaT);
    var option = stelradIndividualOptions(correctionFactor,
      { outputFactor: radiatorFactor }, roomName, deltaT, false).find(function (option) {
      return option.size === size;
    });
    if (!option) return null;
    return Object.assign({}, option, {
      unitSize: option.size,
      unitWatts: option.watts,
      quantity: 1
    });
  }

  function existingRadiatorForRoom(key, indoor, roomName) {
    var quantity = Math.max(1, Math.min(2,
      Math.round(numberValue('rad_' + key + '_ex_quantity', 1)) || 1));
    var radiators = [];
    for (var index = 1; index <= quantity; index += 1) {
      var radiator = existingRadiatorUnitForRoom(key, indoor, roomName, index);
      if (radiator) radiators.push(radiator);
    }
    if (!radiators.length) return null;
    return {
      type: radiators.length === 1 ? radiators[0].type : 'Existing radiators',
      size: radiators.map(function (radiator) { return radiator.size; }).join(' + '),
      unitSize: radiators[0].unitSize,
      watts: radiators.reduce(function (sum, radiator) {
        return sum + radiator.watts;
      }, 0),
      unitWatts: radiators[0].unitWatts,
      quantity: radiators.length,
      expectedQuantity: quantity,
      complete: radiators.length === quantity,
      ratedWatts: radiators.reduce(function (sum, radiator) {
        return sum + radiator.ratedWatts;
      }, 0),
      customOutput: radiators.some(function (radiator) {
        return radiator.customOutput;
      })
    };
  }

  function existingRadiatorGuidance(key) {
    var quantity = Math.max(1, Math.min(2,
      Math.round(numberValue('rad_' + key + '_ex_quantity', 1)) || 1));
    var missing = [];
    for (var index = 1; index <= quantity; index += 1) {
      var suffix = index > 1 ? '_' + index : '';
      var size = stringValue('rad_' + key + '_ex_size' + suffix);
      var label = index === 1 ? 'existing radiator size' :
        'existing radiator ' + index + ' size';
      if (!size) {
        missing.push('Select the ' + label);
      } else if (size === CUSTOM_EXISTING_RADIATOR_SELECTION &&
          numberValue('rad_' + key + '_ex_custom_kw' + suffix, 0) <= 0) {
        missing.push('Enter the custom output for existing radiator ' + index);
      }
    }
    return missing.join('. ') || 'Select a recognised existing radiator size';
  }

  function existingRadiatorOutputDescription(existingRadiator) {
    var prefix = existingRadiator && existingRadiator.expectedQuantity > 1
      ? 'Combined output of ' + existingRadiator.quantity + ' of ' +
        existingRadiator.expectedQuantity + ' existing radiators. '
      : '';
    return prefix + (existingRadiator && existingRadiator.customOutput
      ? 'Custom output entered for the retained radiator or towel rail, before installation and connection derating.'
      : 'Temperature-corrected output of the selected existing-size radiator.');
  }

  function computeHeatLossValues(input) {
    return window.HeatLossCalculations.computeHeatLossValues(input);
  }
  window.computeHeatLossValuesV60 = computeHeatLossValues;

  function openingMeasurements(key, opening, maximumCount) {
    var type = stringValue('hl_' + key + '_' + opening + '_type');
    var noOpening = !type || (opening === 'window'
      ? type === 'No windows'
      : type === 'No external door');
    if (noOpening) return { area: 0, count: 0, complete: true, measured: true };
    var count = Math.max(0, Math.min(maximumCount, Math.round(numberValue(
      'hl_' + key + '_' + opening + '_count', 0))));
    var area = 0;
    var hasDetailedMeasurement = false;
    var measurementsComplete = true;
    var index;
    for (index = 1; index <= count; index += 1) {
      var length = numberValue('hl_' + key + '_' + opening + '_' + index + '_length', 0);
      var width = numberValue('hl_' + key + '_' + opening + '_' + index + '_width', 0);
      if (length > 0 || width > 0) hasDetailedMeasurement = true;
      if (length <= 0 || width <= 0) {
        measurementsComplete = false;
      } else {
        area += length * width;
      }
    }
    if (count === 0) {
      return { area: 0, count: 0, complete: true, measured: true };
    }
    if (!hasDetailedMeasurement) {
      var legacyLength = numberValue('hl_' + key + '_' + opening + '_width', 0);
      var legacyWidth = numberValue('hl_' + key + '_' + opening + '_height', 0);
      if (legacyLength > 0 && legacyWidth > 0) {
        return {
          area: legacyLength * legacyWidth * count,
          count: count,
          complete: true,
          measured: true
        };
      }
      var legacyArea = numberValue('hl_' + key + '_' + opening + '_area', 0);
      if (legacyArea > 0) {
        return { area: legacyArea, count: count, complete: true, measured: false };
      }
    }
    if (!measurementsComplete) {
      return { area: 0, count: count, complete: false, measured: true };
    }
    return { area: area, count: count, complete: true, measured: true };
  }

  function calculateRoom(roomName, ventilationContext) {
    ventilationContext = ventilationContext || {};
    var key = roomKeyFromName(roomName);
    var length = numberValue('rad_' + key + '_len', 0);
    var width = numberValue('rad_' + key + '_wid', 0);
    var height = numberValue('r_ceiling', 2.4);
    var propertyAgeBand = stringValue('hl_property_age_band') || 'Unknown';
    var indoor = numberValue('hl_' + key + '_indoor_temp',
      targetTemperatureForAge(roomName, propertyAgeBand));
    var outdoor = numberValue('hl_outdoor_temp', -3);
    var deltaT = indoor - outdoor;
    var floorArea = length * width;
    var volume = floorArea * height;
    var outsideWallCount = Math.round(numberValue('rad_' + key + '_outside', 0));
    var internalWallCountField = document.getElementById(
      'hl_' + key + '_internal_wall_count');
    var storedInternalWallCount = internalWallCountField
      ? String(internalWallCountField.value || '') : '';
    var internalWallCountIsManual = storedInternalWallCount !== '' &&
      (!internalWallCountField.dataset.hlCountWired ||
        internalWallCountField.dataset.hlCountManual === 'yes');
    var internalWallCountText = internalWallCountIsManual ? storedInternalWallCount : '';
    var automaticInternalWallCount = internalWallCountField &&
      internalWallCountField.dataset.hlCountWired === 'yes' &&
      internalWallCountField.dataset.hlCountManual !== 'yes';
    var legacySegmentCount = 0;
    for (var legacySegmentIndex = 1; legacySegmentIndex <= 4; legacySegmentIndex += 1) {
      if (numberValue('hl_' + key + '_internal_segment_' + legacySegmentIndex +
          '_length', 0) > 0) {
        legacySegmentCount = legacySegmentIndex;
      }
    }
    var suggestedInternalWallCount = Math.max(0, Math.min(4, 4 - outsideWallCount));
    var internalWallCount = internalWallCountText !== ''
      ? Math.max(0, Math.min(4, Math.round(Number(internalWallCountText) || 0)))
      : automaticInternalWallCount ? suggestedInternalWallCount
        : legacySegmentCount || suggestedInternalWallCount;
    var enteredWallLength = numberValue('hl_' + key + '_external_wall_length', 0);
    var wallConflict = stringValue('rad_' + key + '_outside') === '0' && enteredWallLength > 0;
    var wallLength = !wallConflict && enteredWallLength > 0
      ? enteredWallLength
      : estimatedWallLength(length, width, outsideWallCount);
    var assumedWall = enteredWallLength <= 0 && outsideWallCount > 0;
    var enteredInternalWallLength = Math.max(0,
      numberValue('hl_' + key + '_internal_wall_length', 0));
    var calculatedInternalWallLength = remainingInternalWallLength(length, width,
      wallLength);
    var internalWallLength = internalWallCount === 0
      ? 0
      : enteredInternalWallLength > 0
        ? enteredInternalWallLength
        : calculatedInternalWallLength;
    var assumedInternalWall = internalWallCount > 0 && enteredInternalWallLength <= 0 &&
      calculatedInternalWallLength > 0;
    var windowMeasurements = openingMeasurements(key, 'window', 3);
    var windowCount = windowMeasurements.count;
    var measuredWindowArea = windowMeasurements.measured;
    var windowArea = windowMeasurements.complete
      ? windowMeasurements.area
      : Math.max(0, numberValue('hl_' + key + '_window_area', 0));
    var doorMeasurements = openingMeasurements(key, 'door', 2);
    var doorCount = doorMeasurements.count;
    var measuredDoorArea = doorMeasurements.measured;
    var doorArea = doorMeasurements.complete
      ? doorMeasurements.area
      : Math.max(0, numberValue('hl_' + key + '_door_area', 0));
    var grossWallArea = Math.max(0, wallLength * height);
    var netWallArea = Math.max(0, grossWallArea - windowArea - doorArea);
    var internalWallArea = internalWallLength * height;
    var rectangularPerimeter = 2 * (length + width);
    var openingsExceedWallArea = windowArea + doorArea > grossWallArea + 0.01;
    var manualWallExceedsRectangle = enteredWallLength > rectangularPerimeter + 0.01;
    var started = length > 0 || width > 0;
    var dimensionsComplete = length > 0 && width > 0 && height > 0;
    var wallType = stringValue('hl_' + key + '_wall_type');
    var alternativeWallLength = Math.min(wallLength,
      Math.max(0, numberValue('hl_' + key + '_alternative_wall_length', 0)));
    var alternativeWallType = stringValue('hl_' + key + '_alternative_wall_type');
    var internalWallType = stringValue('hl_' + key + '_internal_wall_type');
    var internalDoorType = stringValue('hl_internal_door_type');
    var internalDoorCount = Math.max(0, Math.round(numberValue(
      'hl_' + key + '_internal_door_count', 0)));
    var numberedInternalWallMode = internalWallCountText !== '' ||
      automaticInternalWallCount || legacySegmentCount === 0;
    var internalWallSegments = [];
    var internalWallMissing = [];
    for (var segmentIndex = 1; segmentIndex <= internalWallCount; segmentIndex += 1) {
      var segmentPrefix = 'hl_' + key + '_internal_segment_' + segmentIndex;
      var segmentLengthText = stringValue(segmentPrefix + '_length');
      var segmentLength = Number(segmentLengthText);
      var segmentAdjacentTempText = stringValue(segmentPrefix + '_adjacent_temp');
      var segmentAdjacentTemperature = Number(segmentAdjacentTempText);
      if (numberedInternalWallMode) {
        if (segmentLengthText === '' || !Number.isFinite(segmentLength) || segmentLength <= 0) {
          internalWallMissing.push('wall ' + segmentIndex + ' length');
        }
        if (segmentAdjacentTempText === '' || !Number.isFinite(segmentAdjacentTemperature)) {
          internalWallMissing.push('wall ' + segmentIndex + ' temperature on the other side');
        }
      }
      if (!Number.isFinite(segmentLength) || segmentLength <= 0) continue;
      var legacySegmentType = stringValue(segmentPrefix + '_type');
      var segmentType = mappedValue('internalWall', internalWallType) > 0
        ? internalWallType
        : legacySegmentType;
      var segmentAdjacentKey = stringValue(segmentPrefix + '_adjacent_room');
      var segmentAdjacentName = allRoomNames().find(function (candidate) {
        return roomKeyFromName(candidate) === segmentAdjacentKey;
      }) || '';
      var segmentAdjacentIndoor = segmentAdjacentName
        ? numberValue('hl_' + segmentAdjacentKey + '_indoor_temp',
          targetTemperatureForAge(segmentAdjacentName, propertyAgeBand))
        : indoor;
      var segmentAdjacentSpace = stringValue(segmentPrefix + '_adjacent_space') || 'Standard';
      var segmentDelta = segmentAdjacentTempText !== '' &&
          Number.isFinite(segmentAdjacentTemperature)
        ? indoor - segmentAdjacentTemperature
        : isHeatedInternalWall(segmentType)
          ? indoor - segmentAdjacentIndoor
          : String(segmentType || '').indexOf('Unheated space') === 0
            ? indoor - 10
            : 0;
      internalWallSegments.push({
        length: segmentLength,
        type: segmentType,
        u: mappedValue('internalWall', segmentType),
        deltaT: segmentDelta,
        adjacentRoomName: segmentAdjacentName,
        adjacentSpace: segmentAdjacentSpace,
        adjacentTemperature: segmentAdjacentTempText !== '' &&
          Number.isFinite(segmentAdjacentTemperature)
          ? segmentAdjacentTemperature : null
      });
    }
    if (internalWallSegments.length) {
      internalWallLength = internalWallSegments.reduce(function (sum, segment) {
        return sum + segment.length;
      }, 0);
      internalWallArea = internalWallSegments.reduce(function (sum, segment) {
        return sum + segment.length * height;
      }, 0);
      assumedInternalWall = false;
    }
    var requestedInternalDoorArea = internalDoorCount * STANDARD_INTERNAL_DOOR_AREA;
    var internalDoorsExceedWallArea = requestedInternalDoorArea > internalWallArea + 0.01;
    var internalDoorArea = Math.min(requestedInternalDoorArea, internalWallArea);
    var internalDoorUsesKnownU = internalDoorType === 'Known manufacturer/design U-value';
    var internalDoorKnownU = Number(stringValue('hl_internal_door_known_u'));
    var internalDoorKnownUValid = Number.isFinite(internalDoorKnownU) && internalDoorKnownU > 0;
    var internalDoorU = internalDoorUsesKnownU
      ? (internalDoorKnownUValid ? internalDoorKnownU : 0)
      : mappedValue('internalDoor', internalDoorType);
    if (internalWallSegments.length && internalWallArea > 0) {
      internalWallSegments.forEach(function (segment) {
        segment.area = segment.length * height;
        segment.doorArea = internalDoorArea * segment.area / internalWallArea;
        segment.doorU = internalDoorU;
      });
    }
    var windowType = stringValue('hl_' + key + '_window_type');
    var doorType = stringValue('hl_' + key + '_door_type');
    var floorType = stringValue('hl_' + key + '_floor_type');
    var loftType = stringValue('hl_' + key + '_loft_type');
    var ventilationMode = stringValue('hl_' + key + '_ventilation_mode') || 'Automatic';
    var manualAchText = stringValue('hl_' + key + '_manual_ach');
    var ventilationDevice = stringValue('hl_' + key + '_ventilation_device') ||
      'No additional vent or flue';
    var wallAge = stringValue('hl_' + key + '_element_age_band');
    if (!wallAge || wallAge === 'Unknown') wallAge = propertyAgeBand;
    var wallContext = { ageBand: wallAge, buildYear: wallAge === propertyAgeBand ? stringValue('hl_build_year') : '' };
    var primaryWall = window.WallPresets.resolve(wallType, Object.assign({}, wallContext, {
      knownU: stringValue('hl_' + key + '_wall_known_u'), source: stringValue('hl_' + key + '_wall_known_u_source')
    }));
    var alternativeWall = window.WallPresets.resolve(alternativeWallType, Object.assign({}, wallContext, {
      knownU: stringValue('hl_' + key + '_alternative_wall_known_u'), source: stringValue('hl_' + key + '_alternative_wall_known_u_source')
    }));
    var primaryWallU = primaryWall.u || 0;
    var alternativeWallU = alternativeWall.u || 0;
    var wallU = wallLength > 0 && alternativeWallLength > 0
      ? ((wallLength - alternativeWallLength) * primaryWallU +
        alternativeWallLength * alternativeWallU) / wallLength
      : primaryWallU;
    var internalWallU = mappedValue('internalWall', internalWallType);
    var internalWallFactor = internalWallTemperatureFactor(internalWallType);
    var windowU = mappedValue('window', windowType);
    var doorU = mappedValue('door', doorType);
    var floorRatingInfo = floorRating(floorType, propertyAgeBand);
    var floorU = floorRatingInfo.u;
    var roofU = mappedValue('loft', loftType);
    var partyCeiling = isPartyCeiling(loftType);
    // Separate flats use the agreed unheated-space design assumption, not an
    // assumed actual temperature or an extra survey input.
    var roofAdjacentTemperatureText = partyCeiling ? '10' :
      stringValue('hl_' + key + '_roof_adjacent_temp');
    var roofDeltaT = window.HeatLossCalculations.roofTemperatureDifference(
      indoor, outdoor, partyCeiling || loftType === 'Heated room above'
        ? roofAdjacentTemperatureText : ''
    );
    var rooflightType = stringValue('hl_' + key + '_rooflight_type');
    var rooflightArea = rooflightType && rooflightType !== 'No rooflights'
      ? Math.max(0, numberValue('hl_' + key + '_rooflight_area', 0)) : 0;
    var rooflightU = mappedValue('rooflight', rooflightType);
    var hasExternalEnvelope = wallLength > 0 || windowArea > 0 || doorArea > 0 ||
      rooflightArea > 0 || floorU > 0 || (!partyCeiling && roofU > 0);
    var roomAgeBand = stringValue('hl_' + key + '_element_age_band');
    if (!roomAgeBand || roomAgeBand === 'Unknown') {
      roomAgeBand = stringValue('hl_property_age_band') || 'Unknown';
    }
    var ventilationAgeCategory = propertyVentilationAge(roomAgeBand).category;
    var roomType = window.HeatLossCalculations.roomTypeForAirChange(roomName);
    var standardAch = window.HeatLossCalculations.minimumRoomAirChangeRate(
      roomName, ventilationAgeCategory, hasExternalEnvelope
    );
    var manualAch = Number(manualAchText);
    var manualAchValid = manualAchText !== '' && Number.isFinite(manualAch) && manualAch >= 0;
    var baseAch = ventilationMode === 'Manual override' && manualAchValid
      ? manualAch
      : standardAch;
    var ventilationSystem = stringValue('hl_ventilation_system') || 'Natural ventilation';
    var mvhrEfficiency = Math.max(0, Math.min(100,
      numberValue('hl_mvhr_efficiency', 75)));
    var heatRecoveryFactor = ventilationSystem ===
      'Mechanical ventilation with heat recovery (MVHR)'
      ? 1 - mvhrEfficiency / 100
      : 1;
    var baseVentilationFlowM3h = baseAch * volume;
    var recoveredVentilationFlowM3h = baseVentilationFlowM3h * heatRecoveryFactor;
    var deviceValue = ventilationDevice === 'Other open flue'
      ? 'Other heater flue'
      : ventilationDevice;
    var chimneyRestricted = stringValue('hl_' + key + '_chimney_restricted') === 'Yes';
    var chimneyAch = deviceValue === 'Open chimney'
      ? window.HeatLossCalculations.chimneyAirChangeRate(volume, chimneyRestricted)
      : 0;
    var deviceFlowM3h = chimneyAch > 0
      ? 0
      : mappedValue('ventilationDevice', deviceValue);
    var pivFlowM3h = ventilationSystem === 'Positive input ventilation (PIV)' &&
      Number(ventilationContext.propertyVolume) > 0
      ? 20 * volume / Number(ventilationContext.propertyVolume)
      : 0;
    var ventilationFlowM3h = recoveredVentilationFlowM3h + deviceFlowM3h +
      pivFlowM3h + chimneyAch * volume;
    var effectiveAch = volume > 0 ? ventilationFlowM3h / volume : 0;
    var missing = [];
    if (wallLength > alternativeWallLength && primaryWall.issue) missing.push(wallType ? 'valid external wall U-value and source' : 'external wall construction');
    if (alternativeWallLength > 0 && alternativeWall.issue) missing.push('valid alternative wall U-value and source');
    if (alternativeWallLength > 0 && !alternativeWallType) {
      missing.push('alternative external wall construction');
    }
    if (numberedInternalWallMode && internalWallCount > 0) {
      if (mappedValue('internalWall', internalWallType) === 0) {
        missing.push('internal wall construction');
      }
      missing = missing.concat(internalWallMissing);
    } else if (internalWallSegments.length) {
      internalWallSegments.forEach(function (segment, index) {
        if (!segment.type || segment.u === 0) {
          missing.push('wall segment ' + (index + 1) + ' construction');
        }
      });
    } else if (internalWallLength > 0 && (!internalWallType || internalWallU === 0)) {
      missing.push('internal wall construction');
    }
    if (windowCount > 0 && !windowMeasurements.complete) missing.push('window dimensions');
    if (doorCount > 0 && !doorMeasurements.complete) missing.push('door dimensions');
    if (windowArea > 0 && (!windowType || windowU === 0)) missing.push('window construction');
    if (doorArea > 0 && (!doorType || doorU === 0)) missing.push('external door construction');
    if (internalDoorCount > 0 && internalWallArea <= 0) {
      missing.push('internal wall area for internal doors');
    } else if (internalDoorCount > 0 && internalDoorUsesKnownU && !internalDoorKnownUValid) {
      missing.push('known internal-door U-value');
    } else if (internalDoorCount > 0 && internalDoorU === 0) {
      missing.push('property-wide internal door construction');
    }
    if (rooflightArea > 0 && (!rooflightType || rooflightU === 0)) missing.push('rooflight construction');
    if (!floorType) missing.push('floor construction');
    if (!loftType) missing.push('ceiling or loft construction');
    if (!ventilationMode) missing.push('room air-change method');
    if (ventilationMode === 'Manual override' && !manualAchValid) {
      missing.push('manual air-change rate');
    }
    var complete = dimensionsComplete && missing.length === 0 && !wallConflict && !openingsExceedWallArea &&
      !internalDoorsExceedWallArea;
    var adjacentKey = stringValue('hl_' + key + '_internal_adjacent_room');
    var adjacentName = allRoomNames().find(function (candidate) {
      return roomKeyFromName(candidate) === adjacentKey;
    }) || '';
    var adjacentIndoor = adjacentName
      ? numberValue('hl_' + adjacentKey + '_indoor_temp',
        targetTemperatureForAge(adjacentName, propertyAgeBand))
      : indoor;
    var adjacentSpace = stringValue('hl_' + key + '_internal_adjacent_space') || 'Standard';
    var adjacentTemperatureText = stringValue('hl_' + key + '_internal_adjacent_temp');
    var adjacentTemperatureKnown = adjacentTemperatureText !== '' &&
      Number.isFinite(Number(adjacentTemperatureText));
    var adjacentSpaceFactor = ADJACENT_SPACE_FACTORS[adjacentSpace];
    if (!Number.isFinite(adjacentSpaceFactor)) adjacentSpaceFactor = internalWallFactor;
    var internalDeltaT = 0;
    if (internalWallSegments.length) {
      internalDeltaT = internalWallSegments.reduce(function (sum, segment) {
        return sum + segment.deltaT * segment.length * height;
      }, 0) / Math.max(1, internalWallArea);
    } else if (isHeatedInternalWall(internalWallType)) {
      internalDeltaT = indoor - adjacentIndoor;
    } else if (String(internalWallType || '').indexOf('Unheated space') === 0) {
      internalDeltaT = adjacentTemperatureKnown
        ? indoor - Number(adjacentTemperatureText)
        : indoor - 10;
    }
    var floorAdjacentTemperatureText = stringValue('hl_' + key + '_floor_adjacent_temp');
    var floorDeltaT = floorTemperatureDifference(
      floorType,
      indoor,
      outdoor,
      numberValue('hl_ground_temp', 10),
      floorAdjacentTemperatureText
    );
    var bridgeMethod = stringValue('hl_bridge_method') || 'Percentage';
    var bridgeFactor = bridgeMethod === 'Age-based'
      ? THERMAL_BRIDGE_FACTORS[propertyAgeBand] || THERMAL_BRIDGE_FACTORS.Unknown
      : null;
    var bridgeArea = netWallArea + windowArea + doorArea +
      (floorU > 0 ? floorArea : 0) + (!partyCeiling && roofU > 0 ? floorArea : 0);
    var radiatorOutputsKw = [];
    for (var radiatorIndex = 1; radiatorIndex <= 2; radiatorIndex += 1) {
      var radiatorSuffix = radiatorIndex > 1 ? '_' + radiatorIndex : '';
      var customOutputText = stringValue('rad_' + key + '_ex_custom_kw' + radiatorSuffix);
      if (customOutputText !== '') radiatorOutputsKw.push(Number(customOutputText));
    }
    var validationIssues = window.SurveyValidation.validateRoomDetails({
      started: started,
      length: stringValue('rad_' + key + '_len'),
      width: stringValue('rad_' + key + '_wid'),
      height: stringValue('r_ceiling'),
      indoor: stringValue('hl_' + key + '_indoor_temp'),
      outdoor: stringValue('hl_outdoor_temp'),
      ground: stringValue('hl_ground_temp'),
      groundRequired: String(floorType || '').toLowerCase().indexOf('solid ground') >= 0,
      ventilationAch: effectiveAch,
      ventilationAchMaximum: 5 + chimneyAch,
      ventilationRequired: started,
      rooflightSelected: Boolean(rooflightType && rooflightType !== 'No rooflights'),
      rooflightArea: stringValue('hl_' + key + '_rooflight_area'),
      grossRoofArea: floorArea,
      heatedRoomAbove: loftType === 'Heated room above',
      partyCeiling: partyCeiling,
      partyCeilingTemperature: partyCeiling ? roofAdjacentTemperatureText : null,
      uValues: [
        { label: 'External wall', value: wallU, required: wallLength > 0 },
        { label: 'Internal wall', value: internalWallU, required: internalWallSegments.length === 0 && internalWallLength > 0 },
        { label: 'Known internal-door', value: internalDoorCount > 0 && internalDoorUsesKnownU ? internalDoorU : null,
          required: internalDoorCount > 0 && internalDoorUsesKnownU && internalDoorKnownUValid },
        { label: 'Window', value: windowU, required: windowArea > 0 },
        { label: 'Door', value: doorU, required: doorArea > 0 },
        { label: 'Floor', value: floorU, required: floorU > 0 },
        { label: 'Roof', value: roofU, required: roofU > 0 },
        { label: 'Rooflight', preset: rooflightType, value: rooflightU, required: rooflightArea > 0 }
      ],
      radiatorOutputsKw: radiatorOutputsKw
    });
    complete = complete && window.SurveyValidation.canRecommendRadiator(validationIssues);
    var heat = complete ? computeHeatLossValues({
      deltaT: deltaT,
      internalDeltaT: internalDeltaT,
      floorDeltaT: floorDeltaT,
      floorArea: floorArea,
      volume: volume,
      netWallArea: netWallArea,
      wallU: wallU,
      internalWallArea: internalWallArea,
      internalWallU: internalWallU,
      internalDoorArea: internalDoorArea,
      internalDoorU: internalDoorU,
      windowArea: windowArea,
      windowU: windowU,
      doorArea: doorArea,
      doorU: doorU,
      floorU: floorU,
      roofU: roofU,
      roofDeltaT: roofDeltaT,
      rooflightArea: rooflightArea,
      rooflightU: rooflightU,
      internalSegments: internalWallSegments.length ? internalWallSegments.map(function (segment) {
        return { area: segment.area, u: segment.u, deltaT: segment.deltaT,
          doorArea: segment.doorArea, doorU: segment.doorU };
      }) : null,
      ach: effectiveAch,
      ventilationFlowM3h: ventilationFlowM3h,
      bridgePercent: bridgeMethod === 'Percentage' ? numberValue('hl_bridge_pct', 10) : 0,
      bridgeFactorWm2K: bridgeMethod === 'Age-based' ? bridgeFactor : null,
      bridgeArea: bridgeArea
    }) : computeHeatLossValues({});
    var unadjustedRoomWatts = heat.totalWatts;
    var roomFactors = window.HeatLossCalculations.applyAdditionalHeatLossFactors(
      unadjustedRoomWatts,
      {
        intermittent: numberValue('hl_reheat_factor', 1),
        exposed: numberValue('hl_exposed_location', 1),
        highCeiling: numberValue('hl_high_ceiling_factor', 1)
      }
    );
    heat.baseTotalWatts = unadjustedRoomWatts;
    heat.factorMultiplier = roomFactors.multiplier;
    heat.factorWatts = roomFactors.additionalWatts;
    heat.totalWatts = roomFactors.totalWatts;
    var radiatorFactor = radiatorOutputFactor(key);
    var radiatorConnection = stringValue('hl_radiator_connection') || 'BBOE';
    var radiatorRequirementWatts = window.HeatLossCalculations.radiatorSizingRequirement(
      heat.totalWatts, radiatorConnection
    );
    var warnings = validationIssues.map(function (issue) { return issue.message; });
    if (wallType && wallLength > alternativeWallLength && primaryWall.issue) warnings.push(primaryWall.issue);
    if (alternativeWallType && alternativeWallLength > 0 && alternativeWall.issue) warnings.push('Alternative wall: ' + alternativeWall.issue);
    if (started && !dimensionsComplete) {
      warnings.push('Room length, width and ceiling height are required');
    }
    if (started && missing.length) {
      warnings.push('Select ' + missing.join(', '));
    }
    if (openingsExceedWallArea) {
      warnings.push('Window and door areas exceed the exposed wall area; correct the measurements before sizing a radiator');
    }
    if (internalDoorsExceedWallArea) {
      warnings.push('Standard internal door area exceeds the entered internal wall area; reduce the door count or check the wall dimensions');
    }
    if (floorRatingInfo.warning) warnings.push(floorRatingInfo.warning);
    if (wallConflict) warnings.push('Zero outside walls conflicts with the measured external wall length. Clear the length or correct the outside wall count.');

    if (manualWallExceedsRectangle) {
      warnings.push('Exposed wall length exceeds the simple rectangular perimeter; check this irregular-room measurement');
    }
    if (numberedInternalWallMode && internalWallSegments.length > 0) {
      var enteredInternalWallTotal = internalWallSegments.reduce(function (sum, segment) {
        return sum + segment.length;
      }, 0);
      if (enteredInternalWallTotal < calculatedInternalWallLength - 0.01) {
        warnings.push(formatWallLength(calculatedInternalWallLength - enteredInternalWallTotal) +
          ' m of internal wall has not been entered. The remaining perimeter is ' +
          formatWallLength(calculatedInternalWallLength) +
          ' m, so add the missing walls or check the exposed wall length.');
      } else if (enteredInternalWallTotal > calculatedInternalWallLength + 0.01) {
        warnings.push('Entered internal walls total ' + formatWallLength(enteredInternalWallTotal) +
          ' m but only ' + formatWallLength(calculatedInternalWallLength) +
          ' m remains after the exposed wall. Check for double counting or an irregular room shape.');
      }
    }
    var radiatorOutcome = radiatorOutcomeForRoom(key);
    var existingRadiator = existingRadiatorForRoom(key, indoor, roomName);
    var customBasisWarning = customOutputBasisWarning(key, indoor, existingRadiator);
    if (customBasisWarning) warnings.push(customBasisWarning);
    var usesExistingAssessment = radiatorOutcome === 'Assess existing radiator';
    var customerRefused = radiatorOutcome === 'Customer refused';
    var existingRadiatorAdequate = Boolean(
      complete && existingRadiator && existingRadiator.complete !== false &&
      existingRadiator.watts >= radiatorRequirementWatts
    );
    var currentRadiatorSelection = stringValue('rad_' + key + '_new_size');
    var newRadiatorDeclined = currentRadiatorSelection ===
      NO_NEW_RADIATOR_SELECTION;
    // An adequate assessment result still needs a real replacement dropdown: the
    // surveyor may want to fit the same size again (rust, age, deliberate choice),
    // so the existing size is offered as one of the options instead of being locked out.
    var keepingExistingAdequateRadiator = Boolean(usesExistingAssessment &&
      existingRadiatorAdequate && !currentRadiatorSelection);
    var radiator = complete && heat.totalWatts > 0 && !customerRefused
      ? recommendStelradElite(radiatorRequirementWatts, indoor, currentRadiatorSelection, key,
        roomName, usesExistingAssessment && existingRadiatorAdequate ? existingRadiator : null)
      : null;
    var effectiveRadiator = customerRefused
      ? existingRadiator
      : newRadiatorDeclined
        ? existingRadiator
        : keepingExistingAdequateRadiator
          ? existingRadiator
          : radiator && radiator.selected
            ? radiator.selected
            : usesExistingAssessment && existingRadiatorAdequate
              ? existingRadiator
              : null;
    if (usesExistingAssessment &&
        (!existingRadiator || existingRadiator.complete === false)) {
      warnings.push(existingRadiatorGuidance(key));
    }
    if (customerRefused && (!existingRadiator || existingRadiator.complete === false)) {
      warnings.push('Customer refused radiator work; select the existing radiator size to record its retained output');
    }
    if (customerRefused && existingRadiator && existingRadiator.watts < radiatorRequirementWatts) {
      warnings.push('Retained radiator output is below the calculated room requirement');
    }
    if (newRadiatorDeclined &&
        (!existingRadiator || existingRadiator.complete === false)) {
      warnings.push(existingRadiatorGuidance(key));
    }
    if (newRadiatorDeclined && existingRadiator &&
        existingRadiator.watts < radiatorRequirementWatts) {
      warnings.push('Existing radiator output is below the calculated room requirement');
    }
    if (usesExistingAssessment && complete && existingRadiator &&
        !existingRadiatorAdequate) {
      warnings.push('Existing radiator output is below the calculated room requirement');
    }

    var mysonDeltaT = currentRadiatorDeltaT(indoor);
    var existingQuantity = Math.max(1, Math.min(2,
      Math.round(numberValue('rad_' + key + '_ex_quantity', 1)) || 1));
    var recordedMyson = [stringValue('rad_' + key + '_ex_size'),
      stringValue('rad_' + key + '_ex_size_2')].slice(0, existingQuantity)
      .some(function (size) { return /^Myson /.test(size); });
    if (recordedMyson && window.MysonFanConvectors.output('Myson Kickspace 500', mysonDeltaT) === null) {
      warnings.push('Recorded Myson fan-convector size is retained, but manufacturer output is required at this design temperature. No adequacy is assumed outside the published ΔT30 to ΔT50 range; verify the fan-start sensor and use the custom-output route with evidenced data.');
    }
    if (radiator && radiator.temperatureWarning) {
      warnings.push(radiator.flow <= radiator.returnTemperature
        ? 'Radiator flow temperature must be higher than return temperature'
        : 'Radiator ΔT is outside the supported 15°C to 65°C temperature range');
    } else if (radiator && radiator.tabulated === false) {
      warnings.push('Radiator ΔT of ' + radiator.deltaT.toFixed(0) +
        ' K at a ' + radiator.flow.toFixed(0) + '°C flow is below the published ' +
        'ΔT20 correction table. Emitter output is extrapolated from the ' +
        'manufacturer exponent and should be confirmed against the manufacturer ' +
        'data for the selected emitter.');
    }
    if (radiator && !radiator.temperatureWarning && !radiator.selected) {
      warnings.push(radiator.usesTwo
        ? 'No two-radiator combination meets the room requirement within the 50% oversize limit'
        : 'No single radiator option meets the room requirement within the 50% oversize limit');
    }
    if (radiator && radiator.selected && !keepingExistingAdequateRadiator &&
        !newRadiatorDeclined && radiatorRequirementWatts > 0 &&
        radiator.selected.watts > radiatorRequirementWatts * 1.5 + 0.01) {
      warnings.push('Selected radiator output is above the 50% oversize limit (' +
        Math.round((radiator.selected.watts / radiatorRequirementWatts - 1) * 100) +
        '% oversized). This is a larger alternative or minimum-size exception; review sizing and controls.');
    }
    var heatedInternalWatts = internalWallSegments.length
      ? internalWallSegments.reduce(function (sum, segment) {
        var isUnheatedBoundary = Number(segment.adjacentTemperature) === 10;
        if (!isHeatedInternalWall(segment.type) || isUnheatedBoundary) return sum;
        return sum + (segment.area - segment.doorArea) * segment.u * segment.deltaT +
          segment.doorArea * segment.doorU * segment.deltaT;
      }, 0)
      : isHeatedInternalWall(internalWallType)
        ? heat.internalWallWatts
        : 0;
    return {
      roomName: roomName,
      key: key,
      started: started,
      complete: complete,
      length: length,
      width: width,
      height: height,
      indoor: indoor,
      outdoor: outdoor,
      floorArea: floorArea,
      perimeter: 2 * (length + width),
      enteredWallLength: enteredWallLength,
      wallLength: wallLength,
      assumedWall: assumedWall,
      alternativeWallLength: alternativeWallLength,
      alternativeWallType: alternativeWallType,
      alternativeWallU: alternativeWallU,
      calculatedInternalWallLength: calculatedInternalWallLength,
      internalWallLength: internalWallLength,
      internalWallCount: internalWallCount,
      assumedInternalWall: assumedInternalWall,
      windowArea: windowArea,
      windowCount: windowCount,
      doorArea: doorArea,
      doorCount: doorCount,
      wallType: wallType,
      wallSource: primaryWall.source || '',
      alternativeWallSource: alternativeWall.source || '',
      internalWallType: internalWallType,
      internalWallSegments: internalWallSegments,
      internalDoorType: internalDoorType,
      internalDoorCount: internalDoorCount,
      internalDoorArea: internalDoorArea,
      internalDoorU: internalDoorU,
      internalWallFactor: internalWallFactor,
      internalDeltaT: internalDeltaT,
      adjacentRoomName: adjacentName,
      adjacentRoomKey: adjacentKey,
      adjacentIndoor: adjacentIndoor,
      adjacentSpace: adjacentSpace,
      adjacentSpaceFactor: adjacentSpaceFactor,
      adjacentTemperature: adjacentTemperatureKnown ? Number(adjacentTemperatureText) : null,
      windowType: windowType,
      measuredWindowArea: measuredWindowArea,
      doorType: doorType,
      measuredDoorArea: measuredDoorArea,
      floorRatingSource: floorRatingInfo.source || '',
      floorType: floorType,
      floorExposedPerimeter: numberValue('hl_' + key + '_floor_exposed_perimeter', 0),
      floorAdjacentTemperature: floorAdjacentTemperatureText === ''
        ? null : Number(floorAdjacentTemperatureText),
      loftType: loftType,
      roofAdjacentTemperature: (!partyCeiling && loftType !== 'Heated room above') ||
          roofAdjacentTemperatureText === ''
        ? null : Number(roofAdjacentTemperatureText),
      roofDeltaT: roofDeltaT,
      rooflightType: rooflightType,
      rooflightArea: rooflightArea,
      rooflightU: rooflightU,
      buildingPart: stringValue('hl_' + key + '_building_part') || 'Main dwelling',
      roomAgeBand: roomAgeBand,
      ventilationAgeCategory: ventilationAgeCategory,
      assumptionQuality: stringValue('hl_' + key + '_assumption_quality') || 'General default',
      ventilationMode: ventilationMode,
      manualAch: manualAchValid ? manualAch : null,
      ventilationDevice: ventilationDevice,
      ventilationSystem: ventilationSystem,
      mvhrEfficiency: mvhrEfficiency,
      hasExternalEnvelope: hasExternalEnvelope,
      roomType: roomType,
      standardAch: standardAch,
      baseAch: baseAch,
      propertyDesignAch: standardAch,
      baseVentilationFlowM3h: baseVentilationFlowM3h,
      deviceFlowM3h: deviceFlowM3h,
      pivFlowM3h: pivFlowM3h,
      chimneyAch: chimneyAch,
      chimneyRestricted: chimneyRestricted,
      ventilationFlowM3h: heat.ventilationFlowM3h,
      wallU: wallU,
      primaryWallU: primaryWallU,
      internalWallU: internalWallU,
      windowU: windowU,
      doorU: doorU,
      floorU: floorU,
      roofU: roofU,
      ach: effectiveAch,
      floorDeltaT: floorDeltaT,
      bridgeMethod: bridgeMethod,
      bridgeFactor: bridgeFactor,
      bridgeArea: bridgeArea,
      bridgeWatts: heat.bridgeWatts,
      internalWallWatts: heat.internalWallWatts,
      fabricWatts: heat.fabricWatts,
      ventilationWatts: heat.ventilationWatts,
      baseTotalWatts: heat.baseTotalWatts,
      factorMultiplier: heat.factorMultiplier,
      factorWatts: heat.factorWatts,
      totalWatts: heat.totalWatts,
      radiatorConnection: radiatorConnection,
      radiatorConnectionOutputFactor: radiatorConnectionOutputFactor(),
      radiatorOutputFactor: radiatorFactor,
      radiatorRequirementWatts: radiatorRequirementWatts,
      sharedRadiatorHostKey: '',
      sharedRadiatorHostName: '',
      sharedRadiatorRoomNames: [],
      // Remove the same allowance-adjusted transfer that was added to the room.
      // Age-based bridging is independent of internal transfers; percentage bridging is not.
      propertyWatts: complete ? Math.max(0, heat.totalWatts - heatedInternalWatts *
        (bridgeMethod === 'Percentage' ? 1 + numberValue('hl_bridge_pct', 10) / 100 : 1) *
        heat.factorMultiplier) : 0,
      wattsPerSquareMetre: floorArea > 0 ? heat.totalWatts / floorArea : 0,
      radiatorOutcome: radiatorOutcome,
      customerRefused: customerRefused,
      newRadiatorDeclined: newRadiatorDeclined,
      keepingExistingAdequateRadiator: keepingExistingAdequateRadiator,
      existingRadiator: existingRadiator,
      existingRadiatorAdequate: existingRadiatorAdequate,
      effectiveRadiator: effectiveRadiator,
      radiator: radiator,
      warnings: warnings
    };
  }

  function setRadiatorFieldLabel(key, suffix, text) {
    var field = document.getElementById('rad_' + key + '_' + suffix);
    if (!field) return;
    var label = document.querySelector('label[for="' + field.id + '"]');
    if (label) label.textContent = text;
  }

  function updateRadiatorRequirementDisplay(result) {
    var display = document.getElementById('hl_' + result.key + '_radiator_requirement');
    if (!display) return;
    if (!result.complete) {
      display.textContent = result.started
        ? 'Required radiator output: complete the room details to calculate.'
        : 'Required radiator output: enter the room length and width to calculate.';
      display.dataset.state = 'incomplete';
      return;
    }
    var watts = Math.max(0, Number(result.radiatorRequirementWatts) || 0);
    display.textContent = 'Required radiator output: ' + (watts / 1000).toFixed(2) +
      ' kW (' + Math.round(watts) + ' W)';
    display.dataset.state = 'complete';
  }

  function clearCalculatedRadiatorFields(key) {
    ['kw', 'new_size', 'new_size_2', 'output'].forEach(function (suffix) {
      var field = document.getElementById('rad_' + key + '_' + suffix);
      if (!field) return;
      field.value = '';
      if (suffix === 'kw') {
        field.placeholder = 'Complete heat loss details';
        field.title = 'Complete the highlighted heat-loss details before the required radiator output can be calculated.';
      }
      if ((suffix === 'new_size' || suffix === 'new_size_2') &&
          field.tagName === 'SELECT') {
        field.innerHTML = '<option value="">Complete the room heat loss first</option>';
        field.disabled = true;
      }
      field.readOnly = true;
      if (suffix !== 'kw') field.removeAttribute('title');
    });
    var secondWrap = document.getElementById('hl_' + key + '_second_radiator_wrap');
    if (secondWrap) secondWrap.hidden = true;
  }

  function radiatorOptionLabel(option, requiredWatts, individual) {
    if (option.outputUnverified) return option.size + ' | ' + option.unavailableReason;
    var label = option.size + ' | ' + (option.watts / 1000).toFixed(2) + ' kW';
    if (option.unavailableReason) return label + ' | ' + option.unavailableReason;
    if (option.minimumSizeFallback) label += ' | minimum size';
    if (option.existingReplacement) label += ' | existing size';
    if (option.oversizeAlternative || (!individual && option.watts > requiredWatts * 1.5 + 0.01)) {
      var oversize = option.oversizePercent == null
        ? (option.watts / requiredWatts - 1) * 100 : option.oversizePercent;
      label += ' | oversized' + (individual ? ' combination' : '') + ' +' + Math.round(oversize) + '%';
    }
    if (!individual) {
      label += ' | +' + Math.round(Math.max(0, option.watts - requiredWatts)) + ' W';
    }
    return label;
  }

  var replacementMenus = new WeakMap();
  function populateRadiatorSelect(field, options, selectedSize, placeholderText,
    requiredWatts, individual, includeNoneOption, noneOptionLabel) {
    var choices = (options || []).map(function (option) {
      return {
        height: option.height, size: option.size, disabled: Boolean(option.disabled),
        label: radiatorOptionLabel(option, requiredWatts, individual),
        watts: option.outputUnverified ? null : option.watts.toFixed(2)
      };
    });
    var signature = JSON.stringify([placeholderText, includeNoneOption, noneOptionLabel, choices]);
    var previous = replacementMenus.get(field);
    if (!previous || previous.signature !== signature || previous.first !== field.firstChild ||
        previous.count !== field.options.length) {
      rebuildReplacementMenu(field, choices, placeholderText, includeNoneOption, noneOptionLabel);
      replacementMenus.set(field, { signature: signature, first: field.firstChild, count: field.options.length });
    }
    // An unchanged list can still have a different selection or revert to its placeholder.
    var valid = selectedSize && (selectedSize === NO_NEW_RADIATOR_SELECTION ||
      choices.some(function (option) { return option.size === selectedSize && !option.disabled; }));
    field.value = valid ? selectedSize : '';
  }

  function rebuildReplacementMenu(field, choices, placeholderText, includeNoneOption, noneOptionLabel) {
    field.innerHTML = '';
    var placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = placeholderText;
    field.appendChild(placeholder);
    if (includeNoneOption) {
      var noneChoice = document.createElement('option');
      noneChoice.value = NO_NEW_RADIATOR_SELECTION;
      noneChoice.textContent = noneOptionLabel ||
        'Keep existing radiator | use Existing Size output';
      field.appendChild(noneChoice);
    }
    var groups = {};
    choices.forEach(function (option) {
      if (!groups[option.height]) {
        groups[option.height] = document.createElement('optgroup');
        groups[option.height].label = option.height + 'mm high';
        field.appendChild(groups[option.height]);
      }
      var choice = document.createElement('option');
      choice.value = option.size;
      choice.textContent = option.label;
      choice.disabled = Boolean(option.disabled);
      if (option.watts !== null) choice.dataset.watts = option.watts;
      groups[option.height].appendChild(choice);
    });
  }

  // A catalogue belongs to the actual select, not the room key: restoration
  // can replace the editor with a new element bearing the same id.
  var installedCatalogues = new WeakMap();
  function syncInstalledCatalogue(field, result, existingValue) {
    var flow = Number(stringValue('hl_radiator_temperature')) || 75;
    var previous = installedCatalogues.get(field);
    if (previous && previous.flow === flow && previous.indoor === result.indoor &&
        previous.room === result.roomName && previous.count === field.options.length &&
        previous.first === field.firstChild && previous.selected === existingValue) return;
    var returnTemperature = flow - 10;
    var deltaT = (flow + returnTemperature) / 2 - result.indoor;
    var correctionFactor = stelradCorrectionFactor(deltaT);
    var options = currentRadiatorDesign(result.indoor).usable
      ? stelradIndividualOptions(correctionFactor, {}, result.roomName, deltaT, false)
      : [];
    field.innerHTML = '<option value="">Select existing radiator size</option>';
    var groups = {};
    options.forEach(function (option) {
      var groupKey = option.height + '-' + option.type;
      if (!groups[groupKey]) {
        groups[groupKey] = document.createElement('optgroup');
        groups[groupKey].label = option.height + 'mm high, ' + option.type;
        field.appendChild(groups[groupKey]);
      }
      var choice = document.createElement('option');
      choice.value = option.size;
      choice.textContent = option.size + ' | ' +
        (option.watts / 1000).toFixed(2) + ' kW';
      choice.dataset.watts = option.watts.toFixed(2);
      groups[groupKey].appendChild(choice);
    });
    var customChoice = document.createElement('option');
    customChoice.value = CUSTOM_EXISTING_RADIATOR_SELECTION;
    customChoice.textContent = 'Custom radiator or towel rail | enter kW';
    field.appendChild(customChoice);
    if (existingValue && options.some(function (option) {
      return option.size === existingValue;
    }) || existingValue === CUSTOM_EXISTING_RADIATOR_SELECTION) {
      field.value = existingValue;
    } else if (existingValue) {
      var legacy = document.createElement('option');
      legacy.value = existingValue;
      legacy.textContent = existingValue + (/^Myson /.test(existingValue)
        ? ' | manufacturer output required at this design temperature'
        : ' | unrecognised size');
      field.insertBefore(legacy, field.children[1] || null);
      field.value = existingValue;
    }
    installedCatalogues.set(field, { flow: flow, indoor: result.indoor, room: result.roomName,
      count: field.options.length, first: field.firstChild, selected: field.value });
  }

  function configureExistingRadiatorField(result, index) {
    var suffix = index > 1 ? '_' + index : '';
    var field = document.getElementById('rad_' + result.key + '_ex_size' + suffix);
    var customOutputField = document.getElementById('rad_' + result.key +
      '_ex_custom_kw' + suffix);
    var customOutputWrap = document.getElementById('rad_' + result.key +
      '_ex_custom_kw_wrap' + suffix);
    var locationField = document.getElementById('rad_' + result.key +
      '_ex_loc' + suffix);
    if (!field) return null;
    var existingValue = field.value;
    if (field.tagName !== 'SELECT') {
      var select = document.createElement('select');
      select.id = field.id;
      select.dataset.id = field.dataset.id;
      select.className = field.className;
      select.setAttribute('aria-label', result.roomName + ' - Existing Size' +
        (index > 1 ? ' ' + index : ''));
      field.replaceWith(select);
      field = select;
    }
    if (field.dataset.existingRadiatorWired !== 'yes') {
      field.dataset.existingRadiatorWired = 'yes';
      field.addEventListener('change', function (event) {
        var replacementField = document.getElementById('rad_' + result.key + '_new_size');
        if (replacementField && radiatorOutcomeForRoom(result.key) ===
            'Assess existing radiator') {
          replacementField.dataset.userSelected = 'no';
        }
        var customSelected = field.value === CUSTOM_EXISTING_RADIATOR_SELECTION;
        if (customOutputWrap) customOutputWrap.hidden = !customSelected;
        if (customOutputField) {
          customOutputField.disabled = !customSelected;
          customOutputField.required = customSelected;
        }
        updateIfNotDelegated(event);
      });
    }
    if (locationField && locationField.dataset.existingRadiatorWired !== 'yes') {
      locationField.dataset.existingRadiatorWired = 'yes';
      locationField.addEventListener('input', persistCombinedData);
      locationField.addEventListener('change', persistCombinedData);
    }
    // Stamp the design temperature the surveyor actually typed the custom rating at.
    // No event is dispatched from here: the custom field already runs a change
    // handler, and re-dispatching would re-enter the calculation.
    if (customOutputField && customOutputField.dataset.customBasisWired !== 'yes') {
      customOutputField.dataset.customBasisWired = 'yes';
      var recordCustomBasis = function () {
        recordCustomOutputBasis(result.key, result.indoor, index);
      };
      customOutputField.addEventListener('input', recordCustomBasis);
      customOutputField.addEventListener('change', recordCustomBasis);
    }
    syncInstalledCatalogue(field, result, existingValue);
    var customSelected = field.value === CUSTOM_EXISTING_RADIATOR_SELECTION;
    if (customOutputWrap) customOutputWrap.hidden = !customSelected;
    if (customOutputField) {
      if (customOutputField.dataset.existingRadiatorWired !== 'yes') {
        customOutputField.dataset.existingRadiatorWired = 'yes';
        customOutputField.addEventListener('input', function () {
          if (typeof update === 'function') update();
          persistCombinedData();
        });
        customOutputField.addEventListener('change', function () {
          if (typeof update === 'function') update();
          persistCombinedData();
        });
      }
      customOutputField.disabled = !customSelected;
      customOutputField.required = customSelected;
      customOutputField.title = customSelected
        ? 'Required. Enter the output of one radiator or towel rail in kW at the selected design temperature.'
        : '';
    }
    field.title = 'Select the installed radiator size, or choose Custom radiator or towel rail and enter its output in kW.';
    return field;
  }

  function configureExistingRadiatorSelect(result) {
    var existingFieldsWrap = document.getElementById('hl_' + result.key +
      '_existing_radiator_fields');
    if (existingFieldsWrap) existingFieldsWrap.hidden = false;
    var quantityField = document.getElementById('rad_' + result.key +
      '_ex_quantity');
    var newQuantityField = document.getElementById('hl_' + result.key +
      '_rad_quantity');
    var quantity = Math.max(1, Math.min(2,
      Math.round(numberValue('rad_' + result.key + '_ex_quantity', 1)) || 1));
    var firstField = null;
    for (var index = 1; index <= 2; index += 1) {
      var wrap = document.getElementById('rad_' + result.key +
        '_ex_radiator_' + index + '_wrap');
      if (wrap) wrap.hidden = index > quantity;
      var field = configureExistingRadiatorField(result, index);
      var keepField = document.getElementById('rad_' + result.key + '_ex_keep' +
        (index > 1 ? '_' + index : ''));
      if (keepField) {
        keepField.closest('.field').hidden = quantity < 2 || result.customerRefused ||
          Boolean(result.sharedRadiatorHostName);
        if (keepField.dataset.keepWired !== 'yes') {
          keepField.dataset.keepWired = 'yes';
          keepField.addEventListener('change', function (event) {
            var replacement = document.getElementById('rad_' + result.key + '_new_size');
            if (replacement) {
              replacement.value = '';
              replacement.dataset.userSelected = 'no';
            }
            updateIfNotDelegated(event);
          });
        }
      }
      if (index === 1) firstField = field;
    }
    if (quantityField && quantityField.dataset.existingRadiatorWired !== 'yes') {
      quantityField.dataset.existingRadiatorWired = 'yes';
      quantityField.addEventListener('change', function (event) {
        if (newQuantityField &&
            newQuantityField.dataset.existingQuantityLinked !== 'no') {
          newQuantityField.value = String(Math.max(1, Math.min(2,
            Math.round(numberValue('rad_' + result.key + '_ex_quantity', 1)) || 1)));
        }
        updateIfNotDelegated(event);
      });
      quantityField.title = 'Defaults to one. Select the quantity to record each existing radiator separately.';
    }
    if (newQuantityField &&
        newQuantityField.dataset.existingQuantityLinked !== 'yes' &&
        newQuantityField.dataset.existingQuantityLinked !== 'no') {
      newQuantityField.dataset.existingQuantityLinked = 'yes';
      newQuantityField.addEventListener('change', function () {
        newQuantityField.dataset.existingQuantityLinked = 'no';
      });
    }
    if (newQuantityField && newQuantityField.closest('.field')) {
      newQuantityField.closest('.field').hidden = Boolean(result.partialRetention);
    }
    return firstField;
  }

  function setSingleRadiatorChoice(field, value, label) {
    if (!field) return;
    field.innerHTML = '';
    var choice = document.createElement('option');
    choice.value = value;
    choice.textContent = label;
    field.appendChild(choice);
    field.value = value;
  }

  function configureRadiatorSelect(result) {
    var field = document.getElementById('rad_' + result.key + '_new_size');
    if (!field) return null;
    var existingFieldsWrap = document.getElementById('hl_' + result.key +
      '_existing_radiator_fields');
    if (existingFieldsWrap) existingFieldsWrap.hidden = false;
    var existingValue = field.value;
    if (field.tagName !== 'SELECT') {
      var select = document.createElement('select');
      select.id = field.id;
      select.dataset.id = field.dataset.id;
      select.className = field.className;
      select.setAttribute('aria-label', result.roomName + ' - Replacement radiator');
      select.dataset.userSelected = field.dataset.userSelected || 'no';
      field.replaceWith(select);
      field = select;
    }
    field.disabled = false;
    var secondField = document.getElementById('rad_' + result.key + '_new_size_2');
    var secondWrap = document.getElementById('hl_' + result.key + '_second_radiator_wrap');
    if (field.dataset.stelradWired !== 'yes') {
      field.dataset.stelradWired = 'yes';
      field.addEventListener('change', function (event) {
        field.dataset.userSelected = 'yes';
        updateIfNotDelegated(event);
      });
    }
    if (secondField && secondField.dataset.stelradWired !== 'yes') {
      secondField.dataset.stelradWired = 'yes';
      secondField.addEventListener('change', function (event) {
        secondField.dataset.userSelected = 'yes';
        updateIfNotDelegated(event);
      });
    }

    var radiator = result.radiator;
    var usesTwo = radiator && radiator.usesTwo && !result.newRadiatorDeclined;
    if (result.sharedRadiatorHostName) {
      setSingleRadiatorChoice(field, 'Shared radiator',
        'Supplied by ' + result.sharedRadiatorHostName + ' radiator');
      setRadiatorFieldLabel(result.key, 'new_size', result.roomName + ' - Replacement radiator');
      field.title = result.roomName + ' heat loss is included in the radiator selected for ' +
        result.sharedRadiatorHostName + '.';
      if (secondWrap) secondWrap.hidden = true;
      if (secondField) secondField.value = '';
      return { first: field, second: secondField };
    }
    if (result.customerRefused) {
      setSingleRadiatorChoice(field, 'Refused', 'Refused');
      setRadiatorFieldLabel(result.key, 'new_size', result.roomName + ' - Replacement radiator');
      field.title = 'The customer refused radiator work for this room.';
      if (secondWrap) secondWrap.hidden = true;
      if (secondField) secondField.value = '';
      return { first: field, second: secondField };
    }

    if (result.partialRetention) {
      if (secondWrap) secondWrap.hidden = true;
      if (secondField) secondField.value = '';
      var replacementIndex = result.replacedRadiatorIndexes[0];
      setRadiatorFieldLabel(result.key, 'new_size', result.roomName +
        (replacementIndex ? ' - Replacement for radiator ' + replacementIndex : ' - No replacement'));
      field.setAttribute('aria-label', result.roomName + ' - Replacement radiator');
      populateRadiatorSelect(field, radiator ? (radiator.displayOptions || radiator.options) : [],
        radiator && radiator.selected ? radiator.selected.size : '',
        !result.retentionComplete ? 'Confirm the kept radiator output first' :
          result.replacementRequirementWatts <= 0 ? 'Kept radiator output covers the requirement' :
          !replacementIndex ? 'Both radiators kept, additional heat required' :
          'Choose one replacement for the remaining demand',
        result.replacementRequirementWatts, false, false);
      field.disabled = !result.complete || !result.retentionComplete || !replacementIndex ||
        result.replacementRequirementWatts <= 0;
      field.title = 'Only the remaining demand after the kept radiator output is used to size this replacement.';
      return { first: field, second: secondField };
    }

    var warningPlaceholder = radiator && radiator.temperatureWarning
      ? 'Review the radiator design temperature'
      : result.keepingExistingAdequateRadiator
        ? 'Keep the existing radiator, or choose a replacement'
        : 'Choose a suitable radiator';
    var adequateAssessment = result.radiatorOutcome === 'Assess existing radiator' &&
      result.existingRadiatorAdequate && result.radiator;
    if (adequateAssessment) {
      // Keep the adequate no-replacement default and recorded same-size option,
      // while also offering catalogue choices that meet the calculated load.
      setRadiatorFieldLabel(result.key, 'new_size', result.roomName +
        ' - Replacement radiator');
      field.setAttribute('aria-label', result.roomName +
        ' - Replacement radiator');
      populateRadiatorSelect(
        field,
        radiator.displayOptions || radiator.options,
        field.dataset.userSelected === 'yes' ? existingValue : '',
        'Existing radiator is adequate, no replacement required',
        result.totalWatts,
        false,
        false
      );
      field.title = 'The recorded existing radiator already meets the calculated room ' +
        'requirement. Keep it, select the same size to record a replacement, or choose ' +
        'a listed suitable replacement that meets the required output.';
      if (secondWrap) secondWrap.hidden = true;
      if (secondField) secondField.value = '';
      return { first: field, second: secondField };
    }
    populateRadiatorSelect(
      field,
      radiator ? (radiator.displayOptions || radiator.options) : [],
      result.keepingExistingAdequateRadiator
        ? NO_NEW_RADIATOR_SELECTION
        : result.newRadiatorDeclined
        ? NO_NEW_RADIATOR_SELECTION
        : radiator && radiator.selectedFirst ? radiator.selectedFirst.size : existingValue,
      result.totalWatts <= 0 ? 'No radiator output required' :
        (usesTwo ? 'Choose radiator 1' : warningPlaceholder),
      result.totalWatts,
      Boolean(usesTwo),
      true,
      result.newRadiatorDeclined && result.existingRadiator &&
        !result.existingRadiatorAdequate
        ? 'Radiator refused, undersized | use Existing Size output'
        : 'Keep existing radiator | use Existing Size output'
    );
    setRadiatorFieldLabel(result.key, 'new_size', result.roomName +
      (usesTwo ? ' - Radiator 1' : ' - Replacement radiator'));
    field.setAttribute('aria-label', result.roomName +
      (usesTwo ? ' - Radiator 1' : ' - Replacement radiator'));
    if (secondField) {
      if (secondWrap) secondWrap.hidden = !usesTwo;
      if (usesTwo) {
        secondField.disabled = false;
        populateRadiatorSelect(
          secondField,
          radiator.displaySecondOptions || radiator.secondOptions,
          radiator.selectedSecond ? radiator.selectedSecond.size : secondField.value,
          radiator.temperatureWarning ? 'Review the radiator design temperature' :
            'Choose radiator 2',
          result.totalWatts,
          true
        );
        delete secondField.dataset.restoredValue;
        secondField.setAttribute('aria-label', result.roomName + ' - Radiator 2');
      } else {
        secondField.value = '';
        delete secondField.dataset.restoredValue;
      }
    }
    field.title = 'Suitable Stelrad Elite and Myson fan-convector options at the selected design temperature. ' +
      'At least four closest adequate choices are offered where the catalogue permits. ' +
      'Larger alternatives beyond 50% oversize are labelled and require manual selection.';
    return { first: field, second: secondField };
  }

  function formatWallLength(length) {
    return Math.max(0, Number(length) || 0).toFixed(2).replace(/\.00$/, '');
  }

  // Compare the final display string, not just watts: geometry, warnings and
  // shared-room details can change independently of the headline result.
  var roomMarkup = new WeakMap();
  function setRoomMarkup(element, html) {
    var previous = roomMarkup.get(element);
    if (previous && previous.html === html && previous.first === element.firstChild) return;
    element.innerHTML = html;
    roomMarkup.set(element, { html: html, first: element.firstChild });
  }

  function renderRoomGeometry(result) {
    var geometry = document.getElementById('hl_' + result.key + '_geometry');
    var internalSection = document.getElementById('hl_' + result.key + '_internal_wall');
    var internalHelp = document.getElementById('hl_' + result.key + '_internal_wall_help');
    var internalCountField = document.getElementById(
      'hl_' + result.key + '_internal_wall_count');
    var internalCountMode = document.getElementById(
      'hl_' + result.key + '_internal_wall_count_mode');
    var hasDimensions = result.length > 0 && result.width > 0;
    if (geometry) {
      if (!hasDimensions) {
        setRoomMarkup(geometry, 'Enter the room length and width to see its wall geometry.');
      } else if (result.enteredWallLength > 0) {
        setRoomMarkup(geometry, '<span>Room perimeter <strong>' +
          formatWallLength(result.perimeter) + ' m</strong></span><span>Exposed <strong>' +
          formatWallLength(result.enteredWallLength) + ' m</strong></span><span>Internal <strong>' +
          formatWallLength(result.calculatedInternalWallLength) + ' m</strong></span>');
      } else if (result.wallLength > 0) {
        setRoomMarkup(geometry, '<span>Room perimeter <strong>' +
          formatWallLength(result.perimeter) + ' m</strong></span><span>Exposed estimate <strong>' +
          formatWallLength(result.wallLength) + ' m</strong></span><span>Enter an exposed-wall measurement to calculate the remaining internal walls.</span>');
      } else {
        setRoomMarkup(geometry, '<span>Room perimeter <strong>' +
          formatWallLength(result.perimeter) + ' m</strong></span><span>Enter an exposed-wall measurement to calculate the remaining internal walls.</span>');
      }
    }
    if (internalSection) internalSection.hidden = !hasDimensions;
    if (internalCountField) {
      if (!internalCountField.dataset.hlCountWired) {
        internalCountField.dataset.hlCountWired = 'yes';
        if (!internalCountField.dataset.hlCountManual) {
          internalCountField.dataset.hlCountManual = internalCountField.value === '' ? 'no' : 'yes';
        }
        var markInternalWallCountManual = function () {
          internalCountField.dataset.hlCountManual = 'yes';
          if (internalCountMode) internalCountMode.value = 'manual';
        };
        // Selects emit input before change: mark intent before recalculation can
        // replace the selected value with the automatic suggestion.
        internalCountField.addEventListener('input', markInternalWallCountManual, true);
        internalCountField.addEventListener('change', markInternalWallCountManual, true);
      }
      if (internalCountField.dataset.hlCountManual !== 'yes') {
        internalCountField.value = String(result.internalWallCount);
      }
      if (internalCountMode) internalCountMode.value =
        internalCountField.dataset.hlCountManual === 'yes' ? 'manual' : 'automatic';
    }
    if (internalHelp && hasDimensions) {
      internalHelp.textContent = formatWallLength(result.calculatedInternalWallLength) +
        ' m is the remaining perimeter after the exposed wall. Enter each internal wall separately.';
    }
    for (var wallIndex = 1; wallIndex <= 4; wallIndex += 1) {
      var wallWrap = document.getElementById('hl_' + result.key +
        '_internal_segment_' + wallIndex + '_wrap');
      if (wallWrap) wallWrap.hidden = wallIndex > result.internalWallCount;
    }
    refreshOpeningMeasurementFields(result.key, 'window', 3);
    refreshOpeningMeasurementFields(result.key, 'door', 2);
  }

  function refreshOpeningMeasurementFields(key, opening, maximumCount) {
    var type = stringValue('hl_' + key + '_' + opening + '_type');
    var hasOpening = Boolean(type) && (opening === 'window'
      ? type !== 'No windows'
      : type !== 'No external door');
    var count = Math.max(0, Math.min(maximumCount, Math.round(numberValue(
      'hl_' + key + '_' + opening + '_count', 0))));
    var countWrap = document.getElementById('hl_' + key + '_' + opening +
      '_count_wrap');
    if (countWrap) countWrap.hidden = !hasOpening;
    var group = document.getElementById('hl_' + key + '_' + opening +
      '_measurements_wrap');
    if (group) group.hidden = !hasOpening || count === 0;
    for (var index = 1; index <= maximumCount; index += 1) {
      var wrapper = document.getElementById('hl_' + key + '_' + opening + '_' +
        index + '_wrap');
      if (wrapper) wrapper.hidden = !hasOpening || index > count;
    }
  }

  function sharedRadiatorRequirementDescription(result) {
    var rawWatts = Math.max(0, Number(result.sharedRadiatorRawCombinedWatts) || 0);
    var adjustmentWatts = Math.max(0,
      Number(result.sharedRadiatorTransferAdjustmentWatts) || 0);
    var requirementWatts = Math.max(0, Number(result.radiatorRequirementWatts) || 0);
    var description = 'Combined room heat loss: ' + Math.round(rawWatts) + ' W (' +
      (rawWatts / 1000).toFixed(2) + ' kW).';
    if (adjustmentWatts > 0.5) {
      description += ' Heated internal-wall transfer adjustment: minus ' +
        Math.round(adjustmentWatts) + ' W.';
    } else {
      description += ' No heated internal-wall transfer adjustment.';
    }
    return description + ' Radiator sizing requirement: ' + Math.round(requirementWatts) +
      ' W (' + (requirementWatts / 1000).toFixed(2) + ' kW).';
  }

  function internalDoorAreaText(room, compact) {
    var each = STANDARD_INTERNAL_DOOR_AREA.toFixed(2);
    var unit = compact && room.internalDoorCount === 1 ? 'm²' : ' m²';
    return room.internalDoorCount + ' × ' + each + unit +
      (room.internalDoorCount > 1 ? ' (' + room.internalDoorArea.toFixed(2) + ' m² total)' : '');
  }

  function renderRoomResult(result) {
    renderRoomGeometry(result);
    updateRadiatorRequirementDisplay(result);
    var resultBox = document.getElementById('hl_' + result.key + '_result');
    var summary = document.getElementById('hl_' + result.key + '_summary');
    var radKw = document.getElementById('rad_' + result.key + '_kw');
    var radOutput = document.getElementById('rad_' + result.key + '_output');
    configureExistingRadiatorSelect(result);
    if (result.customerRefused) {
      configureRadiatorSelect(result);
      if (radKw) {
        radKw.value = result.complete
          ? (result.radiatorRequirementWatts / 1000).toFixed(2)
          : '';
        radKw.placeholder = result.complete ? '' : 'Complete heat loss details';
        radKw.readOnly = true;
      }
      if (radOutput) {
        radOutput.value = result.existingRadiator
          ? (result.existingRadiator.watts / 1000).toFixed(2)
          : (result.complete ? '0.00' : '');
        radOutput.readOnly = true;
        radOutput.title = result.existingRadiator
          ? existingRadiatorOutputDescription(result.existingRadiator)
          : 'No existing radiator output has been recorded.';
      }
      if (summary) summary.textContent = 'Refused';
      if (resultBox) {
        setRoomMarkup(resultBox,
          '<div class="hl-result-main"><strong>Refused</strong></div>' +
          '<div class="hl-result-breakdown">Customer refused radiator work for this room. ' +
          (result.existingRadiator
            ? 'The retained radiator output is included in the total.'
            : 'Record the existing radiator size to include its retained output.') +
          '</div>' +
          (result.warnings.length
            ? '<div class="hl-warning">' + escapeHtml(result.warnings.join('. ')) + '</div>'
            : ''));
      }
      return;
    }
    if (result.radiatorOutcome === 'Assess existing radiator' &&
        result.existingRadiator && !result.complete) {
      var incompleteRadiatorFields = configureRadiatorSelect(result);
      if (incompleteRadiatorFields && incompleteRadiatorFields.first) {
        setSingleRadiatorChoice(incompleteRadiatorFields.first, '',
          'Complete heat loss details to assess this radiator');
        incompleteRadiatorFields.first.disabled = true;
        incompleteRadiatorFields.first.title =
          'Complete the missing heat-loss details before choosing a replacement radiator.';
      }
      if (radKw) {
        radKw.value = '';
        radKw.placeholder = 'Complete heat loss details';
        radKw.title = result.warnings.join('. ');
        radKw.readOnly = true;
      }
      if (radOutput) {
        radOutput.value = (result.existingRadiator.watts / 1000).toFixed(2);
        radOutput.readOnly = true;
        radOutput.title = existingRadiatorOutputDescription(result.existingRadiator);
      }
      if (summary) summary.textContent = 'Incomplete heat loss';
      if (resultBox) {
        setRoomMarkup(resultBox,
          '<div class="hl-result-main"><strong>Complete the heat-loss details</strong></div>' +
          '<div class="hl-result-breakdown">Existing radiator ' +
          escapeHtml(result.existingRadiator.size) + ' recorded at ' +
          (result.existingRadiator.watts / 1000).toFixed(2) +
          ' kW. Its suitability cannot be assessed until the room requirement is calculated.</div>' +
          '<div class="hl-warning">' + escapeHtml(result.warnings.join('. ')) + '</div>');
      }
      return;
    }
    if (!result.started) {
      clearCalculatedRadiatorFields(result.key);
      if (resultBox) {
        setRoomMarkup(resultBox, '<div class="hl-result-main">Enter the room length and width</div>');
      }
      if (summary) summary.textContent = 'Uses room dimensions';
      return;
    }
    if (!result.complete) {
      clearCalculatedRadiatorFields(result.key);
      if (resultBox) {
        setRoomMarkup(resultBox, '<div class="hl-result-main">Incomplete room</div>' +
          '<div class="hl-warning">' + escapeHtml(result.warnings.join('. ')) + '</div>');
      }
      if (summary) summary.textContent = 'Incomplete';
      return;
    }
    var roomKw = result.totalWatts / 1000;
    var sharedRadiatorDisplay = window.RadiatorSizing.sharedRadiatorDisplay({
      roomWatts: result.totalWatts,
      radiatorRequirementWatts: result.radiatorRequirementWatts,
      suppliedRoomNames: result.sharedRadiatorRoomNames,
      suppliedByRoomName: result.sharedRadiatorHostName
    });
    if (radKw) {
      var displayedRequirementWatts = sharedRadiatorDisplay.suppliedByRoomName
        ? sharedRadiatorDisplay.individualRequirementWatts
        : sharedRadiatorDisplay.radiatorSizingRequirementWatts;
      radKw.value = (displayedRequirementWatts / 1000).toFixed(2);
      radKw.placeholder = '';
      radKw.readOnly = true;
      radKw.title = sharedRadiatorDisplay.suppliedByRoomName
        ? 'Individual room heat loss. This room is supplied by the radiator selected for ' +
          sharedRadiatorDisplay.suppliedByRoomName + '.'
        : sharedRadiatorDisplay.suppliedRoomNames.length
          ? sharedRadiatorRequirementDescription(result)
          : 'Required emitter output after the selected radiator connection allowance.';
    }
    var radiatorFields = configureRadiatorSelect(result);
    if (result.effectiveRadiator) {
      if (radOutput) {
        radOutput.value = (result.effectiveRadiator.watts / 1000).toFixed(2);
        radOutput.readOnly = true;
        radOutput.title = result.newRadiatorDeclined
          ? existingRadiatorOutputDescription(result.existingRadiator)
          : result.radiatorOutcome === 'New radiator required'
          ? 'Temperature-corrected Stelrad output.'
          : 'Temperature-corrected output of the selected existing-size radiator.';
      }
    } else {
      if (!result.sharedRadiatorHostName && !result.newRadiatorDeclined) {
        if (radiatorFields && radiatorFields.first) radiatorFields.first.value = '';
        if (radiatorFields && radiatorFields.second) radiatorFields.second.value = '';
      }
      if (radOutput) {
        radOutput.value = result.newRadiatorDeclined ? '0.00' : '';
        radOutput.readOnly = true;
        radOutput.title = result.newRadiatorDeclined
          ? 'No new radiator selected at the customer’s request.'
          : '';
      }
    }
    var radiatorHtml = '';
    if (result.sharedRadiatorHostName) {
      radiatorHtml = '<div class="hl-radiator-result"><b>Shared radiator:</b> ' +
        'This room is supplied by the radiator selected for ' +
        escapeHtml(result.sharedRadiatorHostName) + '.</div>';
    } else if (result.sharedRadiatorRoomNames.length) {
      radiatorHtml = '<div class="hl-radiator-result"><b>Shared radiator:</b> ' +
        'This radiator also supplies ' +
        escapeHtml(result.sharedRadiatorRoomNames.join(' and ')) +
        '. ' + sharedRadiatorRequirementDescription(result) + '</div>';
    }
    var adequateAssessmentResult = result.radiatorOutcome === 'Assess existing radiator' &&
      result.existingRadiatorAdequate;
    if (result.existingRadiator && !adequateAssessmentResult) {
      radiatorHtml += '<div class="hl-radiator-result"><b>Existing radiator:</b> ' +
        escapeHtml(result.existingRadiator.size) + ' gives ' +
          (result.existingRadiator.watts / 1000).toFixed(2) + ' kW. ' +
          (result.existingRadiatorAdequate
            ? (result.radiatorOutcome === 'Assess existing radiator'
              ? '<strong>No new radiator is required.</strong>'
              : 'It meets the calculated room requirement.')
            : 'It is below the room requirement' +
              (result.radiatorOutcome === 'Assess existing radiator'
                ? ', so a new size is shown above.'
                : '.')) +
        '</div>';
    }
    if (result.partialRetention) {
      radiatorHtml += '<div class="hl-radiator-result">' + retainedRadiatorPlanHtml(result) + '</div>';
    } else if (result.keepingExistingAdequateRadiator && result.radiator) {
      radiatorHtml += '<div class="hl-radiator-result"><b>Existing radiator kept:</b> ' +
        escapeHtml(result.existingRadiator.size) + ' gives ' +
        (result.existingRadiator.watts / 1000).toFixed(2) +
        ' kW. <strong>No new radiator is required.</strong> ' +
        'If it is replaced, choose the recorded same size or a suitable replacement that meets the required output.' +
        '<small>Output adjusted for the selected design temperature at ΔT' +
        result.radiator.deltaT.toFixed(1) + '.</small></div>';
    } else if (adequateAssessmentResult && result.radiator && result.radiator.selected) {
      var sameSizeReplacement = result.radiator.selected.existingReplacement;
      radiatorHtml += '<div class="hl-radiator-result"><b>' +
        (sameSizeReplacement ? 'Same-size replacement:' : 'Recommended replacement:') +
        '</b> ' + escapeHtml(result.radiator.selected.size) + ' gives ' +
        (result.radiator.selected.watts / 1000).toFixed(2) +
        (result.radiator.selected.watts < result.radiatorRequirementWatts
          ? ' kW, below the calculated radiator requirement. '
          : ' kW, which meets the calculated room requirement. ') +
        (sameSizeReplacement
          ? 'The new radiator matches the size of the one removed.'
          : result.radiator.selected.watts < result.radiatorRequirementWatts
            ? 'This is a deliberate undersized bathroom LV selection; see the shortfall warning.'
            : 'This is a suitable catalogue size for the calculated output.') +
        '<small>Output adjusted for the selected design temperature at ΔT' +
        result.radiator.deltaT.toFixed(1) + '.</small></div>';
    } else if (result.newRadiatorDeclined) {
      radiatorHtml += '<div class="hl-radiator-result"><b>New radiator:</b> ' +
        'No new radiator selected.' +
        (result.existingRadiator
          ? ' The recorded existing output remains subject to the comparison above.'
          : ' Select the installed height, width and panel type in Existing Size to record its output.') +
        '</div>';
    } else if (result.radiator) {
      var selectedIsMyson = result.radiator.selected &&
        (result.radiator.selected.manufacturer === 'Myson' ||
          result.radiator.selectedFirst &&
            result.radiator.selectedFirst.manufacturer === 'Myson');
      var suitableOptionCount = result.radiator.options.filter(function (option) {
        return !option.existingReplacement;
      }).length;
      radiatorHtml += '<div class="hl-radiator-result"><b>' +
        (selectedIsMyson ? 'Myson fan convector' : 'Stelrad Elite') + ' at ' +
        result.radiator.flow.toFixed(0) + '/' +
        result.radiator.returnTemperature.toFixed(0) + '°C:</b> ' +
        (result.radiator.temperatureWarning
          ? 'Enter valid temperatures with a ΔT from 20°C to 65°C.'
          : result.radiator.selected
            ? result.radiator.usesTwo
              ? result.radiator.selectedFirst.size + ' plus ' +
                result.radiator.selectedSecond.size + ' gives ' +
                (result.radiator.selected.watts / 1000).toFixed(2) +
                ' kW combined. ' + result.radiator.pairCount +
                ' valid combinations meet the 50% oversize limit.'
              : result.radiator.selected.size + ' gives ' +
                (result.radiator.selected.watts / 1000).toFixed(2) + ' kW. ' +
                suitableOptionCount + ' suitable size' +
                (suitableOptionCount === 1 ? '' : 's') +
                ' within the 50% oversize limit ' +
                (suitableOptionCount === 1 ? 'is' : 'are') +
                ' available in the New Size dropdown.' +
                (result.radiator.options.some(function (option) {
                  return option.existingReplacement;
                })
                  ? ' The recorded existing size is offered as well.'
                  : '')
            : result.radiator.usesTwo
              ? 'No two-radiator combination meets the room requirement within the 50% oversize limit.'
              : 'No single radiator option meets the room requirement within the 50% oversize limit.') +
        (result.radiator.temperatureWarning ? '' :
          '<small>Output adjusted for the selected design temperature at ΔT' +
          result.radiator.deltaT.toFixed(1) + '.</small>') +
        '</div>';
    }
    if (result.radiator && !result.radiator.temperatureWarning && result.radiatorRequirementWatts > 0) {
      var displayedChoices = result.radiator.displayOptions || result.radiator.options;
      var normalSizes = new Set(result.radiator.options.map(function (option) { return option.size; }));
      var extraChoices = displayedChoices.filter(function (option) {
        return !normalSizes.has(option.size) && !option.bathroomLvChoice;
      }).length;
      if (displayedChoices.some(function (option) { return option.bathroomLvChoice; })) {
        radiatorHtml += '<div class="hl-radiator-result"><small>Myson Hi-Line LV 7-4 is always listed for bathrooms. ' +
          'An undersized LV may be selected deliberately with a shortfall warning, never as an automatic recommendation. Unverified output or incompatible size/type limits remain blocked.</small></div>';
      }
      if (extraChoices) radiatorHtml += '<div class="hl-radiator-result"><small>' +
        extraChoices + ' additional closest-output alternative(s) are offered to provide at least four choices. ' +
        'Options beyond the 50% oversize limit are labelled; the automatic recommendation is unchanged.</small></div>';
      if (displayedChoices.filter(function (option) {
        return !option.disabled && option.unavailableReason !== 'below required output';
      }).length < 4) {
        radiatorHtml += '<div class="hl-radiator-result"><small>' +
          'Fewer than four adequate choices fit the available catalogue and recorded size limits; ' +
          'Only the bathroom LV permits a deliberate undersized selection; unsupported outputs remain blocked.</small></div>';
      }
    }
    if (summary) {
      summary.textContent = result.existingRadiatorAdequate
        ? 'Existing radiator adequate'
        : Math.round(result.totalWatts) + ' W';
    }
    if (resultBox) {
      var ventilationDetails = result.baseAch.toFixed(2) + ' ACH base';
      if (result.ventilationSystem === 'Mechanical ventilation with heat recovery (MVHR)') {
        ventilationDetails += ', ' + result.mvhrEfficiency.toFixed(0) + '% heat recovery';
      }
      if (result.deviceFlowM3h > 0) {
        ventilationDetails += ', +' + result.deviceFlowM3h.toFixed(0) + ' m³/h ' +
          result.ventilationDevice.toLowerCase();
      }
      if (result.pivFlowM3h > 0) {
        ventilationDetails += ', +' + result.pivFlowM3h.toFixed(1) + ' m³/h PIV share';
      }
      if (result.chimneyAch > 0) {
        ventilationDetails += ', +' + result.chimneyAch.toFixed(1) + ' ACH open chimney' +
          (result.chimneyRestricted ? ' with restrictor' : ' without restrictor');
      }
      var factorDetails = result.factorMultiplier !== 1
        ? ' &nbsp; Design allowances: ×' + result.factorMultiplier.toFixed(2) +
          ' (' + (result.factorWatts >= 0 ? '+' : '') + Math.round(result.factorWatts) + ' W)'
        : '';
      var gainDetails = result.internalWallWatts < 0
        ? ' &nbsp; Internal-wall gain: ' + Math.round(result.internalWallWatts) + ' W'
        : '';
      var internalDoorDetails = result.internalDoorCount > 0
        ? ' &nbsp; Internal doors: ' + internalDoorAreaText(result, false) +
          ' at U ' + result.internalDoorU.toFixed(2)
        : '';
      var radiatorFactorDetails = result.radiatorOutputFactor !== 1
        ? ' &nbsp; Installation/finish output factor: ×' +
          result.radiatorOutputFactor.toFixed(2)
        : '';
      var connectionFactorDetails = result.radiatorConnectionOutputFactor !== 1
        ? ' &nbsp; ' + escapeHtml(result.radiatorConnection) +
          ' output factor: ×' + result.radiatorConnectionOutputFactor.toFixed(2)
        : '';
      setRoomMarkup(resultBox,
        '<div class="hl-result-main"><strong>' + Math.round(result.totalWatts) +
        ' W</strong> (' + roomKw.toFixed(2) + ' kW)' +
        (result.assumedWall ? '<span class="hl-assumption">wall length estimated</span>' : '') +
        '</div><div class="hl-result-breakdown">Fabric: ' +
        Math.round(result.fabricWatts) + ' W &nbsp; Ventilation: ' +
        Math.round(result.ventilationWatts) + ' W &nbsp; Load density: ' +
        result.wattsPerSquareMetre.toFixed(1) + ' W/m²' + factorDetails + gainDetails +
        internalDoorDetails + radiatorFactorDetails + connectionFactorDetails + '<br><small>' +
        escapeHtml(ventilationDetails) + '; effective heat-loss airflow ' +
        result.ach.toFixed(2) + ' ACH.</small></div>' + radiatorHtml +
        (result.warnings.length
          ? '<div class="hl-warning">' + escapeHtml(result.warnings.join('. ')) + '</div>'
          : ''));
    }
  }

  function refreshRadiatorRequirement(room) {
    var requirement = Math.max(0, Number(room.radiatorRequirementWatts) || 0);
    var isAssessment = room.radiatorOutcome === 'Assess existing radiator';
    room.existingRadiatorAdequate = Boolean(room.complete && room.existingRadiator &&
      room.existingRadiator.complete !== false && room.existingRadiator.watts >= requirement);
    room.keepingExistingAdequateRadiator = Boolean(isAssessment &&
      room.existingRadiatorAdequate && !stringValue('rad_' + room.key + '_new_size'));
    room.radiator = room.complete && requirement > 0 && !room.customerRefused
      ? recommendStelradElite(requirement, room.indoor,
        stringValue('rad_' + room.key + '_new_size'), room.key, room.roomName,
        isAssessment && room.existingRadiatorAdequate ? room.existingRadiator : null)
      : null;
    room.effectiveRadiator = room.customerRefused || room.newRadiatorDeclined
      ? room.existingRadiator
      : room.keepingExistingAdequateRadiator
        ? room.existingRadiator
        : room.radiator && room.radiator.selected
          ? room.radiator.selected
          : isAssessment && room.existingRadiatorAdequate
            ? room.existingRadiator
            : null;
    room.warnings = room.warnings.filter(function (warning) {
      return warning.indexOf('Existing radiator output is below') !== 0 &&
        warning.indexOf('Retained radiator output is below') !== 0 &&
        warning.indexOf('No single radiator option') !== 0 &&
        warning.indexOf('No two-radiator combination') !== 0;
    });
    if (room.customerRefused && room.existingRadiator &&
        room.existingRadiator.watts < requirement) {
      room.warnings.push('Retained radiator output is below the calculated room requirement');
    } else if ((room.newRadiatorDeclined || isAssessment) &&
        room.existingRadiator && room.existingRadiator.watts < requirement) {
      room.warnings.push('Existing radiator output is below the calculated room requirement');
    }
    if (room.radiator && !room.radiator.temperatureWarning && !room.radiator.selected) {
      room.warnings.push(room.radiator.usesTwo
        ? 'No two-radiator combination meets the room requirement within the 50% oversize limit'
        : 'No single radiator option meets the room requirement within the 50% oversize limit');
    }
  }

  // Use the final demand after internal transfers and shared-room grouping.
  // Emitters being removed must never contribute to the new output total.
  function applyRetainedRadiatorPlan(room) {
    room.partialRetention = false;
    room.retainedRadiators = [];
    room.retainedRadiatorWatts = 0;
    room.retentionComplete = true;
    room.replacedRadiatorIndexes = [];
    room.replacementRequirementWatts = room.radiatorRequirementWatts;
    if (numberValue('rad_' + room.key + '_ex_quantity', 1) !== 2 || room.customerRefused ||
        room.newRadiatorDeclined || room.sharedRadiatorHostName) return;
    var keepIndexes = [1, 2].filter(function (index) {
      return stringValue('rad_' + room.key + '_ex_keep' + (index > 1 ? '_' + index : '')) === 'yes';
    });
    if (!keepIndexes.length) return;
    room.partialRetention = true;
    room.keepingExistingAdequateRadiator = false;
    room.replacedRadiatorIndexes = [1, 2].filter(function (index) { return !keepIndexes.includes(index); });
    room.warnings = room.warnings.filter(function (warning) {
      return !/^(No single radiator option|No two-radiator combination|Selected radiator output is above|Kept radiator|Both radiators are kept)/.test(warning);
    });
    keepIndexes.forEach(function (index) {
      var unit = existingRadiatorUnitForRoom(room.key, room.indoor, room.roomName, index);
      var suffix = index > 1 ? '_' + index : '';
      var basis = stringValue('rad_' + room.key + '_ex_custom_temp' + suffix);
      var confirmed = unit && (!unit.customOutput || (basis.trim() !== '' && Number(basis) > 0 &&
        Math.abs(Number(basis) - currentRadiatorDeltaT(room.indoor)) < 0.05));
      if (!confirmed) {
        room.retentionComplete = false;
        room.warnings.push('Kept radiator ' + index + ': record a recognised size or confirm its custom output at the current design temperature before sizing the replacement.');
      }
      if (confirmed) room.retainedRadiators.push(Object.assign({}, unit, { index: index }));
    });
    room.retainedRadiatorWatts = room.retainedRadiators.reduce(function (sum, unit) { return sum + unit.watts; }, 0);
    room.replacementRequirementWatts = Math.max(0, room.radiatorRequirementWatts - room.retainedRadiatorWatts);
    room.radiator = room.complete && room.retentionComplete && room.replacedRadiatorIndexes.length &&
      room.replacementRequirementWatts > 0
      ? recommendStelradElite(room.replacementRequirementWatts, room.indoor,
        stringValue('rad_' + room.key + '_new_size'), room.key, room.roomName, null, true) : null;
    var replacement = room.radiator && room.radiator.selected;
    var units = room.retainedRadiators.concat(replacement ? [replacement] : []);
    room.effectiveRadiator = room.retentionComplete && units.length ? {
      size: units.map(function (unit) { return unit.size; }).join(' + '),
      watts: units.reduce(function (sum, unit) { return sum + unit.watts; }, 0),
      quantity: units.length,
      first: units[0], second: units[1]
    } : null;
    if (room.complete && room.retentionComplete && room.replacementRequirementWatts > 0) {
      if (!room.replacedRadiatorIndexes.length) {
        room.warnings.push('Both radiators are kept but their combined output is below the room requirement. Additional heat is required.');
      } else if (!replacement && room.radiator && !room.radiator.temperatureWarning) {
        room.warnings.push('No single radiator option meets the remaining demand within the 50% oversize limit');
      }
      if (replacement && replacement.watts > room.replacementRequirementWatts * 1.5 + 0.01) {
        room.warnings.push('Selected radiator output is above the 50% oversize limit for the remaining demand; review sizing and controls.');
      }
    }
  }

  function retainedRadiatorPlanHtml(room) {
    var lines = room.retainedRadiators.map(function (unit) {
      return '<b>Existing radiator ' + unit.index + ' kept:</b> ' + escapeHtml(unit.size) +
        ' gives ' + (unit.watts / 1000).toFixed(2) + ' kW.';
    });
    if (!room.complete) lines.push('Complete heat-loss details before sizing a replacement.');
    else if (!room.retentionComplete) lines.push('Confirm the kept radiator output before sizing a replacement.');
    else {
      lines.push('Remaining demand: ' + (room.replacementRequirementWatts / 1000).toFixed(2) + ' kW.');
      var replacement = room.radiator && room.radiator.selected;
      if (replacement) lines.push('<b>Replacement for radiator ' + room.replacedRadiatorIndexes[0] +
        ':</b> ' + escapeHtml(replacement.size) + ' gives ' + (replacement.watts / 1000).toFixed(2) + ' kW.');
      else if (room.replacementRequirementWatts <= 0) lines.push('No new radiator is required.');
      else lines.push('Additional heat is required; no adequate replacement has been selected.');
      if (room.effectiveRadiator) lines.push('Kept + replacement output: ' +
        (room.effectiveRadiator.watts / 1000).toFixed(2) + ' kW combined.');
    }
    return lines.join('<br>');
  }
  window.retainedRadiatorPlanHtmlV60 = retainedRadiatorPlanHtml;

  function applyHeatedInternalWallTransfers(results) {
    var byKey = {};
    results.forEach(function (room) {
      byKey[room.key] = room;
      room.receivedInternalWallWatts = 0;
    });
    results.forEach(function (room) {
      var adjacent = byKey[room.adjacentRoomKey];
      if (!room.complete || !adjacent || !adjacent.complete ||
          room.internalWallWatts <= 0 || adjacent.key === room.key) return;
      adjacent.receivedInternalWallWatts += room.internalWallWatts;
    });
    results.forEach(function (room) {
      var rawRequirement = Math.max(0,
        room.totalWatts - room.receivedInternalWallWatts);
      room.radiatorRequirementWatts = window.HeatLossCalculations.radiatorSizingRequirement(
        rawRequirement, room.radiatorConnection
      );
      refreshRadiatorRequirement(room);
      applyRetainedRadiatorPlan(room);
    });
  }

  function applySharedRadiatorGroups(results) {
    var byKey = {};
    var groups = {};
    results.forEach(function (room) {
      byKey[room.key] = room;
      room.radiatorRequirementWatts = Number.isFinite(room.radiatorRequirementWatts)
        ? room.radiatorRequirementWatts
        : room.totalWatts;
      room.sharedRadiatorHostKey = '';
      room.sharedRadiatorHostName = '';
      room.sharedRadiatorRoomNames = [];
      room.sharedRadiatorRawCombinedWatts = 0;
      room.sharedRadiatorTransferAdjustmentWatts = 0;
    });
    results.forEach(function (room) {
      var hostKey = stringValue('hl_' + room.key + '_shared_radiator_with');
      var host = byKey[hostKey];
      var hostSharesAnotherRadiator = host &&
        stringValue('hl_' + host.key + '_shared_radiator_with') !== '';
      var guestHasConflictingOutcome = room.customerRefused || room.newRadiatorDeclined ||
        Boolean(room.partialRetention && hostKey);
      var hostCanSupply = host && host.complete && room.complete &&
        !hostSharesAnotherRadiator && host.radiatorOutcome !== 'Customer refused' &&
        (!host.newRadiatorDeclined || Boolean(host.existingRadiator));
      if (guestHasConflictingOutcome) {
        room.warnings.push('A shared radiator cannot be used while this room is marked as refused or retained');
        return;
      }
      if (!hostCanSupply || hostKey === room.key) return;
      if (!groups[hostKey]) groups[hostKey] = [];
      groups[hostKey].push(room);
      room.sharedRadiatorHostKey = hostKey;
      room.sharedRadiatorHostName = host.roomName;
      room.radiator = null;
      room.effectiveRadiator = null;
      room.keepingExistingAdequateRadiator = false;
    });
    Object.keys(groups).forEach(function (hostKey) {
      var host = byKey[hostKey];
      var suppliedRooms = groups[hostKey];
      host.sharedRadiatorRoomNames = suppliedRooms.map(function (room) {
        return room.roomName;
      });
      host.sharedRadiatorRawCombinedWatts = host.totalWatts + suppliedRooms.reduce(
        function (sum, room) { return sum + room.totalWatts; }, 0);
      host.radiatorRequirementWatts = host.radiatorRequirementWatts + suppliedRooms.reduce(
        function (sum, room) { return sum + room.radiatorRequirementWatts; }, 0);
      host.sharedRadiatorTransferAdjustmentWatts = Math.max(0,
        host.sharedRadiatorRawCombinedWatts - host.radiatorRequirementWatts);
      host.existingRadiatorAdequate = Boolean(host.existingRadiator &&
      host.existingRadiator.complete !== false &&
      host.existingRadiator.watts >= host.radiatorRequirementWatts);
      var isAssessment = host.radiatorOutcome === 'Assess existing radiator';
      host.keepingExistingAdequateRadiator = Boolean(isAssessment &&
        host.existingRadiatorAdequate && !stringValue('rad_' + host.key + '_new_size'));
      host.radiator = recommendStelradElite(host.radiatorRequirementWatts, host.indoor,
        stringValue('rad_' + host.key + '_new_size'), host.key, host.roomName,
        isAssessment && host.existingRadiatorAdequate ? host.existingRadiator : null);
      host.effectiveRadiator = host.newRadiatorDeclined
        ? host.existingRadiator
        : host.keepingExistingAdequateRadiator
        ? host.existingRadiator
        : host.radiator && host.radiator.selected
          ? host.radiator.selected
          : isAssessment && host.existingRadiatorAdequate
            ? host.existingRadiator
            : null;
      host.warnings = host.warnings.filter(function (warning) {
        return warning.indexOf('Existing radiator output is below') !== 0 &&
          warning.indexOf('No single radiator option') !== 0 &&
          warning.indexOf('No two-radiator combination') !== 0;
      });
      if (isAssessment && !host.existingRadiator) {
        host.warnings.push(existingRadiatorGuidance(host.key));
      } else if (isAssessment && !host.existingRadiatorAdequate) {
        host.warnings.push('Existing radiator output is below the combined room requirement');
      } else if (host.newRadiatorDeclined && (!host.existingRadiator ||
          !host.existingRadiatorAdequate)) {
        host.warnings.push(host.existingRadiator
          ? 'Retained radiator output is below the combined room requirement'
          : existingRadiatorGuidance(host.key));
      }
      if (host.radiator && !host.radiator.temperatureWarning &&
          !host.radiator.selected) {
        host.warnings.push(host.radiator.usesTwo
          ? 'No two-radiator combination meets the combined room requirement within the 50% oversize limit'
          : 'No single radiator option meets the combined room requirement within the 50% oversize limit');
      }
      applyRetainedRadiatorPlan(host);
    });
  }

  function propertyDetailText(calculation) {
    var included = calculation.includedRooms || [];
    var incomplete = calculation.incompleteRooms || [];
    var unstarted = calculation.unstartedRooms || [];
    if (!included.length && !incomplete.length) {
      return 'Enter at least one room to begin.';
    }
    var parts = [included.length + ' room' + (included.length === 1 ? '' : 's') + ' included'];
    if (incomplete.length) {
      parts.push(incomplete.length + ' incomplete (' + incomplete.map(function (room) {
        return room.roomName;
      }).join(', ') + ')');
    }
    if (unstarted.length) parts.push(unstarted.length + ' not started');
    var summary = parts.join(', ');
    if (!included.length) {
      return summary + '. No room is complete yet, so there is no property total.';
    }
    summary += ', ' + Math.round(calculation.totalWatts) + ' W total, ' +
      calculation.wattsPerSquareMetre.toFixed(1) + ' W/m² across entered rooms.';
    if (incomplete.length) {
      summary += ' Provisional: ' + incomplete.length + ' incomplete room' +
        (incomplete.length === 1 ? '' : 's') + ' ' +
        (incomplete.length === 1 ? 'is' : 'are') +
        ' excluded from the total while still sharing the ventilation flow. ' +
        'Complete them before relying on these figures.';
    }
    if (calculation.ventilationAge && calculation.ventilationAge.reviewRequired) {
      summary += ' Provisional: confirm year built or ventilation age category. ' +
        'The existing band assumption is retained until reviewed.';
    }
    return summary;
  }

  function refreshReferenceReadiness() {
    var target = document.getElementById('hl_reference_readiness');
    if (!target || !window.ReferenceMethodReadiness) return;
    var readiness = window.ReferenceMethodReadiness.evaluate({
      designStation: stringValue('hl_design_station'),
      groundStation: stringValue('hl_ground_station'),
      dwellingAttachment: stringValue('hl_dwelling_attachment'),
      ventilationStoreys: stringValue('hl_ventilation_storeys'),
      shelteredSides: stringValue('hl_ventilation_sheltered_sides'),
      airtightnessMethod: stringValue('hl_airtightness_method'),
      measuredAirPermeability50: stringValue('hl_measured_air_permeability_50'),
      measuredEnvelopeArea: stringValue('hl_measured_envelope_area'),
      measuredEnvelopeVolume: stringValue('hl_measured_envelope_volume'),
      designInfiltrationAch: stringValue('hl_design_infiltration_ach')
    });
    target.textContent = readiness.statusText;
    target.dataset.state = readiness.inputsComplete ? 'inputs-complete' : 'inputs-incomplete';
  }

  function propertyVentilationAge(roomAgeBand) {
    var propertyBand = stringValue('hl_property_age_band') || 'Unknown';
    var band = roomAgeBand || propertyBand;
    return window.HeatLossCalculations.resolveVentilationAge({
      ageBand: band,
      buildYear: band === propertyBand ? stringValue('hl_build_year') : '',
      override: stringValue('hl_ventilation_age_category')
    });
  }

  function refreshBuildYearControl(age) {
    var wrap = document.getElementById('hl_build_year_wrap');
    var field = document.getElementById('hl_build_year');
    var status = document.getElementById('hl_build_year_status');
    if (!wrap || !field || !status) return;
    wrap.hidden = !age.showYear;
    wrap.style.display = age.showYear ? '' : 'none';
    field.disabled = !age.showYear;
    field.min = age.minYear == null ? '' : String(age.minYear);
    field.max = age.maxYear == null ? '' : String(age.maxYear);
    field.setAttribute('aria-invalid', String(age.showYear &&
      stringValue('hl_build_year') !== '' && age.buildYear === null));
    status.textContent = age.message;
  }

  function calculateHeatLoss() {
    document.querySelectorAll('#radsForm select').forEach(function (select) {
      if (select.id !== 'hl_default_wall' && !/^hl_.+_wall_type$/.test(select.id)) return;
      if (/_internal_wall_type$/.test(select.id)) return;
      var prefix = select.id === 'hl_default_wall' ? 'hl_default_wall' : select.id.replace(/_type$/, '');
      ['_known_u', '_known_u_source'].forEach(function (suffix) {
        var field = document.getElementById(prefix + suffix);
        if (field && field.closest('.field')) field.closest('.field').hidden = select.value !== window.WallPresets.KNOWN;
      });
    });
    var ventilationAge = propertyVentilationAge();
    refreshBuildYearControl(ventilationAge);
    var roomNames = allRoomNames();
    var ceilingHeight = numberValue('r_ceiling', 2.4);
    var propertyVolume = roomNames.reduce(function (sum, roomName) {
      var key = roomKeyFromName(roomName);
      var length = numberValue('rad_' + key + '_len', 0);
      var width = numberValue('rad_' + key + '_wid', 0);
      return sum + (length > 0 && width > 0 && ceilingHeight > 0
        ? length * width * ceilingHeight
        : 0);
    }, 0);
    var results = roomNames.map(function (roomName) {
      return calculateRoom(roomName, { propertyVolume: propertyVolume });
    });
    applyHeatedInternalWallTransfers(results);
    applySharedRadiatorGroups(results);
    var included = results.filter(function (result) {
      return result.started && result.complete;
    });
    results.forEach(function (room) {
      // Use the final selection after shared-room and internal-transfer adjustments.
      var selected = room.effectiveRadiator;
      var selectedLv = selected && (selected.bathroomLvChoice ||
        selected.first && selected.first.bathroomLvChoice ||
        selected.second && selected.second.bathroomLvChoice);
      if (selectedLv && !room.customerRefused && !room.newRadiatorDeclined &&
          selected.watts < room.radiatorRequirementWatts) {
        room.warnings.push('Deliberately selected bathroom Myson LV is undersized: ' +
          Math.ceil(room.radiatorRequirementWatts - selected.watts) +
          ' W shortfall against the calculated radiator requirement. Additional heat is required; this is not an adequate automatic recommendation.');
      }
      if (room.effectiveRadiator && room.effectiveRadiator.minimumSizeFallback) {
        room.warnings.push('Minimum-size radiator exception: ' +
          room.effectiveRadiator.oversizePercent.toFixed(1) +
          '% oversized, above the normal 50% limit. Review emitter choice and room control.');
      }
      renderRoomResult(room);
    });
    var totalWatts = included.reduce(function (sum, room) {
      return sum + room.propertyWatts;
    }, 0);
    var totalArea = included.reduce(function (sum, room) {
      return sum + room.floorArea;
    }, 0);
    var incomplete = results.filter(function (result) {
      return result.started && !result.complete;
    });
    var unstarted = results.filter(function (result) {
      return !result.started;
    });
    // A started but unfinished room is left out of the total, yet its volume still
    // shares out the whole-property ventilation flow. That makes the total a
    // provisional figure, and the surveyor has to be told before it is issued.
    var provisional = incomplete.length > 0 ||
      (included.length > 0 && ventilationAge.reviewRequired);
    var radiatorOutputWatts = results.reduce(function (sum, room) {
      return sum + (room.effectiveRadiator
        ? room.effectiveRadiator.watts
        : 0);
    }, 0);
    var systemOutputKw = recommendedSystemOutputKw(radiatorOutputWatts);
    window.heatLossResultsV60 = {
      rooms: results,
      includedRooms: included,
      incompleteRooms: incomplete,
      unstartedRooms: unstarted,
      provisional: provisional,
      ventilationAge: ventilationAge,
      totalWatts: totalWatts,
      totalArea: totalArea,
      radiatorOutputWatts: radiatorOutputWatts,
      systemOutputKw: systemOutputKw,
      wattsPerSquareMetre: totalArea > 0 ? totalWatts / totalArea : 0
    };
    var total = document.getElementById('hl_property_total');
    var detail = document.getElementById('hl_property_detail');
    if (total) total.textContent = (totalWatts / 1000).toFixed(2) + ' kW';
    if (detail) {
      detail.textContent = propertyDetailText(window.heatLossResultsV60);
    }
    var outputField = document.getElementById('r_output_temp');
    if (outputField) {
      outputField.value = String(systemOutputKw);
      outputField.readOnly = true;
      outputField.title = 'Chosen boiler or range-rate recommendation: 12 kW minimum, or 110% of the combined selected radiator output when higher. This is not the building design heat loss and it is not a heat pump size.';
    }
    refreshReferenceReadiness();
    refreshDesignReview();
    if (window.WallPicker) window.WallPicker.refresh();
    return window.heatLossResultsV60;
  }
  window.hasCompletedHeatLossV63 = function () {
    var calculation = window.heatLossResultsV60;
    return Boolean(calculation && calculation.includedRooms.length && calculation.totalWatts > 0);
  };

  function updateIfNotDelegated(event) {
    if (!event.bubbles || !event.target.matches('[data-id]')) update();
  }

  function refreshVentilationControls() {
    allRoomNames().forEach(function (roomName) {
      var key = roomKeyFromName(roomName);
      var mode = stringValue('hl_' + key + '_ventilation_mode');
      var manualField = document.getElementById('hl_' + key + '_manual_ach');
      if (manualField) {
        manualField.disabled = mode !== 'Manual override';
        manualField.title = manualField.disabled
          ? 'Select Manual override to enter a room air-change rate.'
          : 'Overrides the automatic 0.5 or 0 ACH room minimum.';
      }
    });
    var efficiency = document.getElementById('hl_mvhr_efficiency');
    if (efficiency) {
      efficiency.disabled = stringValue('hl_ventilation_system') !==
        'Mechanical ventilation with heat recovery (MVHR)';
      efficiency.title = efficiency.disabled
        ? 'Only used when MVHR is selected.'
        : 'Heat-recovery efficiency applied to the base mechanical airflow.';
    }
  }

  function wireHeatLossFields() {
    document.querySelectorAll('#radsForm [data-id]').forEach(function (field) {
      var id = field.dataset.id || '';
      var isHeatLoss = id.startsWith('hl_');
      var isSharedRoomInput = id === 'r_ceiling' ||
        /^rad_.+_(len|wid|outside)$/.test(id);
      if (!isHeatLoss && !isSharedRoomInput) return;
      if (field.dataset.hlWired === 'yes') return;
      field.dataset.hlWired = 'yes';
      // Native selects emit input followed by change. The delegated change
      // handler runs update() after local metadata and linked fields are ready.
      if (isHeatLoss) {
        if (field.tagName !== 'SELECT') {
          // Keep both the draft and the active saved job current on every edit.
          // Passing the input event here would defer those writes until the typing timer.
          field.addEventListener('input', function () { update(); });
        }
        if (id === 'hl_ventilation_system' || id.endsWith('_ventilation_mode')) {
          field.addEventListener('change', refreshVentilationControls);
        }
      } else {
        field.addEventListener('input', persistCombinedData);
      }
      if (id !== 'hl_radiator_temperature') field.addEventListener('change', updateIfNotDelegated);
    });
  }

  function wireRadiatorTemperature() {
    var designTemperature = document.getElementById('hl_radiator_temperature');
    var frontTemperature = document.getElementById('front_boiler_temp');
    if (designTemperature && designTemperature.dataset.hlTemperatureWired !== 'yes') {
      designTemperature.dataset.hlTemperatureWired = 'yes';
      designTemperature.addEventListener('change', function (event) {
        setValue('front_boiler_temp', designTemperature.value);
        updateIfNotDelegated(event);
      });
    }
    if (frontTemperature && frontTemperature.dataset.hlTemperatureWired !== 'yes') {
      frontTemperature.dataset.hlTemperatureWired = 'yes';
      frontTemperature.addEventListener('change', function (event) {
        setValue('hl_radiator_temperature', frontTemperature.value || 75);
        updateIfNotDelegated(event);
      });
    }
  }

  // The heat-pump design review is a REPORT over the existing room results plus the
  // published BS EN 12831 exposure allowance. It reads figures the survey already
  // computes and changes none of them: the boiler recommendation, room losses and
  // radiator picks stay exactly as they were.
  function computeDesignReview() {
    var results = window.heatLossResultsV60;
    var review = window.DesignReview;
    if (!results || !review || !results.includedRooms.length) {
      var started = results ? results.incompleteRooms.map(function (room) {
        return room.roomName;
      }) : [];
      return { complete: false, buildingDemandKw: 0, fabricDemandKw: 0,
        ventilationDemandKw: 0, roomEmitterDemandKw: 0,
        exposure: { exposedFacades: null, shielding: null },
        implemented: [], outstanding: [],
        notes: started.length
          ? ['Complete ' + started.join(', ') + ' before reading a design review.']
          : ['Complete at least one room before reading a design review.'] };
    }
    var attachment = stringValue('hl_dwelling_attachment');
    var exposedFacades = null;
    var exposureNotes = [];
    try {
      exposedFacades = review.exposedFacadesForAttachment(attachment);
    } catch (error) {
      exposureNotes.push('Record the dwelling attachment to count exposed facades.');
    }
    var shielding = null;
    try {
      shielding = review.shieldingKey(stringValue('hl_shielding_class'));
    } catch (error) {
      shielding = null;
      exposureNotes.push('Record the site shielding class.');
    }
    var buildingWatts = 0;
    var ventilationDemand = 0;
    var emitterRequirementWatts = 0;
    results.includedRooms.forEach(function (room) {
      // The canonical property contribution already removes allowance-adjusted
      // transfers to heated rooms, retains unheated boundaries and includes bridging.
      // Do not reconstruct it from fabricWatts: that field already includes internal
      // walls, and each room's recorded allowances must be applied separately.
      buildingWatts += room.propertyWatts;
      ventilationDemand += room.ventilationWatts * room.factorMultiplier;
      // Required heat is not the capacity of the selected/retained radiators.
      emitterRequirementWatts += room.radiatorRequirementWatts;
    });
    var fabricDemand = buildingWatts - ventilationDemand;
    var roomEmitterDemandKw = emitterRequirementWatts / 1000;
    var buildingDemandKw = buildingWatts / 1000;
    var notes = exposureNotes.slice();
    if (results.incompleteRooms.length) {
      notes.push(results.incompleteRooms.length + ' started room(s) are excluded from this review.');
    }
    if (results.ventilationAge && results.ventilationAge.reviewRequired) {
      notes.push('Confirm year built or ventilation age category before relying on the legacy ventilation figures.');
    }
    return {
      methodId: review.methodId,
      complete: true,
      exposure: { exposedFacades: exposedFacades, shielding: shielding },
      exposedFacades: exposedFacades,
      shielding: shielding,
      shieldingLabel: stringValue('hl_shielding_class'),
      exposureCoefficient: exposedFacades != null && shielding != null
        ? review.exposureCoefficient({
          zoneHeight: numberValue('r_ceiling', 2.4),
          exposedFacades: exposedFacades,
          shielding: shielding,
          baseHeight: numberValue('hl_ventilation_base_height', 0)
        })
        : null,
      fabricDemandKw: fabricDemand / 1000,
      ventilationDemandKw: ventilationDemand / 1000,
      buildingDemandKw: buildingDemandKw,
      roomEmitterDemandKw: roomEmitterDemandKw,
      includedRooms: results.includedRooms.length,
      notes: notes,
      implemented: [
        'The existing survey method is reported, including bridging and recorded room allowances. Heated-room transfers are excluded only from the building load.',
        'No ventilation-diversity reduction is applied. Table B.8 is recorded for review, not applied to the load.'
      ],
      outstanding: [
        'The infiltration exposure flow (q50 to ambient) is not modelled, so this is not a complete BS EN 12831 ventilation result.',
        'Mechanical supply, extract and heat-recovery flows are not separated from uninterrupted infiltration.',
        'Ground-contact floors use the selected standard U-value, not a BS EN ISO 13370 calculation.'
      ]
    };
  }

  function designReviewSummaryHtml(review) {
    if (!review.complete) {
      return 'Complete the room details to produce a heat-pump design review.';
    }
    return '<div class="hl-design-review-grid">' +
      '<div><span>Fabric and bridging</span><strong>' + review.fabricDemandKw.toFixed(2) + ' kW</strong></div>' +
      '<div><span>Ventilation demand</span><strong>' + review.ventilationDemandKw.toFixed(2) + ' kW</strong></div>' +
      '<div><span>Recorded-method building load</span><strong>' + review.buildingDemandKw.toFixed(2) + ' kW</strong></div>' +
      '<div><span>Room emitter demand</span><strong>' + review.roomEmitterDemandKw.toFixed(2) + ' kW</strong></div>' +
      '</div>' +
      '<p class="hl-help">' + review.includedRooms + ' complete room(s). Exposed facades: ' +
      (review.exposedFacades == null ? 'not recorded' : review.exposedFacades) +
      '. Shielding: ' + escapeHtml(review.shieldingLabel || 'not recorded') +
      (review.exposureCoefficient == null ? '' : ', Table B.8 coefficient ' + review.exposureCoefficient.toFixed(2)) +
      '.</p>' +
      '<p class="hl-help">These figures use the existing survey method, including bridging and recorded room allowances. No ventilation-diversity reduction is applied; the exposure coefficient is recorded, not applied. This is not a validated heat-pump sizing calculation.</p>';
  }

  function designReviewPrintLine() {
    var review = computeDesignReview();
    if (!review.complete) return 'not yet calculated: complete the room details.';
    return 'fabric and bridging ' + review.fabricDemandKw.toFixed(2) + ' kW, ventilation ' +
      review.ventilationDemandKw.toFixed(2) + ' kW, recorded-method building load ' +
      review.buildingDemandKw.toFixed(2) + ' kW, room emitter demand ' +
      review.roomEmitterDemandKw.toFixed(2) + ' kW. Exposed facades: ' +
      (review.exposedFacades == null ? 'not recorded' : review.exposedFacades) +
      ', shielding ' + (review.shieldingLabel || 'not recorded') +
      (review.exposureCoefficient == null ? '' : ', Table B.8 coefficient ' +
        review.exposureCoefficient.toFixed(2)) +
      '. These figures use the existing survey method, including bridging and recorded room allowances. No ventilation-diversity reduction is applied; the exposure coefficient is recorded, not applied. Not a validated heat-pump sizing calculation. Not a complete BS EN 12831 ventilation result: the infiltration exposure flow ' +
      'and separation of mechanical flows are not implemented, and ground floors are not ' +
      'calculated to BS EN ISO 13370.';
  }

  // Explicit shared-interface geometry, separate from the preserved boiler route.
  var HEATED_CEILING_TYPE = 'Heated room above';
  var HEATED_FLOOR_TYPE = 'Heated room below';

  function recordedStoreyCount() {
    var recorded = stringValue('hl_ventilation_storeys');
    if (recorded === '1' || recorded === '2' || recorded === '3' || recorded === '4') {
      return Number(recorded);
    }
    throw Error('Record 1 to 4 ventilation-zone storeys: "4+" does not state the zone height the exposure coefficient needs');
  }

  function computeReferenceNaturalCheck() {
    try {
      if (!window.ReferenceNaturalDesign) throw Error('Reference modules are not loaded');
      var results = window.heatLossResultsV60;
      if (!results || !results.includedRooms.length || results.incompleteRooms.length) {
        throw Error('Complete the started rooms before comparing reference loads');
      }
      if (results.includedRooms.some(function (room) { return isPartyCeiling(room.loftType); })) {
        throw Error('Party ceilings to another dwelling are outside this experimental reference check');
      }
      var storeys = recordedStoreyCount();
      var facades = window.DesignReview.exposedFacadesForAttachment(stringValue('hl_dwelling_attachment'));
      if (facades === 1) throw Error('The single-facade direction factor is not benchmarked');
      var airtightnessMethod = stringValue('hl_airtightness_method') || 'Standard default';
      var measuredQ50 = null;
      if (airtightnessMethod === 'Measured 50 Pa permeability') {
        var measuredText = stringValue('hl_measured_air_permeability_50').trim();
        measuredQ50 = Number(measuredText);
        if (!measuredText || !Number.isFinite(measuredQ50) || measuredQ50 <= 0) {
          throw Error('Record a positive measured q50 from an air test for this ventilation zone');
        }
      } else if (airtightnessMethod !== 'Standard default') {
        throw Error('Design infiltration ACH is outside this reference check');
      }
      var system = stringValue('hl_ventilation_system') || 'Natural ventilation';
      if (system !== 'Natural ventilation') throw Error('Mechanical ventilation is outside this reference check');
      var age = stringValue('hl_property_age_band');
      var outside = numberValue('hl_outdoor_temp', -3);
      if (!window.InterStoreyInterfaces || !window.InterStoreyUI) throw Error('Shared-interface modules are not loaded');
      var shared = window.InterStoreyInterfaces.resolve({
        rooms: results.includedRooms.map(function (room) { return Object.assign({id:room.key},room); }),
        interfaces: window.InterStoreyUI.read(), storeys: storeys, propertyAgeBand: age
      });
      var rooms = results.includedRooms.map(function (room) {
        if (room.ventilationDevice !== 'No additional vent or flue' || room.ventilationMode !== 'Automatic') {
          throw Error('Vents, combustion openings and manual ACH are outside this reference check');
        }
        var elements = [];
        var envelope = 0;
        function element(name, area, u, boundary, category, openings, heated) {
          if (!area || !u) return;
          elements.push({ name: name, grossArea: area, openingAreas: openings || [],
            uValue: u, indoorTemperature: room.indoor, boundaryTemperature: boundary,
            propertyAgeBand: age, bridgeCategory: category, heatedTransfer: heated === true });
        }
        var grossWall = room.wallLength * room.height;
        envelope += grossWall;
        element('wall', grossWall, room.wallU, outside, 'external-default', [room.windowArea, room.doorArea]);
        element('window', room.windowArea, room.windowU, outside, 'external-default');
        element('door', room.doorArea, room.doorU, outside, 'external-default');
        if (room.floorU > 0) {
          var floorWarning = floorRating(room.floorType, age).warning;
          if (floorWarning) throw Error(room.roomName + ': ' + floorWarning);
          envelope += room.floorArea;
          element('floor', room.floorArea, room.floorU, room.indoor - room.floorDeltaT, 'external-default');
        }
        if (room.roofU > 0) {
          envelope += room.floorArea;
          element('roof', room.floorArea, room.roofU, room.indoor - room.roofDeltaT,
            'external-default', [room.rooflightArea]);
          element('rooflight', room.rooflightArea, room.rooflightU,
            room.indoor - room.roofDeltaT, 'external-default');
        }
        var boundaries = shared.byRoom[room.key];
        Array.prototype.push.apply(elements, boundaries.elements);
        function remainder(side, area) {
          if (area <= 1e-9) return;
          var type = stringValue('hl_' + room.key + '_interstorey_' + side + '_remainder');
          var map = side === 'floor' ? VALUES.floor : VALUES.loft;
          if (!type || !Object.prototype.hasOwnProperty.call(map,type) || !map[type] ||
              (side === 'floor' && !['Uninsulated exposed floor','Insulated exposed floor'].includes(type)) ||
              isPartyCeiling(type) || /Sloping/.test(type)) {
            throw Error(room.roomName + ': record the exposed construction for the unshared ' +
              (side === 'floor' ? 'floor' : 'ceiling') + ' area (' + area.toFixed(2) + ' m²)');
          }
          envelope += area;
          var rating = side === 'floor' ? floorRating(type, age) : { u: map[type] };
          if (rating.warning) throw Error(room.roomName + ': ' + rating.warning);
          element('unshared-' + side, area, rating.u, outside, 'external-default');
        }
        if (room.loftType === HEATED_CEILING_TYPE) remainder('roof',boundaries.ceilingRemainderArea);
        if (room.floorType === HEATED_FLOOR_TYPE) remainder('floor',boundaries.floorRemainderArea);
        (room.internalWallSegments || []).forEach(function (segment, index) {
          var heated = isHeatedInternalWall(segment.type) && Number(segment.adjacentTemperature) !== 10;
          var area = segment.area;
          if (!heated) envelope += area;
          var boundary = room.indoor - segment.deltaT;
          element('internal-' + index, area, segment.u, boundary,
            'internal-default', [segment.doorArea], heated);
          element('internal-door-' + index, segment.doorArea, segment.doorU,
            boundary, 'internal-default', [], heated);
        });
        if (room.internalWallLength > 0 && !room.internalWallSegments.length) {
          throw Error('Numbered internal-wall segments are required for this comparison');
        }
        return { id: room.key, volume: room.floorArea * room.height, envelopeArea: envelope,
          indoorTemperature: room.indoor, elements: elements };
      });
      // The ventilation zone height follows the recorded storey count, so a
      // multi-storey zone is banded on its own height rather than one room's.
      var meanRoomHeight = results.includedRooms.reduce(function (sum, room) {
        return sum + room.height; }, 0) / results.includedRooms.length;
      var zoneHeight = storeys * meanRoomHeight;
      var result = window.ReferenceNaturalDesign.calculate({ rooms: rooms,
        permeability50: measuredQ50,
        outdoorTemperature: outside, zoneHeight: zoneHeight,
        exposedFacades: facades, baseHeight: numberValue('hl_ventilation_base_height', 0),
        shielding: window.DesignReview.shieldingKey(stringValue('hl_shielding_class')),
        directionFactor: 2, ventilationSystem: system });
      return { available: true, result: result,
        geometryMethodId: shared.methodId, interfaces: shared.interfaces,
        basis: (measuredQ50 === null ? 'Standard q50 12' : 'Measured q50 ' + measuredQ50 +
          ' from recorded air-test evidence; verify the test covers this ventilation zone') +
          '; per-element additive bridging; ' + storeys +
          ' recorded storeys; estimated zone height ' + zoneHeight.toFixed(1) +
          ' m from storeys and mean room height; explicit measured shared interfaces using CIBSE DHDG 2026 Table 2-45; ' +
          rooms.length + ' complete recorded room(s)' };
    } catch (error) {
      return { available: false, reason: String(error.message || error) };
    }
  }

  function referenceNaturalPrintLine() {
    var check = computeReferenceNaturalCheck();
    if (!check.available) return 'Reference check unavailable: ' + check.reason + '. Legacy boiler results are unchanged.';
    return 'Building demand ' + (check.result.buildingWatts / 1000).toFixed(2) +
      ' kW; summed room emitter demand ' + (check.result.emitterDemandWatts / 1000).toFixed(2) +
      ' kW. ' + check.basis + '. Experimental comparison, not used for equipment sizing. ' +
      'Mechanical systems and ventilation devices are outside this check. ' +
      (check.interfaces.length ? 'Shared interfaces: ' + check.interfaces.map(function(link) {
        return link.lowerRoom + ' below ' + link.upperRoom + ': ' + link.area.toFixed(2) +
          ' m², ' + link.construction + ', U ' + link.uValue.toFixed(2) + ' W/m²K';
      }).join('; ') + '.' : 'No heated inter-storey interfaces recorded.');
  }

  function refreshDesignReview() {
    var target = document.getElementById('hl_design_review_summary');
    if (!target || !window.DesignReview) return;
    var review = computeDesignReview();
    window.designReviewV1 = review;
    // innerHTML only ever receives this module's own literals plus values passed
    // through escapeHtml: no raw survey text reaches the DOM here.
    target.innerHTML = designReviewSummaryHtml(review);
    var limits = document.getElementById('hl_design_review_limits');
    if (limits) {
      limits.innerHTML = '<b>Not yet implemented in this review:</b><ul>' +
        review.outstanding.map(function (item) { return '<li>' + escapeHtml(item) + '</li>'; }).join('') +
        '</ul><small>This is a design review for a competent designer, not an MCS design, and it does not size or select equipment. It does not change the boiler figures above or the saved survey results.</small>';
    }
    var naturalTarget = document.getElementById('hl_reference_natural_summary');
    window.referenceNaturalCheckV1 = computeReferenceNaturalCheck();
    if (window.InterStoreyUI) window.InterStoreyUI.refresh();
    if (naturalTarget) naturalTarget.textContent = referenceNaturalPrintLine();
    var notes = document.getElementById('hl_design_review_notes');
    if (notes) {
      notes.innerHTML = review.notes.length
        ? '<b>Review:</b> ' + escapeHtml(review.notes.join(' '))
        : '';
    }
  }
  window.DesignReview.computeDesignReview = computeDesignReview;

  function installDesignReviewSection() {
    var summary = document.getElementById('heatLossSummaryCard');
    if (!summary || document.getElementById('hl_design_review')) return;
    var section = document.createElement('details');
    section.id = 'hl_design_review';
    section.className = 'hl-property-defaults';
    // Static markup only: no survey value is interpolated into this template.
    section.innerHTML = '<summary>Heat-pump design review</summary>' +
      '<p class="hl-help">Separate figures from the same rooms: what the fabric loses, what ventilation adds, what the whole building has to be supplied with, and what the emitters must be able to deliver. This reads the survey and never changes it.</p>' +
      '<div id="hl_design_review_summary" role="status">Complete the room details to produce a heat-pump design review.</div>' +
      '<div id="hl_design_review_notes" class="hl-help"></div>' +
      '<div id="hl_design_review_limits" class="hl-help"></div>' +
      '<h4>Natural ventilation reference check (experimental)</h4>' +
      '<p id="hl_reference_natural_summary" class="hl-help" role="status">Reference check unavailable until the supported room and property inputs are recorded.</p>';
    summary.appendChild(section);
  }

  // Static styling for the report-only section, injected once. Kept separate from
  // combined-heatloss.css so the shell palette and the printed document colours are
  // untouched; the markup string contains no survey value.
  function installDesignReviewStyle() {
    if (document.getElementById('hl-design-review-style')) return;
    document.head.insertAdjacentHTML('beforeend',
      '<style id="hl-design-review-style">' +
      '.hl-design-review-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:6px 14px;margin:0 0 6px}' +
      '.hl-design-review-grid div{display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid rgba(127,127,127,.35);padding:3px 0}' +
      '.hl-design-review-grid span{opacity:.85}.hl-design-review-grid strong{white-space:nowrap}</style>');
  }

  function installSummaryCard() {
    var radsForm = document.getElementById('radsForm');
    if (!radsForm || document.getElementById('heatLossSummaryCard')) return;
    var firstCard = radsForm.querySelector('.card');
    if (firstCard) {
      firstCard.insertAdjacentHTML('afterend', propertySummaryHtml());
    } else {
      radsForm.insertAdjacentHTML('afterbegin', propertySummaryHtml());
    }
  }

  function uValueAssumption(label, value, included, recordedSource) {
    if (!included && (label === 'Heated room below' ||
        label === 'Heated room above')) {
      return escapeHtml(label) + '<br><b>No heat loss included</b>';
    }
    if (!included) return 'Not included';
    return escapeHtml(label || 'Unknown') + '<br><b>' +
      Number(value || 0).toFixed(2) + ' W/m²K</b>' +
      (window.WallPresets.get(label)
        ? '<br><small>' + escapeHtml(recordedSource || window.WallPresets.get(label).source) +
          '<br>' + escapeHtml(window.WallPresets.get(label).assumptions) + '</small>' : '') +
      (Object.prototype.hasOwnProperty.call(BRICK_CAVITY_NOTES, label)
        ? '<br><small>' + escapeHtml(BRICK_CAVITY_NOTES[label]) + '</small>' : '');
  }

  // The lowest room design ΔT in the current result, or null when no room is
  // complete. A value below 20 means at least one room falls outside the
  // published correction table.
  function lowestRoomDeltaT() {
    var calculation = window.heatLossResultsV60;
    if (!calculation || !calculation.includedRooms.length) return null;
    return calculation.includedRooms.reduce(function (lowest, room) {
      var value = currentRadiatorDeltaT(room.indoor);
      return lowest === null || value < lowest ? value : lowest;
    }, null);
  }

  function renderHeatLossAssumptionsSheet(calculation) {
    var rows = calculation.includedRooms || [];
    var ventilationAge = calculation.ventilationAge || propertyVentilationAge();
    var yearSummary = ventilationAge.showYear || ventilationAge.buildYear !== null
      ? '<br><small>Year built: ' + (ventilationAge.buildYear === null
        ? 'Not recorded or invalid' : ventilationAge.buildYear) + '; ' +
        escapeHtml(ventilationAge.message) + '</small>' : '';
    var printedAgeCategory = ventilationAge.source === 'build-year'
      ? ventilationAge.category + ' (from year built ' + ventilationAge.buildYear + ')'
      : stringValue('hl_ventilation_age_category') || 'From property age band';
    var station = stringValue('hl_design_station') || 'Manual value';
    var bridgeMethod = stringValue('hl_bridge_method') || 'Percentage';
    var bridgeSummary = bridgeMethod === 'Age-based'
      ? 'Age-based RdSAP y-value by room age'
      : bridgeMethod === 'None'
        ? 'None'
        : numberValue('hl_bridge_pct', 10).toFixed(0) + '% of complete room load';
    var allowanceSummary = 'Reheat ×' + numberValue('hl_reheat_factor', 1).toFixed(2) +
      ', exposed ×' + numberValue('hl_exposed_location', 1).toFixed(2) +
      ', high ceiling ×' + numberValue('hl_high_ceiling_factor', 1).toFixed(2);
    return '<div class="sheet-wrap" id="heatLossAssumptionsSheetV61">' +
      '<div class="sheet-title"><h2>Heat Loss</h2><small>U-values and ventilation assumptions used</small></div>' +
      '<table class="sheet heatloss-sheet heatloss-assumptions-sheet">' +
      '<tr><td class="label">Address</td><td colspan="3" class="input">' +
      cell('site_address') + '</td><td class="label">Reference station</td><td colspan="3" class="input">' +
      escapeHtml(station) + '</td></tr>' +
      '<tr><td class="label">Outdoor design</td><td class="input">' +
      escapeHtml(stringValue('hl_outdoor_temp')) + ' °C</td>' +
      '<td class="label">Thermal bridges</td><td class="input">' +
      bridgeSummary + '<br><small>' + allowanceSummary + '</small></td>' +
      '<td class="label">Radiator design</td><td colspan="3" class="input">Radiator options at ' +
      escapeHtml(stringValue('hl_radiator_temperature')) + '°C flow / ' +
      escapeHtml(String(Number(stringValue('hl_radiator_temperature')) - 10)) +
      '°C return, nominal ΔT' +
      (Number(stringValue('hl_radiator_temperature')) - 25) +
      (function () {
        var lowest = lowestRoomDeltaT();
        return lowest !== null && lowest < 20
          ? '<br><small>Below the published ΔT20 correction table: emitter output extrapolated from the manufacturer exponent. Confirm against the manufacturer data.</small>'
          : '';
      })() + ', ' +
      escapeHtml(stringValue('hl_radiator_connection') || 'BBOE') +
      (stringValue('hl_radiator_connection') === 'TBOE'
        ? ' connection'
        : ' connection, applies a 4% BBOE emitter-output reduction (×0.96)') + '</td></tr>' +
      '<tr><td class="label">Property altitude</td><td class="input">' +
      escapeHtml(stringValue('hl_property_altitude')) + ' m</td>' +
      '<td class="label">Ground temperature</td><td class="input">' +
      escapeHtml(stringValue('hl_ground_temp')) + ' °C</td>' +
      '<td class="label">Ground reference</td><td colspan="3" class="input">' +
      escapeHtml(stringValue('hl_ground_station') || 'Manual value') + '</td></tr>' +
      '<tr><td class="label">Property age</td><td class="input">Band ' +
      escapeHtml(stringValue('hl_property_age_band') || 'Unknown') + yearSummary + '</td>' +
      '<td class="label">Age evidence</td><td colspan="5" class="input">' +
      escapeHtml(stringValue('hl_property_age_source') || 'Unknown') + '</td></tr>' +
      '<tr><td class="label">Survey record</td><td colspan="3" class="input">' +
      escapeHtml(auditSurveyRecordValue('site_surveyor', 'hl_surveyor_name') || 'Not recorded') +
      (auditSurveyRecordValue('site_date', 'hl_survey_date') ? ', ' +
        escapeHtml(auditSurveyRecordValue('site_date', 'hl_survey_date')) : '') +
      (auditSurveyRecordValue('r_job', 'hl_survey_reference') ? '<br>Reference: ' +
        escapeHtml(auditSurveyRecordValue('r_job', 'hl_survey_reference')) : '') +
      '</td><td class="label">Calculation basis</td><td colspan="3" class="input">Legacy boiler calculation<br><small>Reference inputs recorded, not used for sizing</small></td></tr>' +
      '<tr><td class="label">Building-load reference inputs</td><td colspan="7" class="input">' +
      'Attachment: ' + escapeHtml(stringValue('hl_dwelling_attachment') || 'Not recorded') +
      '; ventilation-zone storeys: ' + escapeHtml(stringValue('hl_ventilation_storeys') || 'Not recorded') +
      '; sheltered sides: ' + escapeHtml(stringValue('hl_ventilation_sheltered_sides') || 'Not recorded') +
      '; base height: ' + escapeHtml(stringValue('hl_ventilation_base_height') || 'Not recorded') + ' m' +
      '<br>Airtightness: ' + escapeHtml(stringValue('hl_airtightness_method') || 'Not recorded') +
      (stringValue('hl_measured_air_permeability_50') ? '; measured 50 Pa permeability: ' + escapeHtml(stringValue('hl_measured_air_permeability_50')) + ' m³/h·m²' : '') +
      (stringValue('hl_design_infiltration_ach') ? '; justified design ACH: ' + escapeHtml(stringValue('hl_design_infiltration_ach')) : '') +
      '<br><small>Reference readiness: ' + escapeHtml((document.getElementById('hl_reference_readiness') || {}).textContent || 'Not assessed') + '</small>' +
      '</td></tr>' +
      '<tr><td class="label">Recorded evidence</td><td colspan="7" class="input">' +
      escapeHtml(stringValue('hl_ventilation_evidence_notes') || 'No property-wide ventilation or shelter evidence recorded.') +
      (stringValue('hl_calculation_override_reason')
        ? '<br><b>Override / review:</b> ' + escapeHtml(stringValue('hl_calculation_override_reason'))
        : '') + '</td></tr>' +
      '<tr><td class="label">Ventilation system</td><td colspan="5" class="input">' +
      escapeHtml(stringValue('hl_ventilation_system') || 'Natural ventilation') +
      (stringValue('hl_ventilation_system') ===
        'Mechanical ventilation with heat recovery (MVHR)'
        ? ', ' + escapeHtml(stringValue('hl_mvhr_efficiency')) + '% heat recovery'
        : '') +
      '<br>Age category: ' + escapeHtml(printedAgeCategory) +
      '</td><td class="label">Room minimum</td><td class="input">Selected room type and age band</td></tr>' +
      '<tr><th>Room</th><th>External wall</th><th>Internal wall</th><th>Windows</th><th>External door</th><th>Floor</th><th>Ceiling / loft</th><th>Ventilation</th></tr>' +
      (rows.length ? rows.map(function (room) {
        return '<tr><td><b>' + escapeHtml(room.roomName) + '</b><br>Evidence: ' +
          escapeHtml(room.assumptionQuality) + '</td>' +
          '<td>' + uValueAssumption(room.wallType,
            room.alternativeWallLength > 0 ? room.primaryWallU : room.wallU,
            room.wallLength > 0, room.wallSource) +
          (room.alternativeWallLength > 0
            ? '<br>Plus ' + room.alternativeWallLength.toFixed(2) + 'm ' +
              uValueAssumption(room.alternativeWallType, room.alternativeWallU, true, room.alternativeWallSource)
            : '') +
          (room.bridgeMethod === 'Age-based'
            ? '<br>Bridge y-value: ' + room.bridgeFactor.toFixed(2) + ' W/m²K'
            : '') + '</td>' +
          '<td>' + uValueAssumption(room.internalWallType, room.internalWallU, room.internalWallLength > 0 && room.internalWallU > 0) +
          (room.internalDoorCount > 0
            ? '<br>Internal doors: ' + internalDoorAreaText(room, true) +
              ', U ' + room.internalDoorU.toFixed(2) +
              ' (' + escapeHtml(room.internalDoorType) + ')'
            : '') +
          (room.adjacentRoomName ? '<br>Adjacent: ' + escapeHtml(room.adjacentRoomName) + ' (' + room.adjacentIndoor.toFixed(0) + '°C)' :
            room.internalWallLength > 0 && String(room.internalWallType).indexOf('Unheated') === 0
              ? '<br>Adjacent: ' + escapeHtml(room.adjacentSpace) +
                (room.adjacentTemperature == null
                  ? ', factor ' + room.adjacentSpaceFactor.toFixed(2)
                  : ', ' + room.adjacentTemperature.toFixed(1) + '°C')
              : '') + '</td>' +
          '<td>' + uValueAssumption(room.windowType, room.windowU, room.windowArea > 0 && room.windowU > 0) +
          (room.windowArea > 0 ? '<br>' + room.windowArea.toFixed(2) + 'm² ' +
            (room.measuredWindowArea ? 'from dimensions' : 'entered area') : '') + '</td>' +
          '<td>' + uValueAssumption(room.doorType, room.doorU, room.doorArea > 0 && room.doorU > 0) +
          (room.doorArea > 0 ? '<br>' + room.doorArea.toFixed(2) + 'm² ' +
            (room.measuredDoorArea ? 'from dimensions' : 'entered area') : '') + '</td>' +
          '<td>' + uValueAssumption(room.floorType, room.floorU, room.floorU > 0) +
          (room.floorRatingSource ? '<br>' + escapeHtml(room.floorRatingSource) : '') +
          (room.floorExposedPerimeter > 0
            ? '<br>Exposed perimeter: ' + room.floorExposedPerimeter.toFixed(2) + 'm'
            : '') + '</td>' +
          '<td>' + uValueAssumption(room.loftType, room.roofU, room.roofU > 0) +
          (room.roofAdjacentTemperature == null
            ? '' : '<br>' + (isPartyCeiling(room.loftType) ? 'Adjacent flat: ' : 'Adjacent room: ') + room.roofAdjacentTemperature.toFixed(1) + '°C' +
              (isPartyCeiling(room.loftType) ? ' (unheated-space assumption)' : '')) +
          (room.rooflightArea > 0
            ? '<br>Rooflight: ' + room.rooflightArea.toFixed(2) + 'm², U ' + room.rooflightU.toFixed(2)
            : '') + '</td>' +
          '<td>' + escapeHtml(room.ventilationMode) + ': <b>' +
          room.baseAch.toFixed(2) + ' ACH</b><br>Standard: ' +
          escapeHtml(room.roomType) + ', band ' + escapeHtml(room.roomAgeBand) +
          ' = ' + room.standardAch.toFixed(2) + ' ACH' +
          (room.ventilationDevice !== 'No additional vent or flue'
            ? '<br>' + escapeHtml(room.ventilationDevice) + ': +' +
              room.deviceFlowM3h.toFixed(0) + ' m³/h'
            : '') +
          (room.pivFlowM3h > 0
            ? '<br>PIV share: +' + room.pivFlowM3h.toFixed(1) + ' m³/h'
            : '') +
          '<br>Heat-loss equivalent: <b>' + room.ach.toFixed(2) + ' ACH</b></td></tr>';
      }).join('') : '<tr><td colspan="8" class="center">No completed rooms entered</td></tr>') +
      (calculation.rooms || []).filter(function (room) { return room.started && room.warnings.length; }).map(function (room) {
        return '<tr><td colspan="8" class="small"><b>' + escapeHtml(room.roomName) +
          ' review:</b> ' + escapeHtml(room.warnings.join('. ')) + '</td></tr>';
      }).join('') +
      '<tr><td colspan="8" class="small"><b>Survey disclaimer:</b> Some property construction materials, insulation levels and dimensions may be presumed from visible evidence or typical construction where they cannot be verified. Confirm them before equipment selection.</td></tr>' +
      '<tr><td colspan="8" class="small">Each numbered internal wall uses its measured length, selected construction and entered temperature on the other side. Signed room-to-adjoining temperature differences are retained for room radiator sizing.</td></tr>' +
      '<tr><td colspan="8" class="small">Stelrad Elite ΔT50 outputs used (kW/m): K1 300/450/600/700mm = 0.517/0.768/1.000/1.142; P+ 300/450/600/700mm = 0.776/1.106/1.409/1.597; K2 300/450/600/700mm = 1.012/1.409/1.778/2.011; K3 300/500/600/700mm = 1.418/2.169/2.514/2.841. Outputs are multiplied by Stelrad’s published correction factor for mean water temperature minus room temperature.</td></tr>' +
      '<tr><td colspan="8" class="small">Myson fan-convector outputs: February 2025 manufacturer tables, normal fan speed at 340 litre/hour water flow. Kickspace 500/600/800 at ΔT50 = 0.896/1.278/1.707 kW; Hi-Line RC 7-4/10-6/15-10/20-14 = 0.930/1.610/2.459/3.468 kW; Hi-Line LV 7-4 = 0.930 kW. The app interpolates linearly between published ΔT30 and ΔT50 outputs; Myson options are not offered outside ΔT30 to ΔT50. Confirm the actual model, fan-start sensor, water flow and installation limits. Existing recorded sizes are retained for review; manufacturer output can be entered through the custom-output route. The LV is the only Myson option offered in bathroom and en-suite rooms.</td></tr>' +
      '<tr><td colspan="8" class="small">Normal radiator choices meet the room heat loss within a 50% oversize limit. A flagged minimum-size exception can exceed this limit and requires review. BBOE multiplies each radiator’s temperature-corrected output by 0.96 for the 4% connection reduction. It does not change the room or building heat loss. The front-page range-rate output is the higher of 12 kW or 110% of the combined corrected output of the selected radiators. This is a boiler/range-rate recommendation, not the building design heat loss or a heat-pump size.</td></tr>' +
      '<tr><td colspan="8" class="small">Heat-pump design review (report only, does not affect the boiler result): ' +
      escapeHtml(designReviewPrintLine()) + '</td></tr>' +
      '<tr><td colspan="8" class="small">Natural ventilation reference check: ' +
      escapeHtml(referenceNaturalPrintLine()) + '</td></tr>' +
      '<tr><td colspan="8" class="small">The live boiler calculation uses the legacy room-by-room age-table ventilation method. It is not a completed BS EN 12831 ventilation result. The property-wide reference inputs above are recorded for review and do not change the boiler or radiator result until the reference route has been benchmarked and released.</td></tr>' +
      '<tr><td colspan="8" class="small">The detailed exposed floor perimeter is recorded for audit. The selected standard floor U-value is still used by this practical calculator. Use a certified BS EN 12831 or MCS tool where a full ISO 13370 ground-floor calculation is required.</td></tr>' +
      '<tr><td colspan="8" class="small">Different heat-loss calculators can produce different results because they may use age-based fabric values, different ground-floor methods, different air-change rates, different thermal-bridge allowances, or a different outdoor design temperature. Check that these assumptions match before comparing totals.</td></tr>' +
      '</table></div>';
  }

  function renderHeatLossSheet() {
    var calculation = window.heatLossResultsV60 || calculateHeatLoss();
    var rows = calculation.rooms.filter(function (room) {
      return room.started;
    });
    var resultsSheet = '<div class="sheet-wrap" id="heatLossSheetV60">' +
      '<div class="sheet-title"><h2>Heat Loss</h2><small>Combined radiator and room heat-loss survey</small></div>' +
      '<table class="sheet heatloss-sheet">' +
      '<tr><td class="label">Address</td><td colspan="5" class="input">' +
      cell('site_address') + '</td><td class="label">Outdoor design</td><td class="input">' +
      escapeHtml(stringValue('hl_outdoor_temp')) + ' °C</td></tr>' +
      '<tr><th>Room</th><th>Dimensions</th><th>Room temp</th><th>Exposed wall</th><th>Fabric</th><th>Ventilation</th><th>W/m²</th><th>Total</th></tr>' +
      (rows.length ? rows.map(function (room) {
        return '<tr><td>' + escapeHtml(room.roomName) + '</td><td>' +
          (room.complete
            ? room.length.toFixed(2) + ' x ' + room.width.toFixed(2) + ' x ' +
              room.height.toFixed(2) + ' m'
            : 'Incomplete') +
          '</td><td>' + room.indoor.toFixed(1) + ' °C</td><td>' +
          room.wallLength.toFixed(2) + ' m' +
          (room.assumedWall ? ' (estimated)' : '') +
          '</td><td>' + Math.round(room.fabricWatts) + ' W</td><td>' +
          Math.round(room.ventilationWatts) + ' W</td><td>' +
          room.wattsPerSquareMetre.toFixed(1) + '</td><td class="input"><b>' +
          Math.round(room.totalWatts) + ' W</b>' +
          (room.customerRefused
            ? '<br><small>Radiator work refused</small>'
            : room.partialRetention ? '<br><small>' + retainedRadiatorPlanHtml(room) + '</small>'
            : room.radiatorOutcome === 'Assess existing radiator' &&
                room.existingRadiatorAdequate
              ? '<br><small>' + escapeHtml(room.existingRadiator.size) +
                ', existing radiator adequate</small>'
              : room.radiatorOutcome === 'New radiator required' && room.existingRadiator
                ? '<br><small>Existing radiator recorded: ' +
                  escapeHtml(room.existingRadiator.size) + ', ' +
                  (room.existingRadiator.watts / 1000).toFixed(2) + ' kW' +
                  (room.existingRadiatorAdequate ? ', adequate' : ', below requirement') +
                  '</small>' +
                  (room.effectiveRadiator
                    ? '<br><small>Replacement: ' +
                      escapeHtml(room.effectiveRadiator.size) + ', ' +
                      (room.effectiveRadiator.watts / 1000).toFixed(2) + ' kW</small>'
                    : '')
                : room.newRadiatorDeclined
                  ? room.existingRadiator
                    ? '<br><small>' +
                      (!room.existingRadiatorAdequate
                        ? 'Radiator refused, undersized: '
                        : 'Existing radiator retained: ') +
                      escapeHtml(room.existingRadiator.size) + ', ' +
                      (room.existingRadiator.watts / 1000).toFixed(2) + ' kW</small>'
                    : '<br><small>Existing radiator size not recorded</small>'
                : room.effectiveRadiator
                  ? '<br><small>' + escapeHtml(room.effectiveRadiator.size) + ', ' +
                    (room.effectiveRadiator.watts / 1000).toFixed(2) + ' kW</small>'
                  : '') +
          (room.sharedRadiatorHostName
            ? '<br><small>Supplied by ' + escapeHtml(room.sharedRadiatorHostName) +
              ' radiator</small>'
            : room.sharedRadiatorRoomNames.length
              ? '<br><small>Also supplies ' +
                escapeHtml(room.sharedRadiatorRoomNames.join(' and ')) +
                '. ' + sharedRadiatorRequirementDescription(room) + '</small>'
              : '') + '</td></tr>';
      }).join('') : '<tr><td colspan="8" class="center">No rooms entered</td></tr>') +
      '<tr><td colspan="6" class="label right">Property design heat loss</td>' +
      '<td class="input">' + calculation.wattsPerSquareMetre.toFixed(1) +
      ' W/m²</td><td class="input"><b>' +
      (calculation.totalWatts / 1000).toFixed(2) + ' kW</b></td></tr>' +
      '<tr><td colspan="8" class="small">Room totals include any transfer to a cooler heated adjoining room for radiator sizing. The property total excludes that internal transfer. Confirm the survey assumptions before selecting equipment. This is not a certified MCS or BS EN 12831 design report.</td></tr>' +
      '</table></div>';
    return resultsSheet + renderHeatLossAssumptionsSheet(calculation);
  }

  var activeRoomWorkspaceKey = '';

  function roomWorkspaceResult(key) {
    var calculation = window.heatLossResultsV60;
    return calculation && Array.isArray(calculation.rooms)
      ? calculation.rooms.find(function (room) { return room.key === key; })
      : null;
  }

  function roomWorkspaceStatus(roomName, key) {
    var result = roomWorkspaceResult(key);
    var completed = stringValue('rad_' + key + '_completed') === 'yes';
    var state = completed
      ? 'Complete'
      : result && result.complete
        ? 'Ready to review'
        : result && result.started
          ? 'In progress'
          : 'Not started';
    var load = result && result.complete
      ? (result.totalWatts / 1000).toFixed(2) + ' kW'
      : 'No heat loss yet';
    var radiator = result && result.effectiveRadiator
      ? 'Radiator selected'
      : result && result.existingRadiator
        ? 'Existing radiator recorded'
        : 'Radiator not selected';
    return {
      state: state,
      load: load,
      radiator: radiator,
      label: roomName + ': ' + state + ', ' + load + ', ' + radiator
    };
  }

  function roomWorkspaceNavigatorHtml(roomNames) {
    return '<nav class="hl-room-navigator" id="hl_room_navigator" aria-label="Rooms">' +
      '<div class="hl-room-navigator-heading"><div><b>Rooms</b><span id="hl_room_navigator_status"></span></div>' +
      '<button type="button" class="hl-workspace-toggle" id="hl_rads_focus_toggle" aria-pressed="false">Focus on form</button>' +
      '<small>Select a room to edit it. Only one room is open at a time.</small></div>' +
      '<div class="hl-room-navigator-list">' +
      roomNames.map(function (roomName) {
        var key = roomKeyFromName(roomName);
        return '<button type="button" class="hl-room-nav-button" data-hl-room-nav="' +
          escapeHtml(key) + '" aria-label="' + escapeHtml(roomName) + '">' +
          '<span class="hl-room-nav-name">' + escapeHtml(roomName) + '</span>' +
          '<span class="hl-room-nav-meta" id="hl_room_nav_meta_' + escapeHtml(key) + '"></span>' +
          '</button>';
      }).join('') +
      '</div></nav>';
  }

  function fieldContainerFor(id) {
    var element = document.getElementById(id);
    return element ? (element.closest('.field') || element) : null;
  }

  function setRadsFieldVisibility(id, visible) {
    var field = fieldContainerFor(id);
    if (field) field.hidden = !visible;
  }

  function refreshDependentInputVisibility() {
    setRadsFieldVisibility('hl_mvhr_efficiency',
      stringValue('hl_ventilation_system') === 'Mechanical ventilation with heat recovery (MVHR)');
    setRadsFieldVisibility('hl_internal_door_known_u',
      stringValue('hl_internal_door_type') === 'Known manufacturer/design U-value');
    allRoomNames().forEach(function (roomName) {
      var key = roomKeyFromName(roomName);
      setRadsFieldVisibility('hl_' + key + '_manual_ach',
        stringValue('hl_' + key + '_ventilation_mode') === 'Manual override');
      setRadsFieldVisibility('hl_' + key + '_chimney_restricted',
        stringValue('hl_' + key + '_ventilation_device') === 'Open chimney');
      setRadsFieldVisibility('hl_' + key + '_rooflight_area',
        stringValue('hl_' + key + '_rooflight_type') !== 'No rooflights');
    });
  }

  function organisePropertyWorkflow() {
    var summary = document.getElementById('heatLossSummaryCard');
    var setupGrid = document.getElementById('hl_property_setup_grid');
    if (!summary || !setupGrid || summary.dataset.hlWorkflowOrganised === 'yes') return;
    var assumptions = document.createElement('details');
    assumptions.id = 'hl_calculation_assumptions';
    assumptions.className = 'hl-property-defaults';
    var assumptionsSummary = document.createElement('summary');
    assumptionsSummary.textContent = 'Calculation assumptions and adjustments';
    var assumptionsHelp = document.createElement('p');
    assumptionsHelp.className = 'hl-help';
    assumptionsHelp.textContent = 'Defaults are suitable for a normal survey. Open this only to record a justified adjustment.';
    var assumptionGrid = document.createElement('div');
    assumptionGrid.className = 'hl-summary-grid';
    assumptions.appendChild(assumptionsSummary);
    assumptions.appendChild(assumptionsHelp);
    assumptions.appendChild(assumptionGrid);
    [
      'hl_bridge_method', 'hl_ventilation_age_category', 'hl_exposed_location',
      'hl_reheat_factor', 'hl_high_ceiling_factor', 'hl_property_altitude',
      'hl_ground_temp', 'hl_radiator_connection', 'hl_radiator_plan',
      'hl_mvhr_efficiency'
    ].forEach(function (id) {
      var field = fieldContainerFor(id);
      if (field) assumptionGrid.appendChild(field);
    });
    var result = summary.querySelector('.hl-property-result');
    if (result) summary.insertBefore(result, setupGrid);
    setupGrid.insertAdjacentElement('afterend', assumptions);
    var outputField = fieldContainerFor('r_output_temp');
    if (outputField) outputField.hidden = true;
    summary.dataset.hlWorkflowOrganised = 'yes';
  }

  function syncRadsWorkflowStatus() {
    var calculation = window.heatLossResultsV60;
    var output = document.getElementById('hl_recommended_system_output');
    if (output && calculation) output.textContent = calculation.systemOutputKw.toFixed(2) + ' kW';
    // The recommended output is a calculated result, not a surveyor input. Keep
    // the original field for saved surveys and reports, but never offer it.
    var outputField = fieldContainerFor('r_output_temp');
    if (outputField) outputField.hidden = true;
    var commonDetails = document.querySelector('#commonForm details');
    var radsActive = document.getElementById('radsTab')?.classList.contains('active');
    var complete = ['site_address', 'site_customer', 'site_surveyor', 'site_date']
      .every(function (id) { return !!stringValue(id); });
    if (commonDetails && radsActive && complete && !commonDetails.dataset.hlAutoCollapsed) {
      commonDetails.open = false;
      commonDetails.dataset.hlAutoCollapsed = 'yes';
    }
  }

  function setRadsFocusMode(focused) {
    document.body.classList.toggle('hl-rads-focus-mode', focused);
    var button = document.getElementById('hl_rads_focus_toggle');
    if (!button) return;
    button.setAttribute('aria-pressed', String(focused));
    button.textContent = focused ? 'Show preview' : 'Focus on form';
  }

  function wireRadsWorkspaceToggle() {
    var button = document.getElementById('hl_rads_focus_toggle');
    if (!button || button.dataset.hlWorkspaceWired === 'yes') return;
    button.dataset.hlWorkspaceWired = 'yes';
    button.addEventListener('click', function () {
      setRadsFocusMode(!document.body.classList.contains('hl-rads-focus-mode'));
    });
    if (document.body.dataset.hlRadsFocusExitWired !== 'yes') {
      document.body.dataset.hlRadsFocusExitWired = 'yes';
      document.addEventListener('click', function (event) {
        var tab = event.target.closest('[role="tab"]');
        if (tab && tab.id !== 'radsTab') setRadsFocusMode(false);
      });
    }
    var radsForm = document.getElementById('radsForm');
    if (radsForm && radsForm.dataset.hlDependentWired !== 'yes') {
      radsForm.dataset.hlDependentWired = 'yes';
      radsForm.addEventListener('change', function (event) {
        if (!event.target || !event.target.id || event.target.matches('[data-id]')) return;
        refreshDependentInputVisibility();
      });
    }
  }

  function refreshRoomNavigator() {
    var navigator = document.getElementById('hl_room_navigator');
    if (!navigator) return;
    var roomNames = allRoomNames();
    var keys = roomNames.map(roomKeyFromName);
    if (!keys.includes(activeRoomWorkspaceKey)) activeRoomWorkspaceKey = keys[0] || '';
    var activeIndex = Math.max(0, keys.indexOf(activeRoomWorkspaceKey));
    var status = document.getElementById('hl_room_navigator_status');
    if (status) status.textContent = keys.length
      ? 'Room ' + (activeIndex + 1) + ' of ' + keys.length
      : '';
    navigator.querySelectorAll('[data-hl-room-nav]').forEach(function (button) {
      var key = button.dataset.hlRoomNav;
      var roomName = roomNames.find(function (name) { return roomKeyFromName(name) === key; }) || key;
      var summary = roomWorkspaceStatus(roomName, key);
      button.classList.toggle('is-active', key === activeRoomWorkspaceKey);
      button.classList.toggle('is-complete', summary.state === 'Complete');
      button.setAttribute('aria-current', key === activeRoomWorkspaceKey ? 'page' : 'false');
      button.setAttribute('aria-label', summary.label);
      var meta = document.getElementById('hl_room_nav_meta_' + key);
      if (meta) meta.textContent = summary.state + ' · ' + summary.load;
    });
  }

  function setActiveRoomWorkspace(key) {
    var valid = allRoomNames().some(function (roomName) {
      return roomKeyFromName(roomName) === key;
    });
    if (!valid) return;
    activeRoomWorkspaceKey = key;
    document.querySelectorAll('.hl-room-editor').forEach(function (editor) {
      var active = editor.dataset.hlRoom === key;
      editor.hidden = !active;
      editor.classList.toggle('is-active', active);
      var outerDetails = editor.querySelector(':scope > details');
      if (outerDetails) outerDetails.open = active;
      var details = editor.querySelector('.hl-room-dropdown');
      if (details) details.open = active;
    });
    refreshRoomNavigator();
  }

  window.selectRadiatorRoomV60 = setActiveRoomWorkspace;

  function moveRoomFieldInto(room, container, id) {
    var element = room.querySelector('#' + id);
    if (!element) return false;
    var field = element.closest('.field') || element;
    container.appendChild(field);
    return true;
  }

  function createRoomSection(title, className) {
    var section = document.createElement('section');
    section.className = 'hl-room-section ' + className;
    var heading = document.createElement('h4');
    heading.textContent = title;
    var grid = document.createElement('div');
    grid.className = 'hl-fields-grid';
    section.appendChild(heading);
    section.appendChild(grid);
    return { section: section, grid: grid };
  }

  // The room editor is presented in the order a surveyor works through a room:
  // dimensions first, then openings, fabric, internal boundaries, ventilation.
  // Fields are moved by id so each input keeps a single home in the markup.
  function tidyRoomFieldGroups(room, key) {
    var dropdown = room.querySelector('details[data-hl-room="' + key + '"]');
    if (!dropdown || dropdown.dataset.hlGrouped === 'yes') return;
    var body = dropdown.querySelector('.hl-room-body');
    if (!body) return;
    var intro = body.querySelector('.hl-room-intro');
    var geometry = body.querySelector('.hl-room-geometry');
    var basics = body.querySelector('.hl-room-section-basics');
    var openings = body.querySelector('.hl-room-section-fabric');
    var internalWall = body.querySelector('.hl-internal-wall');
    var result = body.querySelector('.hl-room-result');
    var openingGrid = openings && openings.querySelector('.hl-fields-grid');
    if (!openings || !openingGrid) return;

    var dimensions = createRoomSection('Dimensions and exposure',
      'hl-room-section-dimensions');
    var fabric = createRoomSection('Floor, ceiling and evidence',
      'hl-room-section-fabric-details');
    var ventilation = createRoomSection('Ventilation and air change',
      'hl-room-section-ventilation');

    [
      'rad_' + key + '_len',
      'rad_' + key + '_wid',
      'rad_' + key + '_outside',
      'hl_' + key + '_indoor_temp',
      'hl_' + key + '_external_wall_length',
      'hl_' + key + '_wall_type',
      'hl_' + key + '_wall_known_u',
      'hl_' + key + '_wall_known_u_source',
      // Kept in the markup here, then claimed by the radiator panel so the
      // room basics section can be removed without losing the shared radiator.
      'hl_' + key + '_shared_radiator_with'
    ].forEach(function (id) {
      moveRoomFieldInto(room, dimensions.grid, id);
    });

    [
      'hl_' + key + '_floor_type',
      'hl_' + key + '_floor_adjacent_temp',
      'hl_' + key + '_loft_type',
      'hl_' + key + '_roof_adjacent_temp',
      'hl_' + key + '_interstorey_links',
      'hl_' + key + '_interstorey_floor_remainder',
      'hl_' + key + '_interstorey_roof_remainder',
      'hl_' + key + '_rooflight_type',
      'hl_' + key + '_rooflight_area',
      'hl_' + key + '_assumption_quality'
    ].forEach(function (id) {
      moveRoomFieldInto(room, fabric.grid, id);
    });

    [
      'hl_' + key + '_ventilation_mode',
      'hl_' + key + '_manual_ach',
      'hl_' + key + '_ventilation_device',
      'hl_' + key + '_chimney_restricted'
    ].forEach(function (id) {
      moveRoomFieldInto(room, ventilation.grid, id);
    });

    var openingHeading = openings.querySelector('h4');
    if (openingHeading) openingHeading.textContent = 'Windows and external doors';
    openings.classList.add('hl-room-section-openings');
    var internalHeading = internalWall && internalWall.querySelector('h4');
    if (internalHeading) internalHeading.textContent = 'Internal boundaries';

    if (basics && basics.parentElement === body) body.removeChild(basics);

    [intro, geometry, dimensions.section, openings, fabric.section, internalWall,
      ventilation.section, result].forEach(function (element) {
      if (element) body.appendChild(element);
    });
    dropdown.dataset.hlGrouped = 'yes';
  }

  function addRadiatorGroup(container, title, fields) {
    if (!fields.length) return;
    var group = document.createElement('section');
    group.className = 'hl-radiator-group';
    var heading = document.createElement('h5');
    heading.textContent = title;
    group.appendChild(heading);
    fields.forEach(function (field) { group.appendChild(field); });
    container.appendChild(group);
  }

  function installRoomWorkspace() {
    var radsForm = document.getElementById('radsForm');
    if (!radsForm) return;
    var roomsCard = Array.from(radsForm.querySelectorAll('.card')).find(function (card) {
      var heading = card.querySelector(':scope > h2, :scope > h3');
      return heading && heading.textContent.trim() === 'Rooms';
    });
    if (!roomsCard) return;
    roomsCard.id = 'hl_rooms_card';
    var roomDetails = Array.from(roomsCard.children).filter(function (element) {
      return element.matches('details') &&
        element.querySelector('details[data-hl-room]');
    });
    roomDetails.forEach(function (details) {
      if (details.parentElement.classList.contains('hl-room-editor')) return;
      var roomMarker = details.querySelector('details[data-hl-room]');
      var key = roomMarker.dataset.hlRoom;
      var editor = document.createElement('div');
      editor.className = 'hl-room-editor';
      editor.dataset.hlRoom = key;
      roomsCard.insertBefore(editor, details);
      editor.appendChild(details);
    });
    var roomNames = allRoomNames();
    var navigator = document.getElementById('hl_room_navigator');
    if (!navigator) {
      var holder = document.createElement('div');
      holder.innerHTML = roomWorkspaceNavigatorHtml(roomNames);
      navigator = holder.firstElementChild;
      roomsCard.insertBefore(navigator, roomsCard.children[1] || null);
      navigator.querySelectorAll('[data-hl-room-nav]').forEach(function (button) {
        button.addEventListener('click', function () {
          setActiveRoomWorkspace(button.dataset.hlRoomNav);
        });
      });
    }
    var summary = document.getElementById('heatLossSummaryCard');
    if (summary && roomsCard.previousElementSibling !== summary) {
      summary.insertAdjacentElement('afterend', roomsCard);
    }
    // A rebuild may remove the selected room (Hide/Delete). Resolve its
    // replacement before opening editors, not later in the navigator refresh.
    var workspaceKeys = roomNames.map(roomKeyFromName);
    var selectedKey = workspaceKeys.includes(activeRoomWorkspaceKey)
      ? activeRoomWorkspaceKey
      : (workspaceKeys[0] || '');
    setActiveRoomWorkspace(selectedKey);
    wireRadsWorkspaceToggle();
  }

  var previousRoomFormHtml = roomFormHtml;
  roomFormHtml = function (roomName, index) {
    return buildRoomFormHtml(roomName, index);
  };

  function buildRoomFormHtml(roomName, index) {
    var key = roomKeyFromName(roomName);
    var original = previousRoomFormHtml(roomName, index);
    function keepChoice(radiatorIndex) {
      var id = 'rad_' + key + '_ex_keep' + (radiatorIndex > 1 ? '_' + radiatorIndex : '');
      return '<div class="field hl-existing-radiator-keep" hidden><label for="' + escapeHtml(id) + '">' +
        escapeHtml(roomName) + ' - Existing radiator ' + radiatorIndex + ' action</label>' +
        '<select id="' + escapeHtml(id) + '" data-id="' + escapeHtml(id) + '">' +
        '<option value="">Replace this radiator</option><option value="yes">Keep this radiator</option></select>' +
        '<small>A kept radiator contributes its design-temperature output; only the remaining demand is used to size the replacement.</small></div>';
    }
    var existingSizePattern = new RegExp(
      '(<div class="field">\\s*<label for="rad_' + key +
      '_ex_size">[\\s\\S]*?<\\/div>)\\s*' +
      '(<div class="field">\\s*<label for="rad_' + key +
      '_ex_loc">[\\s\\S]*?<\\/div>)'
    );
    original = original.replace(existingSizePattern, function (
      matchedFields, existingSizeField, existingLocationField
    ) {
      var additionalExistingFields = '';
      for (var radiatorIndex = 2; radiatorIndex <= 2; radiatorIndex += 1) {
        additionalExistingFields +=
          '<div class="hl-existing-radiator-extra" id="rad_' +
          escapeHtml(key) + '_ex_radiator_' + radiatorIndex + '_wrap" hidden>' +
          '<div class="field"><label for="rad_' + escapeHtml(key) +
          '_ex_size_' + radiatorIndex + '">' + escapeHtml(roomName) +
          ' - Existing Size ' + radiatorIndex + '</label>' +
          '<select id="rad_' + escapeHtml(key) + '_ex_size_' + radiatorIndex +
          '" data-id="rad_' + escapeHtml(key) + '_ex_size_' + radiatorIndex +
          '"><option value="">Select existing radiator size</option></select></div>' +
          '<div class="field"><label for="rad_' + escapeHtml(key) +
          '_ex_loc_' + radiatorIndex + '">' + escapeHtml(roomName) +
          ' - Existing Location ' + radiatorIndex + '</label>' +
          '<input id="rad_' + escapeHtml(key) + '_ex_loc_' + radiatorIndex +
          '" data-id="rad_' + escapeHtml(key) + '_ex_loc_' + radiatorIndex +
          '" type="text"></div>' +
          '<div class="field hl-custom-existing-output" id="rad_' +
          escapeHtml(key) + '_ex_custom_kw_wrap_' + radiatorIndex + '" hidden>' +
          '<label for="rad_' + escapeHtml(key) + '_ex_custom_kw_' +
          radiatorIndex + '">' + escapeHtml(roomName) +
          ' - Custom existing output ' + radiatorIndex + ' (kW)</label>' +
          '<input id="rad_' + escapeHtml(key) + '_ex_custom_kw_' + radiatorIndex +
          '" data-id="rad_' + escapeHtml(key) + '_ex_custom_kw_' + radiatorIndex +
          '" type="number" min="0" step="0.01" inputmode="decimal" disabled>' +
          '<input id="rad_' + escapeHtml(key) + '_ex_custom_temp_' + radiatorIndex +
          '" data-id="rad_' + escapeHtml(key) + '_ex_custom_temp_' + radiatorIndex +
          '" type="hidden">' +
          '<small>Required for a custom radiator or towel rail. Enter the manufacturer rating for one unit at the selected design temperature, before installation and connection derating.</small>' +
          '</div>' + keepChoice(radiatorIndex) + '</div>';
      }
      return '<div id="hl_' + escapeHtml(key) + '_existing_radiator_fields">' +
        '<div class="field hl-existing-radiator-quantity">' +
        '<label for="rad_' + escapeHtml(key) + '_ex_quantity">' +
        escapeHtml(roomName) + ' - Number of existing radiators</label>' +
        '<select id="rad_' + escapeHtml(key) + '_ex_quantity" data-id="rad_' +
        escapeHtml(key) + '_ex_quantity"><option value="1">1</option>' +
        '<option value="2">2</option></select>' +
        '<small>Defaults to 1. Selecting a higher number reveals a size field for each radiator.</small>' +
        '</div>' + existingSizeField + existingLocationField +
        '<div class="field hl-custom-existing-output" id="rad_' +
        escapeHtml(key) + '_ex_custom_kw_wrap" hidden>' +
        '<label for="rad_' + escapeHtml(key) + '_ex_custom_kw">' +
        escapeHtml(roomName) + ' - Custom existing output per radiator (kW)</label>' +
        '<input id="rad_' + escapeHtml(key) + '_ex_custom_kw" data-id="rad_' +
        escapeHtml(key) + '_ex_custom_kw" type="number" min="0" step="0.01" ' +
        'inputmode="decimal" disabled>' +
        '<input id="rad_' + escapeHtml(key) + '_ex_custom_temp" data-id="rad_' +
        escapeHtml(key) + '_ex_custom_temp" type="hidden">' +
        '<small>Required for a custom radiator or towel rail. Enter the manufacturer rating for one unit at the selected design temperature, before installation and connection derating.</small>' +
        '</div>' + keepChoice(1) + additionalExistingFields + '</div>';
    });
    var newSizePattern = new RegExp(
      '<div class="field">\\s*<label for="rad_' + key +
      '_new_size">[\\s\\S]*?<\\/div>'
    );
    var newSizeMatch = original.match(newSizePattern);
    var newSizeField = newSizeMatch ? newSizeMatch[0] : '';
    if (newSizeField) {
      newSizeField = newSizeField.replace(
        escapeHtml(roomName) + ' - New Size',
        escapeHtml(roomName) + ' - Replacement radiator'
      );
    }
    if (newSizeField) original = original.replace(newSizePattern, '');
    var secondRadiatorField =
      '<div class="field hl-second-radiator" id="hl_' + key +
      '_second_radiator_wrap" hidden>' +
      '<label for="rad_' + key + '_new_size_2">' + escapeHtml(roomName) +
      ' - Radiator 2</label>' +
      '<select id="rad_' + key + '_new_size_2" data-id="rad_' + key +
      '_new_size_2"><option value="">Choose radiator 2</option></select></div>';
    var outputPattern = new RegExp(
      '<div class="field">\\s*<label for="rad_' + key +
      '_output">[\\s\\S]*?<\\/div>'
    );
    var outputMatch = original.match(outputPattern);
    var outputField = outputMatch ? outputMatch[0] : '';
    if (outputField) original = original.replace(outputPattern, '');
    var heatLossAndRadiatorFields = roomDropdownHtml(roomName) +
      newSizeField + secondRadiatorField;
    var newLocationPattern = new RegExp(
      '(<div class="field">\\s*<label for="rad_' + key +
      '_new_loc">[\\s\\S]*?<\\/div>)'
    );
    if (newLocationPattern.test(original)) {
      original = original.replace(newLocationPattern, function (locationField) {
        return heatLossAndRadiatorFields + locationField;
      });
    } else {
      original = original.replace(/<\/details>\s*$/, heatLossAndRadiatorFields +
        '</details>');
    }
    var completionControl =
      '<input type="hidden" id="rad_' + escapeHtml(key) + '_completed" data-id="rad_' +
      escapeHtml(key) + '_completed">' +
      '<div class="room-completion-action">' +
      '<button type="button" data-room-completion-button="' + escapeHtml(key) +
      '" onclick="completeRadiatorRoom(\'' + escapeHtml(key) + '\')">Completed room</button>' +
      '</div>';
    var assembled = original.replace(
      /<\/details>\s*$/,
      outputField + completionControl + '</details>'
    );
    // Parse only markup produced by this app's local form builders in a detached
    // element. Dynamic room labels are escaped before they enter the added markup.
    var holder = document.createElement('div');
    holder.innerHTML = assembled;
    var room = holder.firstElementChild;
    var heatLossDetails = room && room.querySelector('details[data-hl-room="' + key + '"]');
    if (!room || !heatLossDetails) return assembled;
    tidyRoomFieldGroups(room, key);

    var panelHolder = document.createElement('div');
    panelHolder.innerHTML = radiatorPanelHtml(roomName);
    var radiatorPanel = panelHolder.firstElementChild;
    heatLossDetails.insertAdjacentElement('afterend', radiatorPanel);
    var radiatorControls = radiatorPanel.querySelector('#hl_' + key + '_radiator_controls');

    function fieldContainer(id) {
      var element = room.querySelector('#' + id);
      return element ? (element.closest('.field') || element) : null;
    }

    var existingFields = room.querySelector('#hl_' + key + '_existing_radiator_fields');
    var existingTrvField = fieldContainer('rad_' + key + '_ex_trv');
    if (existingFields && existingTrvField) existingFields.appendChild(existingTrvField);
    addRadiatorGroup(radiatorControls, 'Existing radiator', existingFields ? [existingFields] : []);
    var radiatorSetupFields = [];
    [
      'hl_' + key + '_shared_radiator_with',
      'hl_' + key + '_radiator_installation',
      'hl_' + key + '_radiator_finish',
      'hl_' + key + '_rad_quantity'
    ].forEach(function (id) {
      var field = fieldContainer(id);
      if (field) radiatorSetupFields.push(field);
    });
    addRadiatorGroup(radiatorControls, 'Radiator setup', radiatorSetupFields);
    var replacementFields = [];
    [
      'rad_' + key + '_new_size',
      'rad_' + key + '_new_size_2',
      'rad_' + key + '_new_loc',
      'rad_' + key + '_new_trv',
      'rad_' + key + '_kw',
      'rad_' + key + '_output'
    ].forEach(function (id) {
      var field = fieldContainer(id);
      if (field) replacementFields.push(field);
    });
    addRadiatorGroup(radiatorControls, 'Replacement radiator', replacementFields);
    return holder.innerHTML;
  };

  function refreshRoomCompletionControls() {
    document.querySelectorAll('[data-room-completion-button]').forEach(function (button) {
      var key = button.dataset.roomCompletionButton;
      var field = document.getElementById('rad_' + key + '_completed');
      var completed = field && field.value === 'yes';
      button.textContent = completed ? 'Mark incomplete' : 'Completed room';
      button.classList.toggle('is-complete', completed);
      button.title = completed
        ? 'Reopen this room and return it to the normal progress count.'
        : 'Mark this room complete without leaving the current editor.';
    });
  }

  function scrollToRoomNavigator() {
    var navigator = document.getElementById('hl_room_navigator');
    if (!navigator || typeof navigator.scrollIntoView !== 'function') return;
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    navigator.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }

  window.completeRadiatorRoom = function (key) {
    var field = document.getElementById('rad_' + key + '_completed');
    if (!field) return;
    var completed = field.value === 'yes';
    field.value = completed ? '' : 'yes';
    var room = field.closest('details');
    if (room) room.open = true;
    if (typeof update === 'function') update();
    if (typeof window.updateSectionBadgesV58 === 'function') {
      window.updateSectionBadgesV58();
    }
    refreshRoomCompletionControls();
    persistCombinedData();
    scrollToRoomNavigator();
  };

  var previousRebuildRadsForm = rebuildRadsForm;
  rebuildRadsForm = function (savedOverride) {
    var saved = savedOverride && typeof savedOverride === 'object'
      ? savedOverride
      : (typeof getData === 'function' ? getData() : storedSurveyData());
    var result = previousRebuildRadsForm.apply(this, arguments);
    installSummaryCard();
    installDesignReviewStyle();
    installDesignReviewSection();
    organisePropertyWorkflow();
    restoreValues(saved);
    migrateLegacyAuditSurveyRecord();
    syncDerivedAuditSurveyRecord();
    applyDefaults();
    wireHeatLossFields();
    wireDerivedAuditSurveyRecord();
    wireRadiatorTemperature();
    wirePostcodeLookup();
    wirePropertyDefaults();
    refreshVentilationControls();
    if(window.InterStoreyUI) window.InterStoreyUI.install({escapeHtml:escapeHtml,stringValue:stringValue,update:function(){update();}});
    calculateHeatLoss();
    installRoomWorkspace();
    refreshRoomCompletionControls();
    refreshDependentInputVisibility();
    syncRadsWorkflowStatus();
    return result;
  };

  var previousSetData = window.setData || setData;
  setData = window.setData = function (data) {
    var migratedData;
    try {
      migratedData = window.SurveyPersistence.migrateSurvey(data || {});
    } catch (error) {
      if (typeof showAppStatus === 'function') {
        showAppStatus('This survey could not be loaded: ' + error.message, 'warning');
      }
      console.error('Could not migrate survey data:', error);
      return;
    }
    var wasRestoring = window._surveyRestoreInProgressV77;
    window._surveyRestoreInProgressV77 = true;
    try {
      if (typeof window.beginSignatureRestoreV57 === 'function') {
        window.beginSignatureRestoreV57();
      }
      rebuildRadsForm(migratedData);
      var result = previousSetData.call(this, migratedData);
      restoreValues(migratedData);
      migrateLegacyAuditSurveyRecord();
      syncDerivedAuditSurveyRecord();
      applyDefaults();
      calculateHeatLoss();
      persistCombinedData();
      return result;
    } finally {
      window._surveyRestoreInProgressV77 = wasRestoring;
    }
  };

  calculateRecommendedOutput = function () {
    var calculation = window.heatLossResultsV60 || calculateHeatLoss();
    return calculation.systemOutputKw;
  };

  calcTotalKw = function () {
    var calculation = window.heatLossResultsV60 || calculateHeatLoss();
    return (calculation.radiatorOutputWatts / 1000).toFixed(2);
  };

  var previousRenderProfile = renderProfile;
  renderProfile = function () {
    return previousRenderProfile.apply(this, arguments) + renderHeatLossSheet();
  };

  var previousBuildPrintHtml = buildPrintHtml;
  buildPrintHtml = function (title, sheetTitles, orientation) {
    var sheets = Array.from(sheetTitles || []);
    if (sheets.includes('Front') && sheets.includes('Rads') &&
        !sheets.includes('Heat Loss')) {
      sheets.push('Heat Loss');
    }
    return previousBuildPrintHtml.call(this, title, sheets, orientation);
  };

  var previousUpdate = update;
  update = function () {
    calculateHeatLoss();
    var result = previousUpdate.apply(this, arguments);
    refreshRoomCompletionControls();
    refreshRoomNavigator();
    refreshDependentInputVisibility();
    syncRadsWorkflowStatus();
    persistCombinedData();
    return result;
  };

  if (typeof window.duplicateRoomV50 === 'function') {
    var previousDuplicateRoom = window.duplicateRoomV50;
    window.duplicateRoomV50 = function (sourceKey) {
      var beforeKeys = allRoomNames().map(roomKeyFromName);
      var sourceData = typeof getData === 'function' ? getData() : {};
      previousDuplicateRoom(sourceKey);
      var duplicateRoom = allRoomNames().find(function (roomName) {
        return !beforeKeys.includes(roomKeyFromName(roomName));
      });
      if (duplicateRoom) {
        var duplicateKey = roomKeyFromName(duplicateRoom);
        HEAT_LOSS_SUFFIXES.forEach(function (suffix) {
          var sourceId = 'hl_' + sourceKey + '_' + suffix;
          var targetId = 'hl_' + duplicateKey + '_' + suffix;
          if (sourceData[sourceId] != null) setValue(targetId, sourceData[sourceId]);
        });
        var sourceSecondRadiator = sourceData['rad_' + sourceKey + '_new_size_2'];
        if (sourceSecondRadiator != null) {
          var duplicateSecondField = document.getElementById(
            'rad_' + duplicateKey + '_new_size_2'
          );
          if (duplicateSecondField) {
            duplicateSecondField.dataset.restoredValue = sourceSecondRadiator;
          }
        }
        update();
      }
    };
  }

  var initialData = Object.assign({},
    typeof getData === 'function' ? getData() : {}, storedSurveyData(),
    storedCombinedData());
  rebuildRadsForm(initialData);
  persistenceReady = true;
  var pdfButtons = document.querySelectorAll('#pdfPanel button');
  pdfButtons.forEach(function (button) {
    if (button.textContent.includes('Front + Rads PDF')) {
      button.textContent = 'Save Front + Rads + Heat Loss PDF';
    }
  });
  update();
  showReviewNotes(pendingReviewNotes);
})();
