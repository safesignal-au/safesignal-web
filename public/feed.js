(function () {
  var root = document.getElementById('incident-browser');
  if (!root) return;
  document.documentElement.classList.add('js-map');
  var svg = document.getElementById('incident-map');
  var live = document.getElementById('filter-live');

  function visibleRows() {
    var rows = root.querySelectorAll('.feed-row');
    var count = 0;
    for (var i = 0; i < rows.length; i += 1) {
      if (window.getComputedStyle(rows[i]).display !== 'none') count += 1;
    }
    return count;
  }

  function apply(announce) {
    var id = (location.hash || '#filter-all').replace('#', '');
    if (id.indexOf('cat-') === 0) {
      var choice = document.getElementById(id);
      if (choice && choice.type === 'radio') choice.checked = true;
      id = 'filter-all';
    }
    if (!root.querySelector('[data-place-id="' + id + '"]')) id = 'filter-all';
    var chip = root.querySelector('[data-place-id="' + id + '"]');
    var view = chip ? chip.getAttribute('data-map-view') || 'au' : 'au';
    if (svg) {
      var box = svg.getAttribute('data-view-' + view);
      if (box) svg.setAttribute('viewBox', box);
      svg.setAttribute('data-view', view);
    }
    var chips = root.querySelectorAll('[data-place-id]');
    for (var i = 0; i < chips.length; i += 1) {
      if (chips[i].getAttribute('data-place-id') === id) chips[i].setAttribute('aria-current', 'true');
      else chips[i].removeAttribute('aria-current');
    }
    var bubbles = root.querySelectorAll('a[data-bubble]');
    for (var j = 0; j < bubbles.length; j += 1) {
      if ((bubbles[j].getAttribute('href') || '') === '#' + id) bubbles[j].setAttribute('aria-current', 'true');
      else bubbles[j].removeAttribute('aria-current');
    }
    var groups = root.querySelectorAll('.year-block, .month-block, .day-block');
    for (var g = 0; g < groups.length; g += 1) groups[g].classList.remove('group-empty');
    root.getBoundingClientRect();
    for (var h = 0; h < groups.length; h += 1) {
      var rows = groups[h].querySelectorAll('.feed-row');
      var any = false;
      for (var r = 0; r < rows.length; r += 1) {
        if (window.getComputedStyle(rows[r]).display !== 'none') any = true;
      }
      if (!any) groups[h].classList.add('group-empty');
    }
    if (announce && live) {
      var count = visibleRows();
      var template = count === 1 ? live.getAttribute('data-one') : live.getAttribute('data-many');
      live.textContent = (template || '').replace('{n}', String(count));
    }
  }

  window.addEventListener('hashchange', function () {
    apply(true);
  });
  root.addEventListener('change', function () {
    apply(true);
  });
  apply(false);
})();
