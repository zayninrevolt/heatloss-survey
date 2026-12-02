/* Progressive visual picker: the existing select remains the only survey value. */
(function (win) {
  'use strict';
  var doc = win.document;
  var openPicker = null;
  var colours = { stone: '#b7ad9c', brick: '#c97d60', insulation: '#f1d46a', air: '#e7f1f4', block: '#b9c2c4', plaster: '#eee5d8', timber: '#c49b68', panel: '#a8b9c8', cob: '#b99e6f', unknown: '#ccd0d5' };
  // Generic construction presets do not specify every leaf or finish. Their
  // diagrams are deliberately labelled as illustrations, never survey evidence.
  var sections = {
    'Solid stone, uninsulated': [['stone', 'Stone'], ['plaster', 'Finish']],
    'Solid brick, uninsulated': [['brick', 'Solid brick'], ['plaster', 'Finish']],
    'Solid wall with 50mm internal or external insulation': [['unknown', 'Solid wall'], ['insulation', '50mm insulation']],
    'Solid wall with 100mm internal or external insulation': [['unknown', 'Solid wall'], ['insulation', '100mm insulation']],
    'Cavity wall, uninsulated': [['brick', 'Outer leaf'], ['air', 'Unfilled cavity'], ['block', 'Inner leaf']],
    'Brick, unfilled cavity, brick + plaster': [['brick', '115mm brick'], ['air', 'Unfilled cavity'], ['brick', '115mm brick'], ['plaster', '13mm plaster']],
    'Brick, filled cavity, brick + plaster (50mm mineral wool)': [['brick', '115mm brick'], ['insulation', '50mm mineral wool'], ['brick', '115mm brick'], ['plaster', '13mm plaster']],
    'Brick, open cavity, 100mm aerated block + 13mm plaster': [['brick', 'Brick'], ['air', 'Open cavity'], ['block', '100mm aerated block'], ['plaster', '13mm plaster']],
    'Brick, open cavity, 125mm aerated block + 13mm plaster': [['brick', 'Brick'], ['air', 'Open cavity'], ['block', '125mm aerated block'], ['plaster', '13mm plaster']],
    'Cavity wall, insulated': [['brick', 'Outer leaf'], ['insulation', 'Insulated cavity'], ['block', 'Inner leaf']],
    'Modern insulated wall': [['panel', 'Outer finish'], ['insulation', 'Insulation'], ['unknown', 'Wall structure'], ['plaster', 'Inner finish']],
    'Timber frame, insulated': [['panel', 'Cladding / outer leaf'], ['air', 'Cavity'], ['timber', 'Insulated timber frame'], ['plaster', 'Inner lining']],
    'System-built wall, uninsulated': [['panel', 'System outer panel'], ['unknown', 'System structure'], ['plaster', 'Inner finish']],
    'System-built wall, insulated': [['panel', 'System outer panel'], ['insulation', 'Insulation'], ['unknown', 'System structure'], ['plaster', 'Inner finish']],
    'Cob wall, uninsulated': [['cob', 'Cob'], ['plaster', 'Finish']],
    'Park home wall': [['panel', 'Outer skin'], ['timber', 'Insulated frame'], ['plaster', 'Inner lining']]
  };
  function escape(text) {
    return String(text).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function layers(value) { return sections[value] || [['unknown', 'Build-up not specified']]; }
  function diagram(value) {
    var rows = layers(value);
    var alternatives = /internal or external insulation/.test(value);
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
      (alternatives ? draw(rows.slice().reverse(), 19, 27) + draw(rows, 57, 27) + '<text x="100" y="98" text-anchor="middle" fill="currentColor" font-size="9">External OR internal insulation</text>' : draw(rows, 22, 65)) + '</svg>';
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
    }
    state.button.disabled = state.select.disabled;
    state.button.setAttribute('aria-label', state.label + ': ' + (value || 'Choose wall construction'));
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
    var state = { select: select, button: button, list: list, rows: [], active: 0, value: null, search: '', lastKey: 0,
      label: label ? label.textContent : 'Wall construction' };

    // List stays outside room details/overflow containers; native select stays
    // in place for getData/setData, printing, imports and existing event handlers.
    list._wallSelect = select;
    doc.body.appendChild(list); select.insertAdjacentElement('afterend', button);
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
      row.innerHTML = option.value ? diagram(option.value) + '<span><strong>' + escape(option.textContent) + '</strong><span class="wall-picker-layers">' +
        escape(layers(option.value).map(function (layer) { return layer[1]; }).join(' → ')) + '</span></span>' : '<span>No wall construction selected</span>';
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
