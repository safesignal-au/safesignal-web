(function () {
  var root = document.documentElement;
  var key = 'safesignal-region';
  var fallback = root.lang === 'zh-Hant' ? 'HK' : 'AU';
  var saved = fallback;
  try {
    saved = localStorage.getItem(key) || fallback;
  } catch (error) {
    saved = fallback;
  }
  if (!document.querySelector('[data-set-region="' + saved + '"]')) saved = fallback;

  function apply(code) {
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
  }

  apply(saved);
  document.addEventListener('click', function (event) {
    var link = event.target.closest('[data-set-region]');
    if (!link) return;
    event.preventDefault();
    var code = link.getAttribute('data-set-region');
    try {
      localStorage.setItem(key, code);
    } catch (error) {
      /* the choice still applies for this page */
    }
    apply(code);
    var picker = link.closest('details');
    if (picker) picker.open = false;
  });
})();
