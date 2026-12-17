/**
 * Tactile / Deformable UI behaviour
 * - Cards lift and tilt slightly toward the pointer, with a light spot under it.
 * - Keys (buttons, tabs, chips, skill tiles, dock) wobble back after a press.
 * - Marks the current page in the bottom dock.
 * - Project cards open their project when clicked or tapped anywhere.
 * - Modal close buttons don't keep focus after a mouse click.
 * Everything is skipped when the visitor prefers reduced motion.
 */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* Dock: "you are here" */
  function markCurrentDock() {
    var path = location.pathname.replace(/\/+$/, '/') || '/';
    var best = null, bestLen = -1;
    document.querySelectorAll('#dock .dock-button[href]').forEach(function (a) {
      var href = new URL(a.getAttribute('href'), location.origin).pathname.replace(/\/+$/, '/') || '/';
      var match = href === '/' ? path === '/' : path.indexOf(href) === 0;
      if (match && href.length > bestLen) { best = a; bestLen = href.length; }
    });
    if (best) best.setAttribute('aria-current', 'page');
  }

  var CARD_SELECTOR = [
    '.project-card-unified',
    '.experience-card',
    '.skill-category',
    '.timeline-content',
    '.project-widget',
    '.blog-nav-item'
  ].join(',');

  var KEY_SELECTOR = [
    '.btn-action',
    '.tab-btn',
    '.subtab-btn',
    '.skill-block',
    '.tech-chip',
    '.footer-social-link',
    '#dock .dock-button'
  ].join(',');

  var MAX_TILT = 3.5; // degrees

  function bindCard(card) {
    if (card.__tactile) return;
    card.__tactile = true;
    card.classList.add('t-deform');
    if (getComputedStyle(card).position === 'static') card.style.position = 'relative';

    var raf = 0, px = 0, py = 0;
    function apply() {
      raf = 0;
      var r = card.getBoundingClientRect();
      var x = (px - r.left) / r.width;
      var y = (py - r.top) / r.height;
      card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      card.style.setProperty('--ry', ((x - 0.5) * 2 * MAX_TILT).toFixed(2) + 'deg');
      card.style.setProperty('--rx', ((0.5 - y) * 2 * MAX_TILT).toFixed(2) + 'deg');
    }
    card.addEventListener('pointerenter', function () { card.classList.add('is-hover'); });
    card.addEventListener('pointermove', function (e) {
      px = e.clientX; py = e.clientY;
      if (!raf) raf = requestAnimationFrame(apply);
    });
    card.addEventListener('pointerleave', function () {
      card.classList.remove('is-hover', 'is-pressed');
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
    card.addEventListener('pointerdown', function () { card.classList.add('is-pressed'); });
    card.addEventListener('pointerup', function () { card.classList.remove('is-pressed'); });
    card.addEventListener('pointercancel', function () { card.classList.remove('is-pressed'); });
  }

  function jelly(el) {
    el.classList.remove('t-jelly');
    // force restart of the animation
    void el.offsetWidth;
    el.classList.add('t-jelly');
  }

  /* Whole project card opens its project, including cards built in modals */
  function bindCardLinks() {
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0) return;
      var card = e.target.closest && e.target.closest('.project-card-unified');
      if (!card || e.target.closest('a, button, input, select, textarea')) return;
      var link = card.querySelector('a.project-card-unified-link[href], a.btn-action[href]');
      var href = link && link.getAttribute('href');
      if (!href || href === '#') return;
      if (e.ctrlKey || e.metaKey) { window.open(link.href, '_blank', 'noopener'); return; }
      window.location.href = link.href;
    });
  }

  /* Modal close buttons: a mouse click shouldn't leave focus (and its ring or
     the system focus highlight) on a button that is about to disappear */
  var CLOSE_SELECTOR = '.skill-modal-close, .unified-modal-close, .person-modal-close, .modal-close, .image-modal-close, .video-modal-close';
  function bindModalClose() {
    document.addEventListener('mousedown', function (e) {
      if (e.target.closest && e.target.closest(CLOSE_SELECTOR)) e.preventDefault();
    });
    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest(CLOSE_SELECTOR);
      if (btn && document.activeElement === btn && e.detail > 0) btn.blur();
    });
  }

  function init() {
    markCurrentDock();
    bindCardLinks();
    bindModalClose();
    if (reduceMotion) return;

    if (finePointer) {
      document.querySelectorAll(CARD_SELECTOR).forEach(bindCard);
      // Cards added later (modals, filtered grids)
      if ('MutationObserver' in window) {
        new MutationObserver(function (list) {
          list.forEach(function (m) {
            m.addedNodes.forEach(function (n) {
              if (n.nodeType !== 1) return;
              if (n.matches && n.matches(CARD_SELECTOR)) bindCard(n);
              if (n.querySelectorAll) n.querySelectorAll(CARD_SELECTOR).forEach(bindCard);
            });
          });
        }).observe(document.body, { childList: true, subtree: true });
      }
    }

    // Liquid glass: the light spot on primary keys follows the pointer
    document.addEventListener('pointermove', function (e) {
      var key = e.target.closest && e.target.closest('.btn-action.primary, .tab-btn.active, .subtab-btn.active');
      if (!key) return;
      var r = key.getBoundingClientRect();
      key.style.setProperty('--gx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      key.style.setProperty('--gy', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    }, { passive: true });

    document.addEventListener('pointerup', function (e) {
      var key = e.target.closest && e.target.closest(KEY_SELECTOR);
      if (key && !key.classList.contains('t-deform')) jelly(key);
    }, { passive: true });
    document.addEventListener('animationend', function (e) {
      if (e.animationName === 't-jelly') e.target.classList.remove('t-jelly');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
