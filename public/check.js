(function () {
  var app = document.getElementById('check-app');
  var holder = document.getElementById('check-data');
  if (!app || !holder) return;
  var raw = (holder.content && holder.content.textContent) || holder.textContent || '{"orgs":[]}';
  var data = JSON.parse(raw);
  var orgs = data.orgs || [];
  var byId = {};
  for (var i = 0; i < orgs.length; i += 1) byId[orgs[i].id] = orgs[i];
  var list = document.getElementById('check-list');
  var results = document.getElementById('check-results');
  var search = document.getElementById('check-search');
  var clear = document.getElementById('check-clear');
  var noMatch = document.getElementById('check-no-match');
  var key = 'safesignal-check';
  var selected = {};
  var rank = { high: 3, medium: 2, low: 1, unknown: 0 };

  try {
    var saved = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(saved)) {
      for (var s = 0; s < saved.length; s += 1) {
        var savedId = saved[s];
        if (typeof savedId === 'string' && /^[a-z0-9-]{1,80}$/.test(savedId) && byId[savedId]) selected[savedId] = true;
      }
    }
  } catch (error) {
    selected = {};
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function pageLang() {
    if (document.documentElement.lang === 'zh-Hant') return 'zh-hant';
    return 'en';
  }

  function alertPath(slug) {
    var text = String(slug == null ? '' : slug).replace(/[^a-z0-9-]/g, '');
    if (!/^[a-z0-9-]{1,80}$/.test(text)) return '';
    return '/' + pageLang() + '/alerts/' + text + '/';
  }

  function protectPath(id) {
    var lang = pageLang();
    if (id === 'credit') return '/' + lang + '/protect/after/';
    if (id === 'password') return '/' + lang + '/protect/before/';
    if (id === 'calls' || id === 'health' || id === 'unknown') return '/' + lang + '/protect/during/';
    return '';
  }

  function riskClass(level) {
    if (level === 'high') return 'chip risk-high';
    if (level === 'medium') return 'chip risk-medium';
    if (level === 'low') return 'chip risk-low';
    return 'chip risk-unknown';
  }

  function remember() {
    var ids = Object.keys(selected);
    try {
      if (ids.length) localStorage.setItem(key, JSON.stringify(ids));
      else localStorage.removeItem(key);
    } catch (error) {
      /* the ticks still apply for this page */
    }
  }

  function worse(a, b) {
    return (rank[a] || 0) >= (rank[b] || 0) ? a : b;
  }

  function orgRisk(org) {
    var level = 'unknown';
    for (var i = 0; i < org.incidents.length; i += 1) level = worse(level, org.incidents[i].risk);
    return level;
  }

  function renderList() {
    list.textContent = '';
    for (var i = 0; i < orgs.length; i += 1) {
      var org = orgs[i];
      var label = el('label', 'check-row');
      label.setAttribute('data-search', org.search);
      var box = document.createElement('input');
      box.type = 'checkbox';
      box.value = org.id;
      box.checked = Boolean(selected[org.id]);
      var name = el('span', 'check-name', org.name);
      var count = el('span', 'dim', String(org.incidents.length));
      label.appendChild(box);
      label.appendChild(name);
      label.appendChild(count);
      list.appendChild(label);
    }
  }

  function applySearch() {
    var needle = search ? search.value.trim().toLowerCase() : '';
    var rows = list.querySelectorAll('.check-row');
    var shown = 0;
    for (var i = 0; i < rows.length; i += 1) {
      var hay = rows[i].getAttribute('data-search') || '';
      var miss = Boolean(needle) && hay.indexOf(needle) === -1;
      if (rows[i].classList.contains('check-miss') !== miss) rows[i].classList.toggle('check-miss', miss);
      if (!miss) shown += 1;
    }
    if (noMatch) noMatch.hidden = shown !== 0;
  }

  function renderResults() {
    results.textContent = '';
    var ids = Object.keys(selected);
    if (!ids.length) {
      results.appendChild(el('p', 'notice', data.copy.empty));
      return;
    }
    var types = {};
    ids.sort(function (a, b) {
      return byId[a].name.localeCompare(byId[b].name);
    });
    for (var i = 0; i < ids.length; i += 1) {
      var org = byId[ids[i]];
      var level = orgRisk(org);
      var card = el('article', 'card check-result');
      var head = el('div', 'check-head');
      head.appendChild(el('h2', '', org.name));
      head.appendChild(el('span', riskClass(level), data.copy.risk[level]));
      card.appendChild(head);
      card.appendChild(el('p', '', data.copy.riskBody[level]));
      card.appendChild(el('h3', '', data.copy.incidents));
      var incidents = el('ul', 'check-incidents');
      for (var n = 0; n < org.incidents.length; n += 1) {
        var item = org.incidents[n];
        for (var t = 0; t < item.types.length; t += 1) types[item.types[t]] = true;
        var li = document.createElement('li');
        var path = alertPath(item.slug);
        var label = item.dateLabel + ' — ' + (item.title || data.copy.read);
        if (path) {
          var link = document.createElement('a');
          link.href = path;
          link.textContent = label;
          li.appendChild(link);
        } else {
          li.appendChild(el('span', '', label));
        }
        var meta = el('p', 'dim', item.tagLabel + ' · ' + data.copy.exposed + ': ' + item.typeLabels.join(', '));
        li.appendChild(meta);
        incidents.appendChild(li);
      }
      card.appendChild(incidents);
      results.appendChild(card);
    }
    var steps = data.steps.filter(function (step) {
      return step.types.some(function (type) { return types[type]; });
    });
    var specific = steps.filter(function (step) { return step.id !== 'unknown'; });
    if (specific.length) steps = specific;
    if (steps.length) {
      var block = el('section', 'card');
      block.appendChild(el('h2', '', data.copy.steps));
      var list = el('ul', 'check-steps');
      for (var s = 0; s < steps.length; s += 1) {
        var step = steps[s];
        var path = protectPath(step.id);
        if (!path) continue;
        var item = document.createElement('li');
        var anchor = document.createElement('a');
        anchor.href = path;
        anchor.textContent = step.title;
        item.appendChild(anchor);
        item.appendChild(el('p', '', step.body));
        list.appendChild(item);
      }
      block.appendChild(list);
      results.appendChild(block);
    }
  }

  renderList();
  renderResults();
  var searchTimer = 0;
  if (search) {
    search.addEventListener('input', function () {
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        searchTimer = 0;
        applySearch();
      }, 200);
    });
  }
  list.addEventListener('change', function (event) {
    var box = event.target;
    if (!box || box.type !== 'checkbox') return;
    var id = box.value;
    if (!/^[a-z0-9-]{1,80}$/.test(id) || !byId[id]) return;
    if (box.checked) selected[id] = true;
    else delete selected[id];
    remember();
    renderResults();
  });
  if (clear) {
    clear.addEventListener('click', function () {
      selected = {};
      remember();
      var boxes = list.querySelectorAll('input');
      for (var i = 0; i < boxes.length; i += 1) boxes[i].checked = false;
      renderResults();
    });
  }
})();
