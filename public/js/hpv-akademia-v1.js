/* HPV akadémia — verejné stránky (/hpvakademia…). Prenesené zo starého webu (public/hpv/hpv.js,
   skript menu a inline skript kvízu). Bez knižníc; obsah je čitateľný aj bez JS — skrývanie
   sekcií pred odhalením platí len pri triede .hpv-anim, ktorú pridáva tento skript. */
(function () {
    'use strict';

    var root = document.querySelector('[data-hpv]');
    if (!root) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- odhaľovanie sekcií pri scrolle (raz) ---------- */
    var ciele = [].slice.call(root.querySelectorAll('[data-reveal]'));
    if (!reduce && 'IntersectionObserver' in window) {
        root.classList.add('hpv-anim');
        var io = new IntersectionObserver(function (zaznamy) {
            zaznamy.forEach(function (z) {
                if (z.isIntersecting) { z.target.classList.add('is-in'); io.unobserve(z.target); }
            });
        }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
        ciele.forEach(function (el) { io.observe(el); });
    } else {
        ciele.forEach(function (el) { el.classList.add('is-in'); });
    }
    window.addEventListener('beforeprint', function () { ciele.forEach(function (el) { el.classList.add('is-in'); }); });

    /* ---------- mobil: lišta „Prihlásiť sa“ medzi úvodom a pätičkou ---------- */
    var lista = document.getElementById('mobil-prihlas');
    var hero = root.querySelector('.hero');
    var foot = document.querySelector('footer');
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

    /* ---------- lišta: zvýraznenie aktuálnej sekcie ---------- */
    var bar = root.querySelector('[data-hpv-bar]');
    if (bar) {
        var links = [].slice.call(bar.querySelectorAll('.hpv-bar-links a'));
        var targets = links.map(function (a) {
            var href = a.getAttribute('href'), i = href.indexOf('#');
            if (i < 0 || href.slice(0, i) !== location.pathname) return null;
            try { return document.querySelector(href.slice(i)); } catch (e) { return null; }
        });
        var zvyrazni = function () {
            var y = window.scrollY + bar.getBoundingClientRect().bottom + 40, cur = -1;
            targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top + window.scrollY <= y) cur = i; });
            links.forEach(function (a, i) { a.classList.toggle('is-active', i === cur); });
        };
        window.addEventListener('scroll', zvyrazni, { passive: true });
        zvyrazni();
    }

    /* ---------- „Ozvite sa nám“ pri partneroch → formulár na typ Partner ---------- */
    root.querySelectorAll('[data-hpv-typ]').forEach(function (a) {
        a.addEventListener('click', function () {
            var r = root.querySelector('input[name="typ"][value="' + a.getAttribute('data-hpv-typ') + '"]');
            if (r) r.checked = true;
        });
    });

    /* ---------- kvíz v mobile ---------- */
    var kviz = root.querySelector('[data-hpv-kviz]');
    if (!kviz) return;
    var stav = kviz.getAttribute('data-stav');
    var maVysledok = kviz.getAttribute('data-vysledok') === '1';
    var stavUrl = kviz.getAttribute('data-stav-url');
    // rozdiel hodín telefónu a servera, aby odpočet sedel aj na zle nastavenom mobile
    var posun = 0;

    function sleduj(ked) {
        // čakáme na zmenu stavu (spustenie / koniec) a stránku obnovíme
        function krok() {
            fetch(stavUrl, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
                if (d.teraz_ms) posun = d.teraz_ms - Date.now();
                if (ked(d)) { location.reload(); return; }
                setTimeout(krok, 4000);
            }).catch(function () { setTimeout(krok, 6000); });
        }
        setTimeout(krok, 3000);
    }

    function odpocet(naKonci) {
        var box = document.getElementById('kviz-cas');
        if (!box) return;
        var text = document.getElementById('kviz-zostava');
        var pruh = document.getElementById('kviz-pruh');
        var celkom = null;
        function tik() {
            // koniec sa číta stále znova – admin môže kvíz predĺžiť alebo ukončiť skôr
            var koniec = parseInt(box.getAttribute('data-koniec'), 10);
            var ms = koniec - (Date.now() + posun);
            if (celkom === null) celkom = Math.max(ms, 1);
            var s = Math.max(0, Math.ceil(ms / 1000));
            text.textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
            if (pruh) pruh.style.transform = 'scaleX(' + Math.max(0, Math.min(1, ms / celkom)) + ')';
            box.classList.toggle('is-malo', s <= 30);
            if (ms <= 0) { naKonci(); return; }
            setTimeout(tik, 250);
        }
        tik();
    }

    function nastavKoniec(d) {
        var box = document.getElementById('kviz-cas');
        if (d.koniec_ms && box) box.setAttribute('data-koniec', d.koniec_ms);
    }

    if (stav === 'caka' && !maVysledok) {
        sleduj(function (d) { return d.stav !== 'caka'; });
    } else if (stav === 'bezi' && maVysledok) {
        odpocet(function () { setTimeout(function () { location.reload(); }, 1500); });
        sleduj(function (d) { nastavKoniec(d); return d.stav === 'skoncil'; });
    } else if (stav === 'bezi') {
        var form = document.getElementById('kviz-form');
        if (!form) return;
        var q = [].slice.call(form.querySelectorAll('[data-q]')), i = 0;
        var body = [].slice.call(form.querySelectorAll('[data-bod]'));
        var spat = document.getElementById('kviz-spat'), dalej = document.getElementById('kviz-dalej'), odoslat = document.getElementById('kviz-odoslat');
        var odoslane = false;
        var ukaz = function () {
            q.forEach(function (el, n) { el.hidden = n !== i; });
            body.forEach(function (b, n) {
                var vyplnena = !!q[n].querySelector('input:checked');
                b.className = (n === i ? 'is-tu' : '') + (vyplnena ? ' is-ok' : '');
            });
            spat.hidden = i === 0;
            dalej.hidden = i === q.length - 1;
            odoslat.hidden = i !== q.length - 1;
            q[i].scrollIntoView({ block: 'nearest' });
        };
        spat.addEventListener('click', function () { i--; ukaz(); });
        dalej.addEventListener('click', function () { i++; ukaz(); });
        form.addEventListener('change', ukaz);
        form.addEventListener('submit', function () { odoslane = true; odoslat.disabled = true; });
        ukaz();
        // čas vypršal → odoslať, čo je vyplnené
        odpocet(function () {
            if (odoslane) return;
            odoslane = true;
            form.submit();
        });
        // admin mohol kvíz ukončiť skôr alebo predĺžiť → zladiť koniec
        sleduj(function (d) { nastavKoniec(d); return false; });
    }
})();
