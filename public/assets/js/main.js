// public/assets/js/main.js — NPG Nettoyage 91 (design repris du site du 92)
(function () {
  // ── Ombre de l'en-tête au défilement ──────────────────────────────────
  var hd = document.getElementById('hd');
  var onScroll = function () {
    var y = window.scrollY;
    if (hd) hd.classList.toggle('is-scrolled', y > 8);
    // Bandeau cookies : disparaît après 800 px de défilement (sans enregistrer de choix)
    var cb = document.getElementById('cookie-banner');
    if (cb && !cb.hidden && y > 800) cb.classList.add('is-gone');
    // Bouton flottant : visible après 400 px sur mobile
    var fab = document.getElementById('fab');
    if (fab) fab.classList.toggle('fab--visible', y > 400);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ── Animations d'apparition ───────────────────────────────────────────
  var els = document.querySelectorAll('[data-anim]');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
  } else {
    els.forEach(function (el) { el.classList.add('is-in'); });
  }

  // ── Menu mobile ───────────────────────────────────────────────────────
  var nav = document.getElementById('nav');
  var ov = document.getElementById('nav-overlay');
  var burger = document.getElementById('burger');
  var closeBtn = document.getElementById('nav-close');
  var open = function (o) {
    if (!nav) return;
    nav.classList.toggle('is-open', o);
    if (ov) ov.hidden = !o;
    if (burger) burger.setAttribute('aria-expanded', String(o));
    document.body.style.overflow = o ? 'hidden' : '';
  };
  if (burger) burger.addEventListener('click', function () { open(true); });
  if (closeBtn) closeBtn.addEventListener('click', function () { open(false); });
  if (ov) ov.addEventListener('click', function () { open(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') open(false); });

  // ── Bouton flottant + fenêtre de contact ──────────────────────────────
  var fabEl = document.getElementById('fab');
  var fabBtn = document.getElementById('fab-btn');
  var fabClose = document.getElementById('fab-close');
  if (fabEl && fabBtn) {
    fabBtn.addEventListener('click', function () {
      var isOpen = fabEl.classList.toggle('open');
      fabBtn.setAttribute('aria-expanded', String(isOpen));
    });
    if (fabClose) fabClose.addEventListener('click', function (e) {
      e.stopPropagation();
      fabEl.classList.remove('open');
      fabBtn.setAttribute('aria-expanded', 'false');
    });
    document.addEventListener('click', function (e) {
      if (fabEl.classList.contains('open') && !fabEl.contains(e.target)) {
        fabEl.classList.remove('open');
        fabBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }
})();
