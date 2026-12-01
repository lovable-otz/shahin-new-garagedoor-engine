// Small progressive enhancements. Every page works without this file.
(function () {
  var header = document.querySelector('.site-header');
  var toggle = document.querySelector('.nav-toggle');
  if (header && toggle) {
    toggle.addEventListener('click', function () {
      var open = header.classList.toggle('nav-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.classList.toggle('nav-locked', open);
    });
  }
  document.querySelectorAll('.nav-caret').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = btn.closest('.has-menu');
      var open = !item.classList.contains('is-open');
      document.querySelectorAll('.has-menu.is-open').forEach(function (other) {
        if (other !== item) { other.classList.remove('is-open'); other.querySelector('.nav-caret').setAttribute('aria-expanded', 'false'); }
      });
      item.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    document.querySelectorAll('.has-menu.is-open').forEach(function (item) {
      item.classList.remove('is-open');
      item.querySelector('.nav-caret').setAttribute('aria-expanded', 'false');
    });
  });
  // "Read more" tiles (About our work, contact, …): the full text opens in
  // the section's reading panel, so the tile grid never changes shape.
  // Without this script the <details> simply expands in place.
  document.querySelectorAll('.read-panel').forEach(function (panel) {
    if (typeof panel.showModal !== 'function') return;
    var scope = panel.closest('section') || document;
    var title = panel.querySelector('.rp-title');
    var body = panel.querySelector('.rp-body');
    var iconSlot = panel.querySelector('.rp-icon');
    var opener = null;
    scope.querySelectorAll('.tile-more > summary').forEach(function (summary) {
      summary.setAttribute('aria-haspopup', 'dialog');
      summary.addEventListener('click', function (e) {
        e.preventDefault();
        var tile = summary.closest('.tile');
        var tileIcon = tile.querySelector('.tile-icon');
        title.textContent = tile.querySelector('h3').textContent;
        iconSlot.innerHTML = tileIcon ? tileIcon.outerHTML : '';
        body.innerHTML = '';
        var intro = tile.querySelector('.tile-body > p');
        if (intro) body.appendChild(intro.cloneNode(true));
        var rest = tile.querySelector('.tile-rest');
        if (rest) body.insertAdjacentHTML('beforeend', rest.innerHTML);
        opener = summary;
        panel.showModal();
        panel.querySelector('.rp-scroll').scrollTop = 0;
      });
    });
    panel.querySelector('.rp-close').addEventListener('click', function () { panel.close(); });
    panel.addEventListener('click', function (e) { if (e.target === panel) panel.close(); });
    panel.addEventListener('close', function () { if (opener) opener.focus(); });
  });
  // Door style filter (/garage-doors/).
  var filters = document.querySelector('[data-filters]');
  if (filters) {
    filters.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      var value = btn.getAttribute('data-filter');
      filters.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
      document.querySelectorAll('[data-style-group]').forEach(function (card) {
        card.hidden = value !== 'all' && card.getAttribute('data-style-group') !== value;
      });
    });
  }
})();
