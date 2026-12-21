(function () {
  var root = document.documentElement;
  var key = 'safesignal-region';
  var fallback = 'all';
  var saved = fallback;
  try {
    saved = localStorage.getItem(key) || fallback;
  } catch (error) {
    saved = fallback;
  }
  if (!document.querySelector('[data-set-region="' + saved + '"]')) saved = fallback;

  function apply(code, notify) {
    root.dataset.reader = code;
    root.classList.add('js-region');
    var current = document.querySelector('[data-set-region="' + code + '"]');
    var label = document.querySelector('[data-reader-label]');
    if (label && current) label.textContent = current.textContent.replace(/\s+/g, ' ').trim();
    var links = document.querySelectorAll('[data-set-region]');
    for (var i = 0; i < links.length; i += 1) {
      if (links[i].getAttribute('data-set-region') === code) links[i].setAttribute('aria-current', 'true');
      else links[i].removeAttribute('aria-current');
    }
    syncScams();
    if (notify) document.dispatchEvent(new CustomEvent('safesignal-region', { detail: code }));
  }

  function scamBrowser() {
    return document.querySelector('.scam-browser');
  }

  function syncScams() {
    var browser = scamBrowser();
    if (!browser) return;
    var code = root.dataset.reader || fallback;
    var choice = browser.getAttribute('data-scam-choice');
    var place = choice || (code === 'all' ? 'all' : code);
    var chip = place === 'all' ? null : browser.querySelector('[data-scam-place="' + place + '"]');
    var gap = browser.querySelector('[data-gap="' + place + '"]');
    if (!chip && !gap) place = 'all';
    chip = place === 'all' ? null : browser.querySelector('[data-scam-place="' + place + '"]');
    var gaps = browser.querySelectorAll('[data-gap]');
    for (var g = 0; g < gaps.length; g += 1) gaps[g].hidden = gaps[g].getAttribute('data-gap') !== place;
    var cards = browser.querySelectorAll('.scam-list .card');
    for (var c = 0; c < cards.length; c += 1) {
      var where = cards[c].getAttribute('data-where') || '';
      var listed = (' ' + where + ' ').indexOf(' ' + place + ' ') !== -1;
      cards[c].classList.toggle('scam-miss', Boolean(chip) && !listed);
    }
    var groups = browser.querySelectorAll('.scam-group');
    for (var s = 0; s < groups.length; s += 1) {
      groups[s].classList.toggle('scam-miss', !groups[s].querySelector('.card:not(.scam-miss)'));
    }
    var current = chip ? place : 'all';
    var places = browser.querySelectorAll('[data-scam-place]');
    for (var p = 0; p < places.length; p += 1) {
      if (places[p].getAttribute('data-scam-place') === current) places[p].setAttribute('aria-current', 'true');
      else places[p].removeAttribute('aria-current');
    }
  }

  var browser = scamBrowser();
  if (browser) {
    var hash = (location.hash || '').replace('#', '');
    if (hash.indexOf('scam-place-') === 0) {
      browser.setAttribute('data-scam-choice', hash.slice('scam-place-'.length).toUpperCase());
    }
  }

  function preserveLangSwitch() {
    var links = document.querySelectorAll('.lang-switch a[href]');
    var suffix = location.search + location.hash;
    for (var i = 0; i < links.length; i += 1) {
      var href = links[i].getAttribute('href') || '';
      var base = href.split('#')[0].split('?')[0];
      links[i].setAttribute('href', base + suffix);
    }
  }

  preserveLangSwitch();
  window.addEventListener('hashchange', preserveLangSwitch);
  window.addEventListener('popstate', preserveLangSwitch);
  document.addEventListener('pointerdown', function (event) {
    if (event.target && event.target.closest && event.target.closest('.lang-switch a[href]')) preserveLangSwitch();
  });
  document.addEventListener('click', function (event) {
    if (event.target && event.target.closest && event.target.closest('.lang-switch a[href]')) preserveLangSwitch();
  });

  apply(saved, false);

  document.addEventListener('click', function (event) {
    var placeLink = event.target.closest('[data-scam-place]');
    if (placeLink && placeLink.closest('.scam-browser')) {
      event.preventDefault();
      var panel = placeLink.closest('.scam-browser');
      panel.setAttribute('data-scam-choice', placeLink.getAttribute('data-scam-place') || 'all');
      syncScams();
      return;
    }
    var link = event.target.closest('[data-set-region]');
    if (!link) return;
    event.preventDefault();
    var code = link.getAttribute('data-set-region');
    try {
      localStorage.setItem(key, code);
    } catch (error) {
      /* the choice still applies for this page */
    }
    var panel = scamBrowser();
    if (panel) panel.removeAttribute('data-scam-choice');
    apply(code, true);
    var picker = link.closest('details');
    if (picker) picker.open = false;
  });

  window.SafeSignalRegion = {
    set: function (code) {
      if (!code || !document.querySelector('[data-set-region="' + code + '"]')) return;
      try {
        localStorage.setItem(key, code);
      } catch (error) {
        /* keep the visible choice even if storage is blocked */
      }
      var panel = scamBrowser();
      if (panel) panel.removeAttribute('data-scam-choice');
      apply(code, false);
    },
  };
})();
