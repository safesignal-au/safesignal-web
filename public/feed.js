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

  function visibleRows() {
    var rows = root.querySelectorAll('.feed-row');
    var count = 0;
    for (var i = 0; i < rows.length; i += 1) {
      if (!rows[i].classList.contains('search-miss') && window.getComputedStyle(rows[i]).display !== 'none') count += 1;
    }
    return count;
  }

  function apply(announce) {
    var slug = hashRegion();
    var explicit = Boolean(slug);
    if (slug && !root.querySelector('[data-region="' + slug + '"]')) slug = '';
    var active = slug || 'au';
    var chip = root.querySelector('.region-menu [data-region="' + active + '"]');
    var view = explicit && chip ? chip.getAttribute('data-map-view') || 'world' : 'world';
    if (!explicit && active === 'au') view = 'world';
    if (svg) {
      var box = svg.getAttribute('data-view-' + view);
      if (box) svg.setAttribute('viewBox', box);
      svg.setAttribute('data-view', view);
    }
    var links = root.querySelectorAll('[data-region]');
    for (var i = 0; i < links.length; i += 1) {
      if (links[i].getAttribute('data-region') === active) links[i].setAttribute('aria-current', 'true');
      else links[i].removeAttribute('aria-current');
    }
    if (summary && chip) summary.textContent = chip.textContent.replace(/\s+/g, ' ').trim();
    var needle = queryValue().toLowerCase();
    var rows = root.querySelectorAll('.feed-row');
    for (var r = 0; r < rows.length; r += 1) {
      var hay = rows[r].getAttribute('data-search') || '';
      if (needle && hay.indexOf(needle) === -1) rows[r].classList.add('search-miss');
      else rows[r].classList.remove('search-miss');
    }
    var groups = root.querySelectorAll('.year-block, .month-block, .day-block');
    for (var g = 0; g < groups.length; g += 1) groups[g].classList.remove('group-empty');
    root.getBoundingClientRect();
    for (var h = 0; h < groups.length; h += 1) {
      var groupRows = groups[h].querySelectorAll('.feed-row');
      var any = false;
      for (var n = 0; n < groupRows.length; n += 1) {
        if (!groupRows[n].classList.contains('search-miss') && window.getComputedStyle(groupRows[n]).display !== 'none') any = true;
      }
      if (!any) groups[h].classList.add('group-empty');
    }
    var jumps = root.querySelectorAll('[data-month-jump]');
    for (var m = 0; m < jumps.length; m += 1) {
      var month = document.getElementById('month-' + jumps[m].getAttribute('data-month-jump'));
      jumps[m].hidden = !month || month.classList.contains('group-empty') || window.getComputedStyle(month).display === 'none';
    }
    var count = visibleRows();
    var empty = document.getElementById('empty-filter');
    if (empty) empty.classList.toggle('is-shown', count === 0);
    if (result) {
      var place = chip ? chip.getAttribute('data-name') || 'Australia' : 'Australia';
      var category = categoryValue();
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
