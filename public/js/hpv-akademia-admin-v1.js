/* HPV akadémia — admin: živý stav kvízu v detaile zastávky, auto-obnova otázok,
   skenovanie vstupu (jsQR z hpv-jsqr.js) a plátno pre sálu. Prenesené z inline skriptov starého webu. */
(function () {
    'use strict';

    function mmss(s) { return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

    /* ---------- detail zastávky: karta kvízu ---------- */
    var karta = document.querySelector('[data-hpv-admin-kviz]');
    if (karta) {
        var url = karta.getAttribute('data-stav-url'), povodny = karta.getAttribute('data-stav');
        var krokKarta = function () {
            fetch(url, { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) {
                if (d.stav !== povodny) { location.reload(); return; }
                var o = document.getElementById('k-odoslanych'); if (o) o.textContent = d.odoslanych;
                var z = document.getElementById('k-zostava'); if (z) z.textContent = mmss(d.zostava);
                setTimeout(krokKarta, povodny === 'bezi' ? 1000 : 5000);
            }).catch(function () { setTimeout(krokKarta, 5000); });
        };
        setTimeout(krokKarta, 1000);
    }

    /* ---------- otázky: obnova stránky, ak práve nepíšem ---------- */
    var obnova = document.querySelector('[data-hpv-admin-refresh]');
    if (obnova) {
        var sekund = parseInt(obnova.getAttribute('data-hpv-admin-refresh'), 10) || 10;
        var skus = function () {
            var a = document.activeElement;
            if (!a || a === document.body) location.reload(); else setTimeout(skus, 5000);
        };
        setTimeout(skus, sekund * 1000);
    }

    /* ---------- skenovanie vstupu ---------- */
    var scan = document.querySelector('[data-hpv-scan]');
    if (scan) {
        var v = document.getElementById('hpv-scan-video'), c = document.getElementById('hpv-scan-canvas');
        var f = document.getElementById('hpv-scan-flash'), n = document.getElementById('hpv-scan-n');
        var x = c.getContext('2d', { willReadFrequently: true }), posledny = '', kedy = 0, busy = false;
        var ukaz = function (typ, text) {
            f.hidden = false;
            f.className = 'flash flash--' + (typ === 'chyba' ? 'error' : (typ === 'uz' ? 'warning' : 'success'));
            f.textContent = text;
        };
        var odosli = function (kod) {
            busy = true;
            var b = new URLSearchParams(); b.set('kod', kod); b.set('_token', scan.getAttribute('data-token'));
            fetch(scan.getAttribute('data-url'), { method: 'POST', body: b, credentials: 'same-origin' })
                .then(function (r) { return r.json(); })
                .then(function (d) { ukaz(d.stav, d.sprava); if (d.stav === 'ok') n.textContent = +n.textContent + 1; })
                .catch(function () { ukaz('chyba', 'Skenovanie zlyhalo, skontrolujte internet.'); })
                .then(function () { busy = false; });
        };
        var tikScan = function () {
            if (v.readyState === v.HAVE_ENOUGH_DATA && window.jsQR) {
                c.width = v.videoWidth; c.height = v.videoHeight; x.drawImage(v, 0, 0, c.width, c.height);
                var q = window.jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height), t = Date.now();
                if (q && q.data && !busy && (q.data !== posledny || t - kedy > 3000)) { posledny = q.data; kedy = t; odosli(q.data); }
            }
            requestAnimationFrame(tikScan);
        };
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
            navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
                .then(function (s) { v.srcObject = s; return v.play(); }).then(tikScan)
                .catch(function () { ukaz('chyba', 'Nepodarilo sa spustiť kameru. Skontrolujte povolenie prístupu ku kamere.'); });
        } else {
            ukaz('chyba', 'Prehliadač nepodporuje kameru (stránka musí bežať cez HTTPS).');
        }
    }

    /* ---------- plátno pre sálu ---------- */
    var platno = document.querySelector('[data-hpv-platno]');
    if (platno) {
        var stavUrl = platno.getAttribute('data-stav-url');
        var sceny = { caka: 's-caka', bezi: 's-bezi', skoncil: 's-koniec' };
        var aktualny = null, posun = 0, koniec = null, celkom = null, vysledkyUkazane = false;

        document.querySelectorAll('[data-hpv-potvrd]').forEach(function (form) {
            form.addEventListener('submit', function (e) {
                if (!window.confirm(form.getAttribute('data-hpv-potvrd'))) e.preventDefault();
            });
        });

        var prepni = function (stav) {
            if (stav === aktualny) return;
            aktualny = stav;
            Object.keys(sceny).forEach(function (k) { document.getElementById(sceny[k]).classList.toggle('is-on', k === stav); });
            document.getElementById('o-spustit').hidden = stav === 'bezi';
            document.getElementById('o-predlzit').hidden = stav !== 'bezi';
            document.getElementById('o-ukoncit').hidden = stav !== 'bezi';
            if (stav !== 'skoncil') vysledkyUkazane = false;
        };
        var esc = function (s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; };
        var vysledky = function (poradie) {
            if (vysledkyUkazane) return;
            vysledkyUkazane = true;
            var st = document.getElementById('stupne'), dalsi = document.getElementById('dalsi');
            if (!poradie || !poradie.length) {
                st.innerHTML = '<p class="hpvPlatno__prazdne">Nikto neodoslal odpovede.</p>';
                dalsi.textContent = '';
                return;
            }
            // stupne v poradí 2 – 1 – 3, odhaľujú sa od tretieho miesta
            var poz = [[1, 's2'], [0, 's1'], [2, 's3']];
            st.innerHTML = poz.map(function (p) {
                var r = poradie[p[0]];
                if (!r) return '<div></div>';
                return '<div class="hpvPlatno__stupen hpvPlatno__stupen--' + p[1] + '" data-por="' + (p[0] + 1) + '"><span class="hpvPlatno__meno">' + esc(r.meno) + '</span><span class="hpvPlatno__bod">' + r.skore + ' z ' + r.max + '</span><span class="hpvPlatno__kocka">' + (p[0] + 1) + '.</span></div>';
            }).join('');
            [3, 2, 1].forEach(function (por, i) {
                setTimeout(function () {
                    var el = st.querySelector('[data-por="' + por + '"]');
                    if (el) el.classList.add('is-on');
                }, 600 + i * 1400);
            });
            var zvysok = poradie.slice(3).map(function (r, i) { return (i + 4) + '. ' + esc(r.meno) + ' (' + r.skore + ')'; });
            dalsi.innerHTML = zvysok.length ? zvysok.join(' &nbsp; ') : '';
        };
        var tikPlatno = function () {
            if (aktualny === 'bezi' && koniec) {
                var ms = koniec - (Date.now() + posun);
                var s = Math.max(0, Math.ceil(ms / 1000));
                var cas = document.getElementById('cas');
                cas.textContent = mmss(s);
                cas.classList.toggle('is-malo', s <= 30);
                if (celkom) document.getElementById('pruh').style.transform = 'scaleX(' + Math.max(0, ms / celkom) + ')';
            }
            setTimeout(tikPlatno, 250);
        };
        var krokPlatno = function () {
            fetch(stavUrl, { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) {
                posun = d.teraz_ms - Date.now();
                if (d.stav === 'bezi') {
                    if (koniec !== d.koniec_ms) { koniec = d.koniec_ms; celkom = Math.max(1, koniec - d.teraz_ms); }
                    document.getElementById('odoslalo').textContent = d.odoslanych;
                }
                prepni(d.stav);
                if (d.stav === 'skoncil') vysledky(d.poradie);
                setTimeout(krokPlatno, d.stav === 'bezi' ? 1000 : 3000);
            }).catch(function () { setTimeout(krokPlatno, 3000); });
        };
        prepni(platno.getAttribute('data-stav'));
        krokPlatno();
        tikPlatno();
    }
})();
