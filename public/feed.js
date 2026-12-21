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

  function canonicalRegion(slug) {
    if (slug === 'hong-kong') return 'hk';
    if (slug === 'singapore') return 'sg';
    return slug;
  }

  function hashRegion() {
    var hash = (location.hash || '').replace('#', '');
    return hash.indexOf('region-') === 0 ? canonicalRegion(hash.slice('region-'.length)) : '';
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
    var slug = token(region, 'all');
    var cat = token(category, 'all');
    var parts = ['region=' + encodeURIComponent(slug)];
    if (cat !== 'all') parts.push('category=' + encodeURIComponent(cat));
    if (q) parts.push('q=' + encodeURIComponent(String(q).slice(0, 80)));
    var hash = zoom || slug !== 'au' ? '#region-' + encodeURIComponent(slug) : '';
    return location.pathname + '?' + parts.join('&') + hash;
  }

  function dtypeFilter() {
    var checked = root.querySelector('input[name="dtype"]:checked');
    if (!checked || checked.id === 'type-any') return '';
    return checked.id.replace(/^type-/, '');
  }

  function archiveYear() {
    var checked = root.querySelector('input[name="year"]:checked');
    if (!checked || checked.id === 'year-all') return '';
    return checked.id.replace(/^year-/, '');
  }

  function activeSlug() {
    var slug = hashRegion();
    if (slug && !root.querySelector('.region-menu [data-region="' + slug + '"]')) slug = '';
    return slug || 'all';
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

  function radiusFor(count, narrow) {
    var t = Math.min(1, Math.log(count + 1) / Math.log(28));
    return narrow ? 5.2 + t * 3.4 : 12 + t * 16;
  }

  function groupOn(name, view) {
    if (view === 'hk') return name.indexOf('bubbles-hk') !== -1;
    if (view === 'au') return name.indexOf('bubbles-city') !== -1;
    return name.indexOf('bubbles-country') !== -1;
  }

  function textWidth(text, font) {
    var width = 0;
    for (var i = 0; i < text.length; i += 1) width += text.charCodeAt(i) > 255 ? font : font * 0.56;
    return width;
  }

  function boxesHit(a, b) {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  }

  function circleHitsBox(cx, cy, r, box) {
    var x = Math.max(box.x, Math.min(cx, box.x + box.w));
    var y = Math.max(box.y, Math.min(cy, box.y + box.h));
    return (x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r;
  }

  function circlesHit(a, b, gap) {
    var dx = a.x - b.x;
    var dy = a.y - b.y;
    var need = a.r + b.r + gap;
    return dx * dx + dy * dy < need * need;
  }

  function scaleBubbles(view) {
    if (!svg || !svg.clientWidth) return;
    var vb = svg.viewBox.baseVal;
    if (!vb.width) return;
    var narrow = svg.clientWidth < 900;
    var unit = svg.clientWidth / vb.width;
    var fontPx = narrow ? 10 : 13;
    var font = fontPx / unit;
    var gap = (narrow ? 6.5 : 4) / unit;
    var pad = 6 / unit;
    var ns = 'http://www.w3.org/2000/svg';
    var groups = svg.querySelectorAll('g');
    var shown = [];
    for (var g = 0; g < groups.length; g += 1) {
      var active = groupOn(groups[g].getAttribute('class') || '', view);
      var links = groups[g].querySelectorAll('a[data-bubble]');
      for (var i = 0; i < links.length; i += 1) {
        var link = links[i];
        var dot = link.querySelector('.bubble');
        var hit = link.querySelector('.bubble-hit');
        var num = link.querySelector('.bubble-count');
        var label = link.querySelector('.bubble-label');
        if (!dot) continue;
        if (!dot.hasAttribute('data-home-x')) {
          dot.setAttribute('data-home-x', dot.getAttribute('cx'));
          dot.setAttribute('data-home-y', dot.getAttribute('cy'));
        }
        if (label && !label.hasAttribute('data-full-label')) {
          label.setAttribute('data-full-label', label.textContent || '');
        }
        var homeX = Number(dot.getAttribute('data-home-x'));
        var homeY = Number(dot.getAttribute('data-home-y'));
        var count = Number(link.getAttribute('data-count') || '1');
        var r = radiusFor(count, narrow) / unit;
        var inView = homeX + r > vb.x && homeX - r < vb.x + vb.width && homeY + r > vb.y && homeY - r < vb.y + vb.height;
        if (!active || !inView) {
          link.setAttribute('data-off', '');
          continue;
        }
        link.removeAttribute('data-off');
        dot.setAttribute('r', String(r));
        if (hit) hit.setAttribute('r', String(r));
        if (num) num.setAttribute('font-size', String(Math.min(font, r * 0.72)));
        if (label) label.removeAttribute('hidden');
        shown.push({
          link: link,
          dot: dot,
          hit: hit,
          num: num,
          label: label,
          text: label ? label.getAttribute('data-full-label') || label.textContent || '' : '',
          homeX: homeX,
          homeY: homeY,
          x: homeX,
          y: homeY,
          r: r,
          count: count,
        });
      }
    }
    shown.sort(function (a, b) { return b.count - a.count; });
    var anchored = [];
    var angles = [0, 180, 90, 270, 45, 135, 225, 315, 20, 70, 110, 160, 200, 250, 290, 340];
    for (var n = 0; n < shown.length; n += 1) {
      var bubble = shown[n];
      var clear = true;
      for (var a = 0; a < anchored.length; a += 1) if (circlesHit(bubble, anchored[a], gap)) clear = false;
      if (!clear) {
        var found = false;
        for (var ring = 1; ring <= (narrow ? 10 : 7) && !found; ring += 1) {
          for (var d = 0; d < angles.length; d += 1) {
            var theta = angles[d] * Math.PI / 180;
            var dist = (bubble.r * 2 + gap) * ring;
            var trial = { x: bubble.homeX + Math.cos(theta) * dist, y: bubble.homeY + Math.sin(theta) * dist, r: bubble.r };
            if (trial.x - trial.r < vb.x + pad || trial.x + trial.r > vb.x + vb.width - pad) continue;
            if (trial.y - trial.r < vb.y + pad || trial.y + trial.r > vb.y + vb.height - pad) continue;
            var blocked = false;
            for (var b = 0; b < anchored.length; b += 1) if (circlesHit(trial, anchored[b], gap)) blocked = true;
            if (!blocked) {
              bubble.x = trial.x;
              bubble.y = trial.y;
              found = true;
              break;
            }
          }
        }
        if (!found) {
          bubble.link.setAttribute('data-off', '');
          if (bubble.label) bubble.label.setAttribute('hidden', '');
          bubble.skip = true;
          continue;
        }
      }
      anchored.push(bubble);
      bubble.dot.setAttribute('cx', String(bubble.x));
      bubble.dot.setAttribute('cy', String(bubble.y));
      if (bubble.hit) {
        bubble.hit.setAttribute('cx', String(bubble.x));
        bubble.hit.setAttribute('cy', String(bubble.y));
      }
      if (bubble.num) {
        bubble.num.setAttribute('x', String(bubble.x));
        bubble.num.setAttribute('y', String(bubble.y));
      }
      var leader = bubble.link.querySelector('.bubble-leader');
      var moved = Math.hypot(bubble.x - bubble.homeX, bubble.y - bubble.homeY) > gap;
      if (moved) {
        if (!leader) {
          leader = document.createElementNS(ns, 'line');
          leader.setAttribute('class', 'bubble-leader');
          leader.setAttribute('fill', 'none');
          leader.setAttribute('stroke', '#cffafe');
          leader.setAttribute('stroke-width', '1');
          leader.setAttribute('vector-effect', 'non-scaling-stroke');
          bubble.link.insertBefore(leader, bubble.link.firstChild);
        }
        leader.setAttribute('x1', String(bubble.homeX));
        leader.setAttribute('y1', String(bubble.homeY));
        leader.setAttribute('x2', String(bubble.x));
        leader.setAttribute('y2', String(bubble.y));
        leader.removeAttribute('display');
      } else if (leader) leader.setAttribute('display', 'none');
    }
    var placed = [];
    var labelOrder = shown.slice().sort(function (a, b) { return a.count - b.count; });
    for (var q = 0; q < labelOrder.length; q += 1) {
      var item = labelOrder[q];
      if (item.skip || !item.label) continue;
      item.label.textContent = item.text;
      item.label.setAttribute('font-size', String(font));
      item.label.setAttribute('text-anchor', 'start');
      item.label.setAttribute('dominant-baseline', 'central');
      item.label.removeAttribute('hidden');
      item.label.setAttribute('x', '0');
      item.label.setAttribute('y', '0');
      var measured = item.label.getBBox();
      var w = measured.width || textWidth(item.text, font);
      var h = measured.height || font * 1.15;
      var nudge = gap;
      var candidates = [
        { x: item.x + item.r + nudge, y: item.y },
        { x: item.x - item.r - nudge - w, y: item.y },
        { x: item.x - w / 2, y: item.y - item.r - nudge - h / 2 },
        { x: item.x - w / 2, y: item.y + item.r + nudge + h / 2 },
        { x: item.x + item.r + nudge, y: item.y - item.r - h * 0.2 },
        { x: item.x + item.r + nudge, y: item.y + item.r + h * 0.2 },
        { x: item.x - item.r - nudge - w, y: item.y - item.r - h * 0.2 },
        { x: item.x - item.r - nudge - w, y: item.y + item.r + h * 0.2 },
        { x: item.x + item.r + nudge, y: item.y - item.r - h },
        { x: item.x + item.r + nudge, y: item.y + item.r + h },
        { x: item.x - item.r - nudge - w, y: item.y - item.r - h },
        { x: item.x - item.r - nudge - w, y: item.y + item.r + h },
        { x: item.x - w / 2, y: item.y - item.r - nudge - h * 1.4 },
        { x: item.x - w / 2, y: item.y + item.r + nudge + h * 1.4 },
      ];
      var chosen = null;
      for (var o = 0; o < candidates.length; o += 1) {
        var box = { x: candidates[o].x, y: candidates[o].y - h / 2, w: w, h: h };
        if (box.x < vb.x + pad || box.y < vb.y + pad || box.x + box.w > vb.x + vb.width - pad || box.y + box.h > vb.y + vb.height - pad) continue;
        if (circleHitsBox(item.x, item.y, item.r, box)) continue;
        var busy = false;
        for (var p = 0; p < placed.length; p += 1) if (boxesHit(box, placed[p])) busy = true;
        for (var s = 0; s < shown.length; s += 1) {
          if (shown[s] === item || shown[s].skip) continue;
          if (circleHitsBox(shown[s].x, shown[s].y, shown[s].r + gap * 0.35, box)) busy = true;
        }
        if (!busy) {
          chosen = { x: candidates[o].x, y: candidates[o].y, box: box };
          break;
        }
      }
      if (!chosen) {
        var short = item.text.replace(/\s+\d+$/, '');
        if (short && short !== item.text) {
          item.label.textContent = short;
          var shortBox = item.label.getBBox();
          var sw = shortBox.width || textWidth(short, font);
          var sh = shortBox.height || font * 1.15;
          var shortCandidates = [
            { x: item.x + item.r + nudge, y: item.y },
            { x: item.x - item.r - nudge - sw, y: item.y },
            { x: item.x - sw / 2, y: item.y - item.r - nudge - sh / 2 },
            { x: item.x - sw / 2, y: item.y + item.r + nudge + sh / 2 },
          ];
          for (var sc = 0; sc < shortCandidates.length; sc += 1) {
            var sbox = { x: shortCandidates[sc].x, y: shortCandidates[sc].y - sh / 2, w: sw, h: sh };
            if (sbox.x < vb.x + pad || sbox.y < vb.y + pad || sbox.x + sbox.w > vb.x + vb.width - pad || sbox.y + sbox.h > vb.y + vb.height - pad) continue;
            var sbusy = false;
            for (var sp = 0; sp < placed.length; sp += 1) if (boxesHit(sbox, placed[sp])) sbusy = true;
            for (var ss = 0; ss < shown.length; ss += 1) {
              if (shown[ss] === item || shown[ss].skip) continue;
              if (circleHitsBox(shown[ss].x, shown[ss].y, shown[ss].r + gap * 0.35, sbox)) sbusy = true;
            }
            if (!sbusy) {
              chosen = { x: shortCandidates[sc].x, y: shortCandidates[sc].y, box: sbox };
              break;
            }
          }
          if (!chosen) item.label.textContent = item.text;
        }
      }
      if (!chosen) item.label.setAttribute('hidden', '');
      else {
        item.label.removeAttribute('hidden');
        item.label.setAttribute('x', String(chosen.x));
        item.label.setAttribute('y', String(chosen.y));
        placed.push(chosen.box);
      }
    }
    var seen = [];
    for (var t = 0; t < shown.length; t += 1) {
      var lab = shown[t].label;
      if (!lab || lab.hasAttribute('hidden')) continue;
      var rect = lab.getBoundingClientRect();
      var clash = false;
      for (var u = 0; u < seen.length; u += 1) {
        var other = seen[u];
        if (rect.left < other.right - 1 && other.left < rect.right - 1 && rect.top < other.bottom - 1 && other.top < rect.bottom - 1) clash = true;
      }
      for (var c = 0; c < shown.length; c += 1) {
        if (shown[c].skip || shown[c].label === lab) continue;
        var dot = shown[c].dot.getBoundingClientRect();
        if (rect.left < dot.right && dot.left < rect.right && rect.top < dot.bottom && dot.top < rect.bottom) clash = true;
      }
      if (clash) lab.setAttribute('hidden', '');
      else seen.push(rect);
    }
  }

  var detailReady = false;
  var detailPromise = null;

  function coastStroke(d) {
    var out = [];
    var parts = d.split(/(?=[MZ])/);
    for (var p = 0; p < parts.length; p += 1) {
      var part = parts[p];
      if (part.charAt(0) !== 'M') continue;
      var nums = part.slice(1).replace(/Z/g, '').trim().split(/[\s,L]+/).filter(Boolean).map(Number);
      if (nums.length < 4) continue;
      var pts = [];
      for (var i = 0; i < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
      if (part.indexOf('Z') !== -1) pts.push([nums[0], nums[1]]);
      var at = 0;
      while (at < pts.length - 1) {
        var dx = pts[at + 1][0] - pts[at][0];
        var dy = pts[at + 1][1] - pts[at][1];
        var end = at + 1;
        if (Math.abs(dx) < 0.85 || Math.abs(dy) < 0.85) {
          while (end < pts.length - 1) {
            var ndx = pts[end + 1][0] - pts[end][0];
            var ndy = pts[end + 1][1] - pts[end][1];
            var same = (Math.abs(dx) < 0.85 && Math.abs(ndx) < 0.85) || (Math.abs(dy) < 0.85 && Math.abs(ndy) < 0.85);
            if (!same) break;
            end += 1;
          }
        }
        var run = Math.hypot(pts[end][0] - pts[at][0], pts[end][1] - pts[at][1]);
        if (run <= 14) {
          out.push('M' + pts[at][0] + ',' + pts[at][1]);
          for (var k = at + 1; k <= end; k += 1) out.push('L' + pts[k][0] + ',' + pts[k][1]);
        }
        at = end;
      }
    }
    return out.join('');
  }

  function applyDetail(shapes) {
    var ns = 'http://www.w3.org/2000/svg';
    var old = svg.querySelectorAll('path.land, path.land-stroke');
    for (var i = 0; i < old.length; i += 1) old[i].parentNode.removeChild(old[i]);
    var before = svg.querySelector('g');
    for (var n = 0; n < shapes.length; n += 1) {
      var el = document.createElementNS(ns, 'path');
      var cls = 'land';
      if (shapes[n].code === 'AU') cls += ' land-au';
      if (shapes[n].code === 'HK') cls += ' land-hk';
      el.setAttribute('class', cls);
      el.setAttribute('d', shapes[n].d);
      el.style.stroke = 'none';
      var stroke = document.createElementNS(ns, 'path');
      stroke.setAttribute('class', 'land-stroke');
      stroke.setAttribute('d', coastStroke(shapes[n].d));
      svg.insertBefore(el, before);
      svg.insertBefore(stroke, before);
    }
    detailReady = true;
  }

  function loadDetail() {
    if (!detailPromise) {
      detailPromise = fetch('/map-detail.json')
        .then(function (response) { return response.json(); })
        .then(applyDetail);
    }
    return detailPromise;
  }

  function paintMap(view) {
    var box = svg.getAttribute('data-view-' + view);
    if (box) svg.setAttribute('viewBox', box);
    svg.setAttribute('data-view', view);
    scaleBubbles(view);
    drawnView = view;
    var canvas = svg.parentNode;
    if (canvas && canvas.classList) canvas.classList.add('is-ready');
  }

  var drawnView = '';
  var paintToken = 0;

  var listCounts = { years: {}, months: {}, visible: 0 };

  function setClass(el, name, on) {
    if (el.classList.contains(name) !== on) el.classList.toggle(name, on);
  }

  function syncList() {
    var slug = activeSlug();
    var chip = root.querySelector('.region-menu [data-region="' + slug + '"]');
    var filter = chip ? chip.getAttribute('data-filter') : 'all';
    var needle = queryValue().toLowerCase();
    var category = categoryValue();
    var dtype = dtypeFilter();
    var rows = root.querySelectorAll('.feed-row');
    var years = {};
    var months = {};
    var seen = new Set();
    var visible = 0;
    for (var r = 0; r < rows.length; r += 1) {
      var row = rows[r];
      var hay = row.getAttribute('data-search') || '';
      var searchMiss = Boolean(needle) && hay.indexOf(needle) === -1;
      var regionMiss = !matchesFilter(row, filter);
      var catMiss = category !== 'all' && row.getAttribute('data-category') !== category;
      setClass(row, 'search-miss', searchMiss);
      setClass(row, 'region-miss', regionMiss);
      setClass(row, 'cat-miss', catMiss);
      if (searchMiss || regionMiss || catMiss) continue;
      if (dtype && !row.classList.contains('type-' + dtype)) continue;
      visible += 1;
      var node = row.parentElement;
      while (node && node !== root) {
        if (node.classList.contains('day-block') || node.classList.contains('month-block') || node.classList.contains('year-block')) {
          seen.add(node);
          if (node.classList.contains('year-block')) {
            var yearKey = node.getAttribute('data-year');
            years[yearKey] = (years[yearKey] || 0) + 1;
          } else if (node.classList.contains('month-block')) {
            var monthKey = node.getAttribute('data-month');
            months[monthKey] = (months[monthKey] || 0) + 1;
          }
        }
        node = node.parentElement;
      }
    }
    var groups = root.querySelectorAll('.year-block, .month-block, .day-block');
    for (var g = 0; g < groups.length; g += 1) setClass(groups[g], 'group-empty', !seen.has(groups[g]));
    listCounts = { years: years, months: months, visible: visible, chip: chip, slug: slug, category: category };
  }

  function paintMapFor(slug, chip) {
    var view = chip ? chip.getAttribute('data-map-view') || 'world' : 'world';
    if (slug === 'all') view = 'world';
    if (svg && svg.clientWidth) {
      var zoomed = view !== 'world' && view !== 'au';
      if (zoomed && !detailReady) {
        var hold = svg.parentNode;
        if (hold && hold.classList) hold.classList.remove('is-ready');
        var token = ++paintToken;
        var wanted = view;
        loadDetail().then(function () {
          if (token !== paintToken) return;
          paintMap(wanted);
        }).catch(function () {
          if (token !== paintToken) return;
          paintMap(wanted);
        });
      } else if (view !== drawnView) {
        paintToken += 1;
        paintMap(view);
      }
    }
    var links = root.querySelectorAll('[data-region]');
    for (var i = 0; i < links.length; i += 1) {
      if (links[i].getAttribute('data-region') === slug) links[i].setAttribute('aria-current', 'true');
      else links[i].removeAttribute('aria-current');
    }
    if (summary && chip) summary.textContent = chip.textContent.replace(/\s+/g, ' ').trim();
    var canvas = svg ? svg.parentNode : null;
    if (canvas && canvas.classList && svg && svg.clientWidth && drawnView === view) canvas.classList.add('is-ready');
    else if (svg && !svg.clientWidth) requestAnimationFrame(function () { apply(false); });
  }

  function syncHeaderRegion(slug) {
    if (!window.SafeSignalRegion) {
      setTimeout(function () { syncHeaderRegion(slug); }, 0);
      return;
    }
    if (!slug || slug === 'all') {
      window.SafeSignalRegion.set('all');
      return;
    }
    if (/^[a-z]{2}$/.test(slug)) window.SafeSignalRegion.set(slug.toUpperCase());
  }

  function apply(announce, mode) {
    var searchOnly = mode === 'search';
    syncList();
    if (!searchOnly) {
      paintMapFor(listCounts.slug, listCounts.chip);
      syncHeaderRegion(listCounts.slug);
    }
    updateDates();
    var count = listCounts.visible;
    var chip = listCounts.chip;
    var category = listCounts.category;
    var empty = document.getElementById('empty-filter');
    if (empty) empty.classList.toggle('is-shown', count === 0);
    if (result) {
      var worldwide = root.querySelector('.region-menu [data-region="all"]');
      var place = chip ? chip.getAttribute('data-name') || '' : worldwide ? worldwide.getAttribute('data-name') || '' : '';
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

  function updateDates() {
    root.classList.add('js-dates');
    var chosen = archiveYear();
    var tabs = root.querySelectorAll('[data-year-tab]');
    var newest = '';
    for (var i = 0; i < tabs.length; i += 1) {
      var year = tabs[i].getAttribute('data-year-tab');
      var count = chosen && chosen !== year ? 0 : (listCounts.years[year] || 0);
      var slot = tabs[i].querySelector('[data-year-count]');
      if (slot && slot.textContent !== String(count)) slot.textContent = String(count);
      tabs[i].hidden = count === 0;
      if (count > 0 && !newest) newest = year;
    }
    var current = root.getAttribute('data-year-current') || '';
    var currentTab = current ? root.querySelector('[data-year-tab="' + current + '"]') : null;
    if (!current || !currentTab || currentTab.hidden) current = newest;
    if (current) root.setAttribute('data-year-current', current);
    var panels = root.querySelectorAll('[data-year-months]');
    for (var p = 0; p < panels.length; p += 1) {
      panels[p].classList.toggle('is-on', panels[p].getAttribute('data-year-months') === current);
    }
    for (var t = 0; t < tabs.length; t += 1) {
      if (tabs[t].getAttribute('data-year-tab') === current) tabs[t].setAttribute('aria-current', 'true');
      else tabs[t].removeAttribute('aria-current');
    }
    var chips = root.querySelectorAll('[data-month-jump]');
    for (var m = 0; m < chips.length; m += 1) {
      var key = chips[m].getAttribute('data-month-jump');
      var monthCount = chosen && key.slice(0, 4) !== chosen ? 0 : (listCounts.months[key] || 0);
      var monthSlot = chips[m].querySelector('[data-month-count]');
      if (monthSlot && monthSlot.textContent !== String(monthCount)) monthSlot.textContent = String(monthCount);
      chips[m].hidden = monthCount === 0;
    }
    var one = live ? live.getAttribute('data-count-one') || '1 incident' : '1 incident';
    var many = live ? live.getAttribute('data-count-many') || '{n} incidents' : '{n} incidents';
    var heads = root.querySelectorAll('[data-month-heading-count]');
    for (var h = 0; h < heads.length; h += 1) {
      var block = heads[h].closest('[data-month]');
      var monthKey = block ? block.getAttribute('data-month') : '';
      var headingCount = chosen && monthKey.slice(0, 4) !== chosen ? 0 : (listCounts.months[monthKey] || 0);
      var headingText = headingCount === 1 ? one : many.replace('{n}', String(headingCount));
      if (heads[h].textContent !== '· ' + headingText) heads[h].textContent = '· ' + headingText;
      heads[h].hidden = false;
    }
    updateCategoryCounts();
  }

  function updateCategoryCounts() {
    var slug = listCounts.slug;
    var chip = listCounts.chip;
    var filter = chip ? chip.getAttribute('data-filter') : 'all';
    var needle = queryValue().toLowerCase();
    var totals = {};
    var rows = root.querySelectorAll('.feed-row');
    for (var r = 0; r < rows.length; r += 1) {
      var row = rows[r];
      var hay = row.getAttribute('data-search') || '';
      if (needle && hay.indexOf(needle) === -1) continue;
      if (!matchesFilter(row, filter)) continue;
      var category = row.getAttribute('data-category') || '';
      totals[category] = (totals[category] || 0) + 1;
    }
    var slots = root.querySelectorAll('[data-category-count]');
    for (var s = 0; s < slots.length; s += 1) {
      var key = slots[s].getAttribute('data-category-count');
      var next = String(totals[key] || 0);
      if (slots[s].textContent !== next) slots[s].textContent = next;
    }
  }

  function go(region, zoom) {
    location.href = buildUrl(region, categoryValue(), queryValue(), zoom);
  }

  root.addEventListener('click', function (event) {
    var yearTab = event.target.closest('[data-year-tab]');
    if (yearTab && root.contains(yearTab)) {
      event.preventDefault();
      if (!yearTab.hidden) root.setAttribute('data-year-current', yearTab.getAttribute('data-year-tab'));
      updateDates();
      return;
    }
    var link = event.target.closest('a[data-region]');
    if (!link || !root.contains(link)) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button === 1) return;
    event.preventDefault();
    var picker = root.querySelector('.region-picker');
    if (picker) picker.open = false;
    rememberReader(link.getAttribute('data-region'));
    go(link.getAttribute('data-region'), true);
  });

  root.addEventListener('change', function (event) {
    var target = event.target;
    if (!target || target.name !== 'category') {
      apply(true);
      return;
    }
    var region = token(hashRegion() || canonicalRegion(params().get('region')), 'all');
    var zoom = Boolean(hashRegion());
    history.replaceState(null, '', buildUrl(region, categoryValue(), queryValue(), zoom));
    apply(true);
  });

  var searchTimer = 0;
  if (search) {
    search.addEventListener('input', function () {
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        searchTimer = 0;
        var region = token(hashRegion() || canonicalRegion(params().get('region')), 'all');
        history.replaceState(null, '', buildUrl(region, categoryValue(), queryValue(), Boolean(hashRegion())));
        apply(true, 'search');
      }, 200);
    });
  }

  window.addEventListener('hashchange', function () {
    apply(true);
  });

  function readSavedRegion() {
    var code = '';
    try {
      code = localStorage.getItem('safesignal-region') || '';
    } catch (error) {
      code = '';
    }
    if (!code || code === 'all') return '';
    var slug = token(code.toLowerCase(), '');
    if (!slug || !root.querySelector('.region-menu [data-region="' + slug + '"]')) return '';
    return slug;
  }

  function rememberReader(slug) {
    if (!window.SafeSignalRegion) return;
    if (slug === 'all') {
      window.SafeSignalRegion.set('all');
      return;
    }
    if (!/^[a-z]{2}$/.test(slug || '')) return;
    window.SafeSignalRegion.set(slug.toUpperCase());
  }

  document.addEventListener('safesignal-region', function (event) {
    var code = event.detail || 'all';
    var slug = code === 'all' ? 'all' : token(String(code).toLowerCase(), '');
    if (!slug) return;
    if (slug !== 'all' && !root.querySelector('.region-menu [data-region="' + slug + '"]')) return;
    history.replaceState(null, '', buildUrl(slug, categoryValue(), queryValue(), true));
    apply(true);
  });

  var initial = params();
  var region = canonicalRegion(token(initial.get('region'), ''));
  if (!region && !hashRegion()) region = readSavedRegion();
  if (region && location.hash !== '#region-' + region) {
    history.replaceState(null, '', buildUrl(region, initial.get('category') || 'all', initial.get('q') || '', true));
  }
  var category = initial.get('category');
  if (category && category !== 'all') {
    var radio = document.getElementById('cat-' + category);
    if (radio) radio.checked = true;
  }
  if (search && initial.get('q')) search.value = initial.get('q');
  var resizeTick = 0;
  window.addEventListener('resize', function () {
    if (resizeTick) cancelAnimationFrame(resizeTick);
    resizeTick = requestAnimationFrame(function () {
      resizeTick = 0;
      if (drawnView) scaleBubbles(drawnView);
    });
  });
  apply(false);
})();
