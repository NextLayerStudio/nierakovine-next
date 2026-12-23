/* HPV akadémia – odhaľovanie sekcií pri scrolle (raz) a jemný paralax symbolu.
   Bez knižníc. Obsah je čitateľný aj bez JS (skrytie platí len pri html.hpv-anim). */
(function () {
  var root = document.documentElement;
  var reduce = root.classList.contains('hpv-reduce');
  var ciele = [].slice.call(document.querySelectorAll('[data-reveal]'));

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (zaznamy) {
      zaznamy.forEach(function (z) {
        if (z.isIntersecting) { z.target.classList.add('is-in'); io.unobserve(z.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    ciele.forEach(function (el) { io.observe(el); });
  } else {
    ciele.forEach(function (el) { el.classList.add('is-in'); });
  }
  // pri tlači ukázať všetko
  window.addEventListener('beforeprint', function () { ciele.forEach(function (el) { el.classList.add('is-in'); }); });

  // mobil: lišta „Prihlásiť sa“ sa ukáže, keď úvod zmizne z obrazovky, a schová sa pri pätičke
  var lista = document.getElementById('mobil-prihlas');
  var hero = document.querySelector('.hero');
  var foot = document.querySelector('.foot');
  if (lista && hero && 'IntersectionObserver' in window) {
    var heroVidno = true, footVidno = false;
    var obnov = function () {
      var ukaz = !heroVidno && !footVidno;
      lista.classList.toggle('is-viditelna', ukaz);
      lista.setAttribute('aria-hidden', ukaz ? 'false' : 'true');
      lista.tabIndex = ukaz ? 0 : -1;
    };
    new IntersectionObserver(function (z) { heroVidno = z[0].isIntersecting; obnov(); }, { threshold: 0 }).observe(hero);
    if (foot) new IntersectionObserver(function (z) { footVidno = z[0].isIntersecting; obnov(); }, { threshold: 0 }).observe(foot);
  }

  var symbol = document.querySelector('.hero-symbol');
  if (symbol && !reduce) {
    var caka = false;
    window.addEventListener('scroll', function () {
      if (caka) return;
      caka = true;
      requestAnimationFrame(function () {
        var y = Math.min(window.scrollY, 800);
        symbol.style.transform = 'translate3d(0,' + (y * 0.15).toFixed(1) + 'px,0) rotate(' + (y * 0.01).toFixed(2) + 'deg)';
        caka = false;
      });
    }, { passive: true });
  }
})();
