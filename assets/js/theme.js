/* Bouton soleil / lune, partagé par toutes les pages.
   Le mode est déjà appliqué avant l'affichage par le petit script du <head> ; ici on gère seulement le changement. */
(function () {
  var d = document.documentElement;
  var btn = document.querySelector('.theme-btn');
  if (!btn) return;
  btn.addEventListener('click', function () {
    var next = d.dataset.theme === 'clair' ? 'sombre' : 'clair';
    var apply = function () {
      d.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch (e) {}
      window.dispatchEvent(new CustomEvent('themechange'));
    };
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      d.classList.add('theme-fade'); apply();
      setTimeout(function () { d.classList.remove('theme-fade'); }, 500);
      return;
    }
    var r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    var rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    d.classList.add('theme-vt');
    var vt = document.startViewTransition(apply);
    vt.ready.then(function () {
      d.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + rad + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 650, easing: 'cubic-bezier(.6,0,.2,1)', pseudoElement: '::view-transition-new(root)' });
    });
    vt.finished.finally(function () { d.classList.remove('theme-vt'); });
  });
})();
