/* GivingTuesday 2026 – animácie (bez knižníc).
   Princípy (skilly animate / choreograph, Emil Kowalski):
   - len transform a opacity (+ stroke-dashoffset na šnúre), ease-out krivky
   - každá sekcia sa odhalí raz (IntersectionObserver, once)
   - zníženie pohybu: trieda gt-reduce → len prelínanie, čísla hneď finálne
   - obsah je čitateľný aj bez JS (trieda gt-anim pridáva skrytie len pri bežiacom JS) */
(function () {
  var root = document.documentElement;
  var reduce = root.classList.contains('gt-reduce');

  /* ---------- v okne nad domovskou stránkou (iframe) ---------- */
  var vOkne = window.self !== window.top;
  if (vOkne) {
    // odkazy na iné stránky otvoriť v hlavnom okne, nie v ráme (kotvy #… a nové karty nechať)
    [].slice.call(document.querySelectorAll('a[href]')).forEach(function (a) {
      var h = a.getAttribute('href');
      if (h.charAt(0) !== '#' && !a.hasAttribute('target')) a.setAttribute('target', '_top');
    });
    // „Pokračovať na web“ = zavrieť oznam
    [].slice.call(document.querySelectorAll('[data-gt-pokracovat]')).forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        window.parent.postMessage('gt-zavriet', window.location.origin);
      });
    });
  }

  /* ---------- odhalenie sekcií pri scrolle (raz) ---------- */
  var ciele = [].slice.call(document.querySelectorAll('[data-reveal]'));
  function odhal(el) {
    el.classList.add('is-in');
    if (el.classList.contains('snura-wrap')) spustitCisla(el);
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (zaznamy) {
      zaznamy.forEach(function (z) {
        if (z.isIntersecting) { odhal(z.target); io.unobserve(z.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    ciele.forEach(function (el) { io.observe(el); });
  } else {
    ciele.forEach(odhal);
  }

  /* ---------- čísla na visačkách sa napočítajú ---------- */
  function formatuj(n) {
    // slovenské oddelenie tisícov nezlomiteľnou medzerou
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }
  function spustitCisla(wrap) {
    var cisla = [].slice.call(wrap.querySelectorAll('[data-cislo]'));
    cisla.forEach(function (el, i) {
      var povodne = el.getAttribute('data-cislo');
      var m = povodne.replace(/\s| /g, '').match(/^(\d+)(.*)$/);
      if (!m || reduce) return;
      var ciel = parseInt(m[1], 10), pripona = m[2] || '';
      // začne, keď visačka dopadne na šnúru (oneskorenie zladené s CSS --d)
      var start = 380 + i * 120 - i * i * 6;
      var trvanie = 1100;
      el.textContent = '0' + pripona;
      setTimeout(function () {
        var t0 = performance.now();
        function krok(t) {
          // časová značka prvého snímku môže byť skoršia ako t0 → orezať na 0
          var p = Math.max(0, Math.min(1, (t - t0) / trvanie));
          var e = 1 - Math.pow(1 - p, 4); // ease-out
          el.textContent = formatuj(Math.round(ciel * e)) + pripona;
          if (p < 1) requestAnimationFrame(krok); else el.textContent = povodne;
        }
        requestAnimationFrame(krok);
      }, start);
    });
  }

  /* ---------- jemný paralax symbolu v úvode (dekorácia) ---------- */
  var symbol = document.querySelector('.hero-symbol');
  if (symbol && !reduce) {
    var caka = false;
    window.addEventListener('scroll', function () {
      if (caka) return;
      caka = true;
      requestAnimationFrame(function () {
        var y = Math.min(window.scrollY, 900);
        symbol.style.transform = 'translate3d(0,' + (y * 0.18).toFixed(1) + 'px,0) rotate(' + (y * 0.012).toFixed(2) + 'deg)';
        caka = false;
      });
    }, { passive: true });
  }

  /* ---------- Darovať: z tlačidla vyletia stužky-srdiečka ---------- */
  var srdce = (document.querySelector('.hero-symbol') || {}).src;
  [].slice.call(document.querySelectorAll('.js-darovat')).forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (reduce || !srdce || !Element.prototype.animate) return;
      var r = btn.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      for (var i = 0; i < 12; i++) {
        var img = document.createElement('img');
        img.src = srdce; img.alt = ''; img.className = 'gt-iskra';
        var vel = 14 + Math.random() * 14;
        img.style.width = vel + 'px';
        img.style.left = (cx - vel / 2) + 'px';
        img.style.top = (cy - vel / 2) + 'px';
        document.body.appendChild(img);
        var uhol = (-170 + Math.random() * 160) * Math.PI / 180; // väčšinou nahor
        var dist = 70 + Math.random() * 90;
        var dx = Math.cos(uhol) * dist, dy = Math.sin(uhol) * dist;
        var rot = -40 + Math.random() * 80;
        img.animate([
          { transform: 'translate(0,0) scale(0.6) rotate(0deg)', opacity: 1 },
          { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1) rotate(' + rot + 'deg)', opacity: 1, offset: 0.7 },
          { transform: 'translate(' + dx * 1.1 + 'px,' + (dy + 30) + 'px) scale(0.9) rotate(' + rot * 1.3 + 'deg)', opacity: 0 }
        ], { duration: 750 + Math.random() * 250, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }).onfinish = (function (el) {
          return function () { el.remove(); };
        })(img);
      }
    });
  });
})();
