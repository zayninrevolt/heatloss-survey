/* Progressive visual picker: the existing select remains the only survey value. */
(function (win) {
  'use strict';
  var doc = win.document;
  var openPicker = null;
  var colours = { stone: '#b7ad9c', brick: '#c97d60', insulation: '#f1d46a', air: '#e7f1f4', block: '#b9c2c4', plaster: '#eee5d8', timber: '#c49b68', panel: '#a8b9c8', cob: '#b99e6f', unknown: '#ccd0d5' };
  // Generic construction presets do not specify every leaf or finish. Their
  // diagrams are deliberately labelled as illustrations, never survey evidence.
  var sections = {
    'Solid stone, uninsulated': [['stone', 'Solid stone masonry'], ['plaster', 'Internal plaster / finish']],
    'Solid brick, uninsulated': [['brick', 'Solid brick masonry'], ['plaster', 'Internal plaster / finish']],
    'Solid wall with 50mm internal or external insulation': [['unknown', 'Solid wall'], ['insulation', '50mm insulation']],
    'Solid wall with 100mm internal or external insulation': [['unknown', 'Solid wall'], ['insulation', '100mm insulation']],
    'Cavity wall, uninsulated': [['brick', 'Brick outer leaf'], ['air', 'Unfilled cavity'], ['block', 'Masonry inner leaf'], ['plaster', 'Internal plaster / finish']],
    'Brick, unfilled cavity, brick + plaster': [['brick', '115mm brick'], ['air', 'Unfilled cavity'], ['brick', '115mm brick'], ['plaster', '13mm plaster']],
    'Brick, filled cavity, brick + plaster (50mm mineral wool)': [['brick', '115mm brick'], ['insulation', '50mm mineral wool'], ['brick', '115mm brick'], ['plaster', '13mm plaster']],
    'Brick, open cavity, 100mm aerated block + 13mm plaster': [['brick', 'Brick'], ['air', 'Open cavity'], ['block', '100mm aerated block'], ['plaster', '13mm plaster']],
    'Brick, open cavity, 125mm aerated block + 13mm plaster': [['brick', 'Brick'], ['air', 'Open cavity'], ['block', '125mm aerated block'], ['plaster', '13mm plaster']],
    'Cavity wall, insulated': [['brick', 'Brick outer leaf'], ['insulation', 'Cavity insulation'], ['block', 'Masonry inner leaf'], ['plaster', 'Internal plaster / finish']],
    'Modern insulated wall': [['panel', 'External finish'], ['insulation', 'Insulation'], ['unknown', 'Wall structure (confirm type)'], ['plaster', 'Internal lining']],
    'Timber frame, insulated': [['brick', 'Brick outer leaf'], ['air', 'Cavity'], ['timber', 'Insulated timber frame'], ['plaster', 'Plasterboard lining']],
    'System-built wall, uninsulated': [['panel', 'Outer panel / cladding'], ['unknown', 'System structure (confirm type)'], ['plaster', 'Internal lining']],
    'System-built wall, insulated': [['panel', 'Outer panel / cladding'], ['insulation', 'Insulation'], ['unknown', 'System structure (confirm type)'], ['plaster', 'Internal lining']],
    'Cob wall, uninsulated': [['cob', 'Solid cob / earth wall'], ['plaster', 'Internal plaster / finish']],
    'Park home wall': [['panel', 'Outer cladding'], ['timber', 'Insulated lightweight frame'], ['plaster', 'Internal lining']]
  };
  function escape(text) {
    return String(text).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function layers(value) { return sections[value] || [['unknown', 'Build-up not specified']]; }
  function variants(value) {
    if (/internal or external insulation/.test(value)) {
      var insulation = layers(value)[1];
      return [
        { label: 'External insulation', layers: [['plaster', 'External render / finish'], insulation, ['unknown', 'Solid masonry'], ['plaster', 'Internal finish']] },
        { label: 'Internal insulation', layers: [['unknown', 'Solid masonry'], insulation, ['plaster', 'Plasterboard / inner finish']] }
      ];
    }
    return [{ label: '', layers: layers(value) }];
  }
  function assumption(value) {
    if (value === 'Timber frame, insulated') return 'Typical brick-clad example. This is the generic timber-frame preset, not a verified specification; confirm the outer leaf, insulation thickness and actual build-up.';
    if (/^Brick, /.test(value)) return 'Named build-up: use only where the recorded wall matches these layers and stated thicknesses. The cross-section is not to scale.';
    if (/internal or external insulation/.test(value)) return 'Two alternative build-ups are shown, not insulation on both sides. Confirm the masonry, insulation material and finishes; only the stated insulation thickness is specified.';
    if (/^Cavity wall/.test(value)) return 'Generic preset; the diagram is a brick-and-masonry example. Confirm leaf materials, finishes and any insulation type / thickness.';
    if (/^System-built/.test(value)) return 'Generic preset; confirm the actual construction system, panel / frame materials, lining and any insulation. These vary between systems.';
    if (value === 'Modern insulated wall') return 'Generic preset; age alone does not identify the layers. Confirm the wall structure, position / thickness of insulation and finishes.';
    if (value === 'Park home wall') return 'Typical lightweight-wall example. Confirm the cladding, frame, lining and insulation type / thickness for this park home.';
    return 'Typical finish shown. The preset does not specify the wall thickness or finishes; confirm the actual construction.';
  }
  function description(value) {
    return variants(value).map(function (variant) {
      return '<span class="wall-picker-layers">' + escape((variant.label ? variant.label + ': ' : '') +
        'Outside → ' + variant.layers.map(function (layer) { return layer[1]; }).join(' → ') + ' → Inside') + '</span>';
    }).join('') + '<span class="wall-picker-assumption">' + escape(assumption(value)) + '</span>';
  }
  function diagram(value) {
    var views = variants(value);
    var rows = views[0].layers;
    function draw(parts, y, height) {
      var widths = parts.map(function (part) { return part[0] === 'plaster' ? 12 : 48; });
      var total = widths.reduce(function (sum, width) { return sum + width; }, 0);
      var scale = 180 / total;
      var x = 10;
      return parts.map(function (part, i) {
        var width = widths[i] * scale;
        var type = part[0];
        var output = '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" fill="' + colours[type] + '" stroke="#514b43" stroke-width="1"/>';
        if (type === 'brick' || type === 'block') {
          for (var row = 1; row < 4; row++) {
            var lineY = y + height * row / 4;
            output += '<path d="M' + x + ' ' + lineY + 'h' + width + 'm' + (-width * (row % 2 ? 0.5 : 0.25)) + ' 0v' + (-height / 4) + '" fill="none" stroke="#675950" stroke-width="1"/>';
          }
        } else if (type === 'insulation' || type === 'timber') {
          var zig = '';
          for (var j = 0; j <= 8; j++) zig += (j ? 'L' : 'M') + (x + width * (j % 2 ? 0.8 : 0.2)) + ' ' + (y + height * j / 8);
          output += '<path d="' + zig + '" fill="none" stroke="#7a613b" stroke-width="1.5"/>';
          if (type === 'timber') output += '<rect x="' + (x + width * 0.4) + '" y="' + y + '" width="' + (width * 0.2) + '" height="' + height + '" fill="#946c44"/>';
        } else if (type === 'stone' || type === 'cob') {
          output += '<path d="M' + x + ' ' + (y + height / 3) + 'l' + width * 0.4 + ' -4 ' + width * 0.6 + ' 8 M' + x + ' ' + (y + height * 0.7) + 'l' + width * 0.6 + ' -5 ' + width * 0.4 + ' 4" fill="none" stroke="#756856"/>';
        } else if (type === 'unknown') {
          output += '<text x="' + (x + width / 2) + '" y="' + (y + height / 2 + 5) + '" text-anchor="middle" fill="#444" font-size="15">?</text>';
        }
        x += width;
        return output;
      }).join('');
    }
    return '<svg viewBox="0 0 200 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<text x="10" y="12" fill="currentColor" font-size="10">Outside</text><text x="190" y="12" text-anchor="end" fill="currentColor" font-size="10">Inside</text>' +
      (views.length > 1 ? draw(rows, 19, 27) + draw(views[1].layers, 57, 27) + '<text x="100" y="98" text-anchor="middle" fill="currentColor" font-size="9">External OR internal insulation</text>' : draw(rows, 22, 65)) + '</svg>';
  }
  function close() {
    if (!openPicker) return;
    var state = openPicker;
    openPicker = null;
    state.list.hidden = true;
    state.button.setAttribute('aria-expanded', 'false');
    state.button.removeAttribute('aria-activedescendant');
  }
  function sync(state) {
    var value = state.select.value;
    if (state.value !== value) {
      state.value = value;
      // Catalogue/option labels are escaped before insertion; SVG markup uses
      // only fixed shapes and colours, never imported HTML or executable data.
      state.button.innerHTML = (value ? diagram(value) : '') + '<span>' + escape(value || 'Choose wall construction') + '</span><span class="wall-picker-chevron" aria-hidden="true">▾</span>';
      state.detail.innerHTML = value ? description(value) : '';
      state.detail.hidden = !value;
    }
    state.button.disabled = state.select.disabled;
    state.button.setAttribute('aria-label', state.label + ': ' + (value || 'Choose wall construction'));
    if (state.sourceNote) state.sourceNote.hidden = !/^Brick, (unfilled|filled) cavity, brick/.test(value);
  }
  function activate(state, index) {
    state.active = Math.max(0, Math.min(state.rows.length - 1, index));
    state.rows.forEach(function (row, i) {
      row.classList.toggle('is-active', i === state.active);
      row.setAttribute('aria-selected', String(row.dataset.value === state.select.value));
    });
    var row = state.rows[state.active];
    state.button.setAttribute('aria-activedescendant', row.id);
    row.scrollIntoView({ block: 'nearest' });
  }
  function open(state) {
    close(); sync(state);
    if (!state.rows.length) populate(state);
    state.rows.forEach(function (row) { row.classList.remove('is-active'); });
    // Position after the browser has scrolled the focused control into view.
    var rect = state.button.getBoundingClientRect();
    var width = Math.min(650, win.innerWidth - 16);
    var below = win.innerHeight - rect.bottom - 12;
    var above = rect.top - 12;
    var height = Math.min(440, Math.max(below, above), win.innerHeight - 24);
    state.list.style.width = width + 'px';
    state.list.style.maxHeight = Math.max(100, height) + 'px';
    state.list.style.left = Math.max(8, Math.min(rect.left, win.innerWidth - width - 8)) + 'px';
    state.list.style.top = (below >= Math.min(240, above) ? rect.bottom + 4 : Math.max(8, rect.top - height - 4)) + 'px';
    state.list.hidden = false;
    state.button.setAttribute('aria-expanded', 'true');
    openPicker = state;
    var selected = state.rows.findIndex(function (row) { return row.dataset.value === state.select.value; });
    activate(state, Math.max(0, selected));
  }
  function choose(state, index) {
    var value = state.rows[index].dataset.value;
    close();
    state.select.value = value;
    state.select.dispatchEvent(new Event('input', { bubbles: true }));
    state.select.dispatchEvent(new Event('change', { bubbles: true }));
    sync(state);
    state.button.focus({ preventScroll: true });
  }
  function install(select) {
    if (select._wallPicker) { sync(select._wallPicker); return; }
    var label = doc.querySelector('label[for="' + select.id + '"]');
    var button = doc.createElement('button');
    button.type = 'button'; button.id = select.id + '_picker'; button.className = 'wall-picker-button';
    button.setAttribute('role', 'combobox'); button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', label ? label.textContent : 'Wall construction');
    var list = doc.createElement('div');
    list.id = select.id + '_choices'; list.className = 'wall-picker-list'; list.hidden = true;
    list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', 'Wall construction cross-sections');
    button.setAttribute('aria-controls', list.id);
    var detail = doc.createElement('div');
    detail.id = select.id + '_build_up'; detail.className = 'wall-picker-build-up'; detail.hidden = true;
    button.setAttribute('aria-describedby', detail.id);
    var state = { select: select, button: button, list: list, rows: [], active: 0, value: null, search: '', lastKey: 0,
      label: label ? label.textContent : 'Wall construction', detail: detail,
      sourceNote: select.parentElement.querySelector(':scope > small') };
    if (state.sourceNote) state.sourceNote.classList.add('wall-picker-source-note');

    // List stays outside room details/overflow containers; native select stays
    // in place for getData/setData, printing, imports and existing event handlers.
    list._wallSelect = select;
    doc.body.appendChild(list); select.insertAdjacentElement('afterend', button);
    button.insertAdjacentElement('afterend', detail);
    select.classList.add('wall-picker-native'); select.tabIndex = -1; select.setAttribute('aria-hidden', 'true');
    if (label) label.htmlFor = button.id;
    select._wallPicker = state;
    button.addEventListener('click', function () { if (openPicker === state) close(); else open(state); });
    select.addEventListener('change', function () { sync(state); });
    button.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' || event.key === 'Tab') { close(); return; }
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        if (openPicker !== state) { open(state); return; }
        if (event.key === 'Enter' || event.key === ' ') choose(state, state.active);
        else activate(state, event.key === 'Home' ? 0 : event.key === 'End' ? state.rows.length - 1 : state.active + (event.key === 'ArrowUp' ? -1 : 1));
      } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        if (openPicker !== state) open(state);
        var now = Date.now(); state.search = now - state.lastKey > 700 ? event.key : state.search + event.key; state.lastKey = now;
        var match = state.rows.findIndex(function (row) { return row.dataset.value.toLowerCase().startsWith(state.search.toLowerCase()); });
        if (match >= 0) activate(state, match);
      }
    });
    button.addEventListener('blur', function (event) { if (!list.contains(event.relatedTarget)) close(); });
    sync(state);
  }
  function populate(state) {
    // Build the large illustrated list only on first opening, not for every
    // inactive room on every form rebuild. No catalogue values are changed.
    Array.from(state.select.options).forEach(function (option, index) {
      var row = doc.createElement('div'); row.id = state.list.id + '_' + index;
      row.className = 'wall-picker-option'; row.setAttribute('role', 'option');
      row.setAttribute('aria-label', option.value || 'No wall construction selected');
      row.dataset.value = option.value;
      // Fixed SVG markup and escaped option text only, never imported HTML.
      row.innerHTML = option.value ? diagram(option.value) + '<span><strong>' + escape(option.textContent) + '</strong><span id="' + row.id + '_description">' +
        description(option.value) + '</span></span>' : '<span>No wall construction selected</span>';
      if (option.value) row.setAttribute('aria-describedby', row.id + '_description');
      row.addEventListener('pointerdown', function (event) { event.preventDefault(); });
      row.addEventListener('click', function () { choose(state, index); });
      state.rows.push(row); state.list.appendChild(row);
    });
    var note = doc.createElement('p'); note.className = 'wall-picker-note';
    note.textContent = 'Illustrative cross-sections, not to scale. Generic presets show typical layers only. Confirm the actual construction; diagrams do not change U-values.';
    state.list.appendChild(note);
  }
  doc.addEventListener('pointerdown', function (event) {
    if (openPicker && !openPicker.button.contains(event.target) && !openPicker.list.contains(event.target)) close();
  });
  win.addEventListener('resize', close);
  doc.addEventListener('scroll', function (event) {
    if (openPicker && !openPicker.list.contains(event.target)) close();
  }, true);
  // Close detached controls when a survey rebuild replaces the whole room DOM.
  win.WallPicker = { refresh: function () {
    if (openPicker && !openPicker.select.isConnected) close();
    doc.querySelectorAll('.wall-picker-list').forEach(function (list) {
      if (doc.getElementById(list.id.replace(/_choices$/, '')) !== list._wallSelect) list.remove();
    });
    doc.querySelectorAll('#hl_default_wall, select[id^="hl_"][id$="_wall_type"]:not([id*="_internal_"])').forEach(install);
  } };
})(window);
