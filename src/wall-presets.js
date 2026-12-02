/* Audited external-wall reference presets. Values are not universal material ratings. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.WallPresets = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var BRE = 'https://bregroup.com/documents/d/bre-group/rdsap-10-specification-10-06-2025';
  var OU = 'https://www.open.edu/openlearn/nature-environment/energy-buildings/content-section-3.2.6';
  var KNOWN = 'Known wall U-value with source';
  var legacy = {
    'Solid stone, uninsulated': 1.7, 'Solid brick, uninsulated': 2.1,
    'Solid wall with 50mm internal or external insulation': 0.55,
    'Solid wall with 100mm internal or external insulation': 0.32,
    'Cavity wall, uninsulated': 1.6, 'Cavity wall, insulated': 0.55,
    'Modern insulated wall': 0.28, 'Timber frame, insulated': 0.4,
    'System-built wall, uninsulated': 2, 'System-built wall, insulated': 0.35,
    'Cob wall, uninsulated': 0.8, 'Park home wall': 0.7,
    'Brick, open cavity, 100mm aerated block + 13mm plaster': 0.87,
    'Brick, open cavity, 125mm aerated block + 13mm plaster': 0.77
  };
  var entries = [
    { id: 'stone', label: '500mm sandstone or limestone, uninsulated, before 1976 (RdSAP)', u: 54.876 * Math.pow(500, -0.561),
      source: 'BRE RdSAP 10, section 5.6 / Table 12', url: BRE, maxYear: 1975,
      assumptions: 'Published sandstone/limestone equation at 500mm thickness, age bands A to E. Not granite, an arbitrary stone thickness, dry-lined or insulated stonework.',
      layers: [['stone', '500mm sandstone / limestone'], ['plaster', 'Internal finish: no dry lining assumed']] },
    { id: 'solid-brick', label: '225mm solid brick, uninsulated, before 1976 (RdSAP)', u: 1.7,
      source: 'BRE RdSAP 10, section 5.7 / Table 13', url: BRE, maxYear: 1975,
      assumptions: 'Published default for a 200–280mm solid brick wall, represented here by 225mm. Age bands A to E; no dry lining or added insulation.',
      layers: [['brick', '225mm solid brick'], ['plaster', 'Internal finish: no dry lining assumed']] },
    { id: 'solid-50', label: '225mm solid brick + 50mm added insulation, before 1976 (RdSAP)', u: 1 / (1 / 1.7 + 1.5),
      source: 'BRE RdSAP 10, sections 5.7–5.8 / Tables 13–14', url: BRE, maxYear: 1975, insulation: '50mm insulation, λ 0.040 W/mK',
      assumptions: '225mm solid brick base U 1.70; Table 14 added resistance 1.50 m²K/W for 50mm insulation at λ 0.040. Uses 1/(1/Ubase + Radded), not a pure insulation-slab calculation. Internal OR external application, not both.',
      layers: [['brick', '225mm solid brick'], ['insulation', '50mm insulation, λ 0.040 W/mK'], ['plaster', 'Specified lining / finish']] },
    { id: 'solid-100', label: '225mm solid brick + 100mm added insulation, before 1976 (RdSAP)', u: 1 / (1 / 1.7 + 2.75),
      source: 'BRE RdSAP 10, sections 5.7–5.8 / Tables 13–14', url: BRE, maxYear: 1975, insulation: '100mm insulation, λ 0.040 W/mK',
      assumptions: '225mm solid brick base U 1.70; Table 14 added resistance 2.75 m²K/W for 100mm insulation at λ 0.040. Uses 1/(1/Ubase + Radded). Internal OR external application, not both.',
      layers: [['brick', '225mm solid brick'], ['insulation', '100mm insulation, λ 0.040 W/mK'], ['plaster', 'Specified lining / finish']] },
    { id: 'ou-open', label: 'Brick, unfilled cavity, brick + plaster', u: 1.49, source: 'Open University, Energy in buildings, Activity 7(a), Table 7', url: OU,
      assumptions: 'Published worked example: 115mm common brick outer and inner leaves, unfilled air cavity and 13mm dense plaster. Not a generic cavity-wall default.',
      layers: [['brick', '115mm brick'], ['air', 'Unfilled cavity'], ['brick', '115mm brick'], ['plaster', '13mm dense plaster']] },
    { id: 'ou-filled', label: 'Brick, filled cavity, brick + plaster (50mm mineral wool)', u: 0.52, source: 'Open University, Energy in buildings, Activity 7(b), Table 8', url: OU,
      assumptions: 'Published worked example: 115mm brick leaves, 50mm full mineral-wool cavity fill at λ 0.035 W/mK and 13mm dense plaster. Confirm the fill and cavity width.',
      layers: [['brick', '115mm brick'], ['insulation', '50mm mineral wool, λ 0.035 W/mK'], ['brick', '115mm brick'], ['plaster', '13mm dense plaster']] },
    { id: 'bosch-open', label: '100mm brick, open cavity, 125mm lightweight block + 13mm plaster (Bosch)', u: 0.86,
      source: 'Worcester Bosch WBTA-000061-001-042024d, open-cavity worked example; handbook WBTA-000060-001-042024c, p.8',
      assumptions: 'Published rounded U 0.86: 100mm brick λ 0.84, 50mm air cavity R 0.18, 125mm lightweight concrete block λ 0.190 and 13mm dense plaster λ 0.570. Rsi 0.120 / Rso 0.060. Lightweight concrete is NOT an interchangeable aerated-block specification.',
      layers: [['brick', '100mm brick'], ['air', '50mm unfilled cavity'], ['block', '125mm lightweight concrete block'], ['plaster', '13mm dense plaster']] },
    { id: 'bosch-filled', label: '100mm brick, 50mm bead fill, 125mm lightweight block + 13mm plaster (Bosch)', u: 0.39,
      source: 'Worcester Bosch WBTA-000061-001-042024d, bead-filled worked example; handbook WBTA-000060-001-042024c, p.9',
      assumptions: 'Published rounded U 0.39: 100mm brick λ 0.84, 50mm bead fill λ 0.032, 125mm lightweight concrete block λ 0.190 and 13mm dense plaster λ 0.570. Rsi 0.120 / Rso 0.060. Not a universal bead-filled-cavity rating.',
      layers: [['brick', '100mm brick'], ['insulation', '50mm bead fill, λ 0.032 W/mK'], ['block', '125mm lightweight concrete block'], ['plaster', '13mm dense plaster']] },
    { id: 'timber-rdsap', label: 'Timber frame, as built 1983 to 2002, England (RdSAP default)', u: 0.4,
      source: 'BRE RdSAP 10, Table 6, timber frame as built, age bands G–I', url: BRE, minYear: 1983, maxYear: 2002,
      assumptions: 'Recognised England survey default for this construction category and date, NOT a U-value derived from the pictured layers. Brick-clad timber frame with plasterboard is an illustrative example; the table does not specify insulation thickness or stud fraction. Other ages need an applicable sourced U-value.',
      layers: [['brick', 'Brick outer leaf (example)'], ['air', 'Cavity'], ['timber', 'Timber frame / as-built insulation'], ['plaster', 'Plasterboard lining (example)']] },
    { id: 'system', label: 'System build, as built before 1967, England (RdSAP default)', u: 2,
      source: 'BRE RdSAP 10, Table 6, system build as built, age bands A–D', url: BRE, maxYear: 1966,
      assumptions: 'Recognised England survey default for confirmed system-build construction and this date range. The table does not identify the actual panel or frame materials. The generic schematic is NOT a verified material build-up.',
      layers: [['panel', 'System-build outer panel'], ['unknown', 'System structure: subtype not defined by table'], ['plaster', 'Internal lining']] },
    { id: 'system-100', label: 'System build + 100mm added insulation, before 1976, England (RdSAP)', u: 0.35,
      source: 'BRE RdSAP 10, Table 6, system build with 100mm internal/external insulation, age bands A–E', url: BRE, maxYear: 1975, insulation: '100mm added insulation',
      assumptions: 'Recognised England survey default for confirmed system build with 100mm added internal OR external insulation. Do not use for unknown insulation thickness or assume the panel/frame material from this table.',
      layers: [['panel', 'System-build outer panel'], ['unknown', 'System structure'], ['insulation', '100mm added insulation'], ['plaster', 'Internal finish']] },
    { id: 'cob', label: 'Cob, as built before 1983, England (RdSAP default)', u: 0.8,
      source: 'BRE RdSAP 10, Table 6, cob as built, age bands A–F', url: BRE, maxYear: 1982,
      assumptions: 'Recognised England survey default for confirmed cob in this age range. Not a universal earth-wall rating and not applicable to later construction or added insulation.',
      layers: [['cob', 'Cob / earth wall'], ['plaster', 'Internal finish (schematic)']] },
    { id: 'park', label: 'Park home, as built 1996 to 2005 (RdSAP UK default)', u: 0.7,
      source: 'BRE RdSAP 10, Tables 1 and 11, park-home age band I', url: BRE, minYear: 1996, maxYear: 2005,
      assumptions: 'Published park-home default for 1996–2005 only. Park-home age bands differ from dwelling age bands. Layers shown are schematic; they do not specify an insulation thickness or validate a retrofitted wall.',
      layers: [['panel', 'Park-home outer skin'], ['timber', 'Lightweight frame / as-built insulation'], ['plaster', 'Internal lining']] },
    { id: 'known', label: KNOWN, custom: true, u: null, source: 'Surveyor-recorded manufacturer/design U-value or applicable published survey default',
      assumptions: 'Enter the whole-wall U-value and identify the report, manufacturer specification or applicable published table and assumptions. An unknown material is not assigned an automatic figure.',
      layers: [['unknown', 'Build-up defined by the recorded evidence, not this diagram']] }
  ];
  var bands = { A: [-Infinity, 1899], B: [1900, 1929], C: [1930, 1949], D: [1950, 1966], E: [1967, 1975], F: [1976, 1982], G: [1983, 1990], H: [1991, 1995], I: [1996, 2002], J: [2003, 2006], K: [2007, 2011], L: [2012, 2022], M: [2023, Infinity] };
  function get(label) { return entries.find(function (e) { return e.label === label; }); }
  function resolve(label, context) {
    context = context || {};
    var entry = get(label);
    if (!entry) return { u: null, issue: label ? 'External wall preset "' + label + '" is retired or unrecognised; review and select a sourced construction. Its old assumed U-value has not been substituted.' : 'Select an external wall construction.' };
    if (entry.custom) {
      var u = Number(context.knownU);
      if (!String(context.knownU == null ? '' : context.knownU).trim() || !Number.isFinite(u) || u < 0.05 || u > 5) return { u: null, entry: entry, issue: 'Enter a known whole-wall U-value between 0.05 and 5 W/m²K.' };
      if (!String(context.source || '').trim()) return { u: null, entry: entry, issue: 'Record the source and assumptions for the known wall U-value.' };
      return { u: u, entry: entry, source: String(context.source).trim(), issue: '' };
    }
    if (entry.minYear !== undefined || entry.maxYear !== undefined) {
      var interval = bands[context.ageBand];
      var year = Number(context.buildYear);
      if (interval && String(context.buildYear || '').trim() && Number.isInteger(year) && year >= interval[0] && year <= interval[1]) interval = [year, year];
      if (!interval || interval[0] < (entry.minYear === undefined ? -Infinity : entry.minYear) || interval[1] > (entry.maxYear === undefined ? Infinity : entry.maxYear)) {
        return { u: null, entry: entry, issue: 'This wall preset is limited to the construction age stated in its name. Confirm the applicable age or use a known wall U-value with its source.' };
      }
    }
    return { u: entry.u, entry: entry, source: entry.source, issue: '' };
  }
  return { entries: entries, legacy: legacy, KNOWN: KNOWN, get: get, resolve: resolve };
});
