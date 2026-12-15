(function () {
  var root = document.getElementById('incident-browser');
  if (!root) return;
  document.documentElement.classList.add('js-map');
  var svg = document.getElementById('incident-map');
  var live = document.getElementById('filter-live');
  var search = document.getElementById('incident-search');
  var result = document.getElementById('result-line');
  var summary = document.getElementById('region-summary');

  function params() {
    return new URLSearchParams(location.search);
  }

  function hashRegion() {
    var hash = (location.hash || '').replace('#', '');
    return hash.indexOf('region-') === 0 ? hash.slice('region-'.length) : '';
  }

  function categoryValue() {
    var checked = root.querySelector('input[name="category"]:checked');
    return checked ? checked.id.replace(/^cat-/, '') : 'all';
  }

  function queryValue() {
    return search ? search.value.trim() : '';
  }

  function token(value, fallback) {
    var text = String(value == null ? '' : value).toLowerCase();
    return /^[a-z0-9-]{1,48}$/.test(text) ? text : fallback;
  }

  function buildUrl(region, category, q, zoom) {
    var slug = token(region, 'au');
    var cat = token(category, 'all');
    var parts = ['region=' + encodeURIComponent(slug)];
    if (cat !== 'all') parts.push('category=' + encodeURIComponent(cat));
    if (q) parts.push('q=' + encodeURIComponent(String(q).slice(0, 80)));
    var hash = zoom || slug !== 'au' ? '#region-' + encodeURIComponent(slug) : '';
    return location.pathname + '?' + parts.join('&') + hash;
  }

  function rowHidden(row) {
    return row.classList.contains('search-miss') || row.classList.contains('region-miss') || row.classList.contains('cat-miss');
  }

  function visibleRows() {
    var rows = root.querySelectorAll('.feed-row');
    var count = 0;
    for (var i = 0; i < rows.length; i += 1) if (!rowHidden(rows[i])) count += 1;
    return count;
  }

  function matchesFilter(row, filter) {
    if (!filter || filter === 'all') return true;
    var split = filter.split(':');
    var kind = split[0];
    var value = split[1] || '';
    if (kind === 'country') return (row.getAttribute('data-country') || '').toLowerCase() === value.toLowerCase();
    if (kind === 'continent') return (row.getAttribute('data-continent') || '') === value;
    if (kind === 'city') return (row.getAttribute('data-city') || '') === value;
    return true;
  }

  function radiusFor(count) {
    var t = Math.min(1, Math.log(count + 1) / Math.log(28));
    return 12 + t * 16;
  }

  function groupOn(name, view) {
    if (view === 'hk') return name.indexOf('bubbles-hk') !== -1;
    if (view === 'au') return name.indexOf('bubbles-city') !== -1;
    return name.indexOf('bubbles-country') !== -1;
  }

  function scaleBubbles(view) {
    if (!svg || !svg.clientWidth) return;
    var vb = svg.viewBox.baseVal;
    if (!vb.width) return;
    var unit = svg.clientWidth / vb.width;
    var pad = 6 / unit;
    var groups = svg.querySelectorAll('g');
    var labels = [];
    for (var g = 0; g < groups.length; g += 1) {
      var visible = groupOn(groups[g].getAttribute('class') || '', view);
      var links = groups[g].querySelectorAll('a[data-bubble]');
      for (var i = 0; i < links.length; i += 1) {
        var link = links[i];
        var show = visible && (view === 'world' || view === 'au' || link.getAttribute('data-map-view') === view);
        link.toggleAttribute('hidden', !show);
        if (!show) continue;
        var count = Number(link.getAttribute('data-count') || '1');
        var r = radiusFor(count) / unit;
        var font = 13 / unit;
        var dot = link.querySelector('.bubble');
        var hit = link.querySelector('.bubble-hit');
        var num = link.querySelector('.bubble-count');
        var label = link.querySelector('.bubble-label');
        if (dot) dot.setAttribute('r', String(r));
        if (hit) hit.setAttribute('r', String(Math.max(r, 16 / unit)));
        if (num) num.setAttribute('font-size', String(font));
        if (label) {
          var cx = Number(dot.getAttribute('cx'));
          var cy = Number(dot.getAttribute('cy'));
          label.setAttribute('x', String(cx + r + 4 / unit));
          label.setAttribute('y', String(cy));
          label.setAttribute('font-size', String(font));
          label.removeAttribute('hidden');
          if (visible) labels.push({ el: label, count: count, x: cx + r + 4 / unit, y: cy, w: font * label.textContent.length * 0.55, h: font });
        }
      }
    }
    labels.sort(function (a, b) { return b.count - a.count; });
    var kept = [];
    for (var n = 0; n < labels.length; n += 1) {
      var item = labels[n];
      var outside = item.x < vb.x + pad || item.y - item.h < vb.y + pad || item.x + item.w > vb.x + vb.width - pad || item.y + item.h * 0.3 > vb.y + vb.height - pad;
      var hitLabel = false;
      for (var k = 0; k < kept.length; k += 1) {
        var other = kept[k];
        if (item.x < other.x + other.w && other.x < item.x + item.w && item.y - item.h < other.y + other.h * 0.3 && other.y - other.h < item.y + item.h * 0.3) {
          hitLabel = true;
        }
      }
      if (outside || hitLabel) item.el.setAttribute('hidden', '');
      else kept.push(item);
    }
  }

  var drawnView = '';

  function apply(announce) {
    var slug = hashRegion();
    var explicit = Boolean(slug);
    if (slug && !root.querySelector('[data-region="' + slug + '"]')) slug = '';
    var active = slug || 'au';
    var chip = root.querySelector('.region-menu [data-region="' + active + '"]');
    var view = chip ? chip.getAttribute('data-map-view') || 'au' : 'au';
    if (active === 'all') view = 'world';
    if (svg) {
      var box = svg.getAttribute('data-view-' + view);
      if (box) svg.setAttribute('viewBox', box);
      svg.setAttribute('data-view', view);
      if (view !== drawnView && svg.clientWidth) {
        scaleBubbles(view);
        drawnView = view;
      }
    }
    var links = root.querySelectorAll('[data-region]');
    for (var i = 0; i < links.length; i += 1) {
      if (links[i].getAttribute('data-region') === active) links[i].setAttribute('aria-current', 'true');
      else links[i].removeAttribute('aria-current');
    }
    if (summary && chip) summary.textContent = chip.textContent.replace(/\s+/g, ' ').trim();
    var needle = queryValue().toLowerCase();
    var filter = chip ? chip.getAttribute('data-filter') : 'country:AU';
    var category = categoryValue();
    var rows = root.querySelectorAll('.feed-row');
    for (var r = 0; r < rows.length; r += 1) {
      var hay = rows[r].getAttribute('data-search') || '';
      rows[r].classList.toggle('search-miss', Boolean(needle) && hay.indexOf(needle) === -1);
      rows[r].classList.toggle('region-miss', !matchesFilter(rows[r], filter));
      rows[r].classList.toggle('cat-miss', category !== 'all' && rows[r].getAttribute('data-category') !== category);
    }
    var groups = root.querySelectorAll('.year-block, .month-block, .day-block');
    for (var h = 0; h < groups.length; h += 1) {
      var groupRows = groups[h].querySelectorAll('.feed-row');
      var any = false;
      for (var n = 0; n < groupRows.length; n += 1) if (!rowHidden(groupRows[n])) any = true;
      groups[h].classList.toggle('group-empty', !any);
    }
    var jumps = root.querySelectorAll('[data-month-jump]');
    for (var m = 0; m < jumps.length; m += 1) {
      var month = document.getElementById('month-' + jumps[m].getAttribute('data-month-jump'));
      jumps[m].hidden = !month || month.classList.contains('group-empty');
    }
    var count = visibleRows();
    var empty = document.getElementById('empty-filter');
    if (empty) empty.classList.toggle('is-shown', count === 0);
    var canvas = svg ? svg.parentNode : null;
    if (canvas && canvas.classList && svg && svg.clientWidth && drawnView === view) canvas.classList.add('is-ready');
    else if (svg && !svg.clientWidth) requestAnimationFrame(function () { apply(false); });
    if (result) {
      var place = chip ? chip.getAttribute('data-name') || 'Australia' : 'Australia';
      var categoryName = 'All';
      var categoryInput = root.querySelector('#cat-' + category);
      if (categoryInput && category !== 'all') {
        var categoryLabel = root.querySelector('label[for="cat-' + category + '"]');
        categoryName = categoryLabel ? categoryLabel.textContent.replace(/\s+/g, ' ').trim().replace(/\s+\d+$/, '') : category;
      }
      var template = category === 'all' ? result.getAttribute('data-plain') : result.getAttribute('data-with');
      var text = (template || '')
        .replace('{place}', place)
        .replace('{category}', categoryName)
        .replace('{n}', String(count))
        .replace('{total}', result.getAttribute('data-total') || '0');
      var showing = result.querySelector('.showing');
      if (showing) showing.hidden = true;
      var readout = result.querySelector('.result-text');
      if (!readout) {
        readout = document.createElement('span');
        readout.className = 'result-text';
        result.insertBefore(readout, result.firstChild);
      }
      readout.textContent = text;
    }
    if (announce && live) {
      var liveTemplate = count === 1 ? live.getAttribute('data-one') : live.getAttribute('data-many');
      live.textContent = (liveTemplate || '').replace('{n}', String(count));
    }
  }

  function go(region, zoom) {
    location.href = buildUrl(region, categoryValue(), queryValue(), zoom);
  }

  root.addEventListener('click', function (event) {
    var link = event.target.closest('a[data-region]');
    if (!link || !root.contains(link)) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button === 1) return;
    event.preventDefault();
    var picker = root.querySelector('.region-picker');
    if (picker) picker.open = false;
    go(link.getAttribute('data-region'), true);
  });

  root.addEventListener('change', function (event) {
    var target = event.target;
    if (!target || target.name !== 'category') {
      apply(true);
      return;
    }
    var region = token(hashRegion() || params().get('region'), 'au');
    var zoom = Boolean(hashRegion());
    history.replaceState(null, '', buildUrl(region, categoryValue(), queryValue(), zoom));
    apply(true);
  });

  if (search) {
    search.addEventListener('input', function () {
      var region = token(hashRegion() || params().get('region'), 'au');
      history.replaceState(null, '', buildUrl(region, categoryValue(), queryValue(), Boolean(hashRegion())));
      apply(true);
    });
  }

  window.addEventListener('hashchange', function () {
    apply(true);
  });

  var initial = params();
  var region = token(initial.get('region'), '');
  if (region && region !== 'au' && location.hash !== '#region-' + region) {
    location.replace(buildUrl(region, initial.get('category') || 'all', initial.get('q') || '', true));
    return;
  }
  var category = initial.get('category');
  if (category && category !== 'all') {
    var radio = document.getElementById('cat-' + category);
    if (radio) radio.checked = true;
  }
  if (search && initial.get('q')) search.value = initial.get('q');
  apply(false);
})();
