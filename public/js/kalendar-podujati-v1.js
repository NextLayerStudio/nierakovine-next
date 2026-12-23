/**
 * Kalendár podujatí — prepínač Zoznam / Kalendár, rozbaľovanie archívu a klientske
 * prelistovanie mesiacov.
 *
 * Mesiace sa neprelistúvajú cez server: všetky podujatia prídu raz v <script
 * type="application/json" id="kalData"> a mriežku prekresľuje tento skript. Pri desiatkach
 * položiek je to rádovo rýchlejšie než request na každý klik.
 *
 * Progressive enhancement:
 *  - šípky ostávajú <a href="?mesiac=…">, takže bez JS funguje prelistovanie cez server;
 *  - skrývanie pohľadov zapína až trieda .js-kal na <html>;
 *  - URL sa pri prelistovaní udržiava cez history.pushState, takže zdieľanie odkazu
 *    aj tlačidlo Späť fungujú.
 *
 * CSS: themes/noi/modules/kalendar-podujati/component.scss
 */
(function () {
    'use strict';

    if (window.__kalendarPodujatiBound) {
        return;
    }
    window.__kalendarPodujatiBound = true;

    var DATA = null;

    function nacitajData() {
        var el = document.getElementById('kalData');
        if (!el) {
            return null;
        }
        try {
            return JSON.parse(el.textContent || '{}');
        } catch (e) {
            return null;
        }
    }

    // ── Pomocníci na dátumy (lokálne, bez timezone posunov) ──────────────────

    function naKluc(rok, mesiac0, den) {
        return rok + '-' + String(mesiac0 + 1).padStart(2, '0') + '-' + String(den).padStart(2, '0');
    }

    /** Rozloží "YYYY-MM" na [rok, mesiac0]; pri nezmysle vráti aktuálny mesiac. */
    function parseMesiac(raw) {
        var m = /^(\d{4})-(\d{2})$/.exec(raw || '');
        if (!m) {
            var t = new Date();
            return [t.getFullYear(), t.getMonth()];
        }
        return [parseInt(m[1], 10), parseInt(m[2], 10) - 1];
    }

    /**
     * Podujatia zasahujúce do daného dňa. Porovnávame reťazce YYYY-MM-DD — sú
     * lexikograficky usporiadané, takže netreba Date a odpadajú problémy s časovými pásmami.
     */
    function podujatiaNaDen(kluc) {
        var out = [];
        for (var i = 0; i < DATA.podujatia.length; i++) {
            var p = DATA.podujatia[i];
            if (p.f <= kluc && kluc <= p.d) {
                out.push(p);
            }
        }
        return out;
    }

    // ── Vykreslenie mriežky ─────────────────────────────────────────────────

    function vykresliMesiac(rok, mesiac0) {
        var telo = document.querySelector('[data-kal-telo]');
        var nav = document.querySelector('[data-kal-nav]');
        if (!telo || !nav || !DATA) {
            return;
        }

        // Bublina patrí ku konkrétnemu dňu — pri prekreslení mriežky by visela nad ničím.
        zavriBublinu();

        var prvy = new Date(rok, mesiac0, 1);
        var pocetDni = new Date(rok, mesiac0 + 1, 0).getDate();
        // getDay(): 0 = nedeľa. Chceme pondelok ako prvý stĺpec.
        var offset = (prvy.getDay() + 6) % 7;

        var bunky = [];
        for (var i = 0; i < offset; i++) {
            bunky.push(null);
        }
        for (var den = 1; den <= pocetDni; den++) {
            bunky.push(den);
        }
        while (bunky.length % 7 !== 0) {
            bunky.push(null);
        }

        var html = '';
        for (var r = 0; r < bunky.length; r += 7) {
            html += '<tr>';
            for (var c = 0; c < 7; c++) {
                html += bunkaHtml(rok, mesiac0, bunky[r + c]);
            }
            html += '</tr>';
        }
        telo.innerHTML = html;

        var nazovEl = document.querySelector('[data-kal-mesiac-nazov]');
        if (nazovEl) {
            nazovEl.textContent = DATA.mesiace[mesiac0] + ' ' + rok;
        }

        // Prepočítaj ciele šípok, aby fungovali aj po prelistovaní (a bez JS po reloade).
        var predchadzajuci = new Date(rok, mesiac0 - 1, 1);
        var nasledujuci = new Date(rok, mesiac0 + 1, 1);
        nastavSipku('[data-kal-prev]', predchadzajuci);
        nastavSipku('[data-kal-next]', nasledujuci);
        nav.setAttribute('data-mesiac', rok + '-' + String(mesiac0 + 1).padStart(2, '0'));
    }

    function bunkaHtml(rok, mesiac0, den) {
        if (den === null) {
            return '<td class="kalBunka kalBunka--prazdna"></td>';
        }

        var kluc = naKluc(rok, mesiac0, den);
        var akcie = podujatiaNaDen(kluc);

        var triedy = 'kalBunka';
        if (kluc === DATA.dnes) {
            triedy += ' kalBunka--dnes';
        }
        if (akcie.length) {
            triedy += ' kalBunka--maPodujatie';
        }

        var html = '<td class="' + triedy + '"><span class="kalBunka__cislo">' + den + '</span>';
        for (var i = 0; i < akcie.length; i++) {
            var p = akcie[i];
            var typTrieda = p.y === 'zahranicne' ? 'podujatieZahranicne' : 'podujatieDomace';
            // Už skončené podujatie stlmíme, nech je pri listovaní starších mesiacov
            // na prvý pohľad jasné, čo je archív. Rozhoduje koniec, nie začiatok.
            if (p.d < DATA.dnes) {
                typTrieda += ' is-minule';
            }

            // Vždy tlačidlo s bublinou — názov je v bunke orezaný, takže priamy skok na
            // web podujatia by používateľa poslal preč skôr, než sa dozvie, o čo ide.
            // Odkaz „Viac info ↗“ je až v bubline (otvorBublinu).
            html += '<button type="button" class="kalBunka__akcia ' + typTrieda + '"'
                + ' data-kal-akcia="' + esc(String(p.i)) + '"'
                + ' title="' + esc(p.t + ' (' + (p.l || '') + ')') + '">'
                + esc(p.t) + '</button>';
        }

        return html + '</td>';
    }

    function esc(s) {
        return String(s === null || s === undefined ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function nastavSipku(selector, datum) {
        var el = document.querySelector(selector);
        if (!el) {
            return;
        }
        var hodnota = datum.getFullYear() + '-' + String(datum.getMonth() + 1).padStart(2, '0');
        el.setAttribute('href', location.pathname + '?mesiac=' + hodnota);
        el.setAttribute('data-mesiac', hodnota);
    }

    // ── Bublina s detailom podujatia ────────────────────────────────────────

    var bublina = null;

    function zavriBublinu() {
        if (bublina) {
            bublina.remove();
            bublina = null;
        }
        var akt = document.querySelector('.kalBunka__akcia.is-otvorene');
        if (akt) {
            akt.classList.remove('is-otvorene');
            akt.setAttribute('aria-expanded', 'false');
        }
    }

    function otvorBublinu(tlacidlo, p) {
        zavriBublinu();

        var obal = document.querySelector('.kalPohlad--kalendar');
        if (!obal) {
            return;
        }

        // Texty posiela server už preložené (DATA.texty); SK je len poistka.
        var tx = DATA.texty || {};
        var typLabel = p.y === 'zahranicne' ? (tx.zahranicne || 'Zahraničné podujatie') : (tx.domace || 'Domáce podujatie');
        var html = ''
            + '<button type="button" class="kalBublina__zavri" aria-label="' + esc(tx.zavriet || 'Zavrieť') + '">&times;</button>'
            + '<span class="kalBublina__typ ' + (p.y === 'zahranicne' ? 'podujatieZahranicne' : 'podujatieDomace') + '">'
            + esc(typLabel) + '</span>'
            + '<h3 class="kalBublina__nazov">' + esc(p.t) + '</h3>'
            + '<p class="kalBublina__termin">' + esc(p.l || '') + '</p>';

        if (p.m) {
            html += '<p class="kalBublina__miesto">' + esc(p.m) + '</p>';
        }
        if (p.p) {
            html += '<p class="kalBublina__popis">' + esc(p.p) + '</p>';
        }
        if (p.u) {
            html += '<a class="kalBublina__odkaz" href="' + esc(p.u) + '" target="_blank" rel="noopener">'
                + esc(tx.viacInfo || 'Viac info') + ' ↗</a>';
        }

        var el = document.createElement('div');
        el.className = 'kalBublina';
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-label', p.t);
        el.innerHTML = html;
        obal.appendChild(el);
        bublina = el;

        // Menu „Pridať do kalendára“ sa tu nestavia znova — naklonuje sa z panela zoznamu.
        // Zoznam obsahuje všetky viditeľné podujatia (nadchádzajúce + archív), takže ku
        // každej položke mriežky sa nájde. Adresy tak vznikajú len raz, na serveri.
        vlozPridat(el, p.i, tlacidlo, obal);

        // Až po vložení klonu — umiestniBublinu() počíta s finálnou výškou bubliny.
        umiestniBublinu(el, tlacidlo, obal);

        tlacidlo.classList.add('is-otvorene');
        tlacidlo.setAttribute('aria-expanded', 'true');

        el.querySelector('.kalBublina__zavri').addEventListener('click', function () {
            zavriBublinu();
            tlacidlo.focus();
        });
    }

    /**
     * Vloží do bubliny kópiu ovládača „Pridať do kalendára“ zo zoznamu podujatí.
     * Ak sa nenájde (napr. keby sa zoznam prestal vykresľovať), bublina ostane funkčná
     * bez neho — je to doplnok, nie nosný obsah.
     */
    function vlozPridat(bublinaEl, id, tlacidlo, obal) {
        var zdroj = document.querySelector('.kalPohlad--zoznam [data-kal-pridat="' + String(id).replace(/"/g, '') + '"]');
        if (!zdroj) {
            return;
        }

        var klon = zdroj.cloneNode(true);
        // Klon dedí aj stav rozbalenia — v bubline chceme vždy začať zatvorené.
        klon.removeAttribute('open');
        // Nech sa z klonu nestane predloha pre ďalšie klonovanie.
        klon.removeAttribute('data-kal-pridat');
        klon.classList.add('kalPridat--vBubline');
        bublinaEl.appendChild(klon);

        // Menu je v bubline v toku, takže rozbalenie zmení jej výšku — bez prepočtu
        // by vyčnievala pod mriežku alebo by sedelo zle preklopenie nad tlačidlo.
        klon.addEventListener('toggle', function () {
            umiestniBublinu(bublinaEl, tlacidlo, obal);
        });
    }

    /**
     * Umiestni bublinu pod podujatie (alebo nad, ak by pretiekla dole) a udrží ju
     * v šírke kalendára — inak by pri krajných stĺpcoch vyliezla mimo obrazovky.
     */
    function umiestniBublinu(el, tlacidlo, obal) {
        var ro = obal.getBoundingClientRect();
        var rt = tlacidlo.getBoundingClientRect();
        var sirka = el.offsetWidth;
        var vyska = el.offsetHeight;

        var lavo = rt.left - ro.left + rt.width / 2 - sirka / 2;
        lavo = Math.max(8, Math.min(lavo, obal.clientWidth - sirka - 8));

        var hore = rt.bottom - ro.top + 8;
        var nadTlacidlom = hore + vyska > obal.clientHeight && (rt.top - ro.top) > vyska + 16;
        if (nadTlacidlom) {
            hore = rt.top - ro.top - vyska - 8;
        }

        el.style.left = Math.round(lavo) + 'px';
        el.style.top = Math.round(hore) + 'px';
        el.classList.toggle('kalBublina--nad', nadTlacidlom);
    }

    /** Podujatie podľa ID z data-kal-akcia (rovnaké číslo dáva server aj bunkaHtml). */
    function najdiPodujatie(id) {
        if (!DATA || !DATA.podujatia || id === null) {
            return null;
        }
        for (var i = 0; i < DATA.podujatia.length; i++) {
            if (String(DATA.podujatia[i].i) === String(id)) {
                return DATA.podujatia[i];
            }
        }
        return null;
    }

    function initBublina() {
        // Delegovaný listener — mriežka sa prekresľuje, priame listenery by sa stratili.
        document.addEventListener('click', function (event) {
            var tlacidlo = event.target.closest ? event.target.closest('[data-kal-akcia]') : null;

            if (tlacidlo) {
                event.preventDefault();
                var p = najdiPodujatie(tlacidlo.getAttribute('data-kal-akcia'));
                if (!p) {
                    return;
                }
                // Druhý klik na to isté podujatie bublinu zavrie.
                if (tlacidlo.classList.contains('is-otvorene')) {
                    zavriBublinu();
                } else {
                    otvorBublinu(tlacidlo, p);
                }
                return;
            }

            // Klik mimo bubliny ju zavrie; klik dovnútra (napr. na odkaz) nechá tak.
            if (bublina && !bublina.contains(event.target)) {
                zavriBublinu();
            }
        });

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && bublina) {
                var akt = document.querySelector('.kalBunka__akcia.is-otvorene');
                zavriBublinu();
                if (akt) {
                    akt.focus();
                }
            }
        });
    }

    /**
     * Doplnky k natívnemu <details class="kalPridat">: zatvorenie klikom mimo a Escape.
     * Samotné rozbaľovanie rieši prehliadač, takže bez JS to funguje tiež.
     *
     * Registruje sa PRED initBublina() — pri Escape musí najprv zaniknúť menu a až
     * druhým stlačením bublina. Preto stopImmediatePropagation(): oba listenery visia
     * na `document`, takže sa poradie dá riadiť len takto.
     */
    function initPridat() {
        function otvorene() {
            return document.querySelectorAll('details.kalPridat[open]');
        }

        function zavriOkrem(vynimka) {
            Array.prototype.forEach.call(otvorene(), function (d) {
                if (d !== vynimka) {
                    d.removeAttribute('open');
                }
            });
        }

        document.addEventListener('click', function (event) {
            var vnutri = event.target.closest ? event.target.closest('details.kalPridat') : null;
            zavriOkrem(vnutri);
        });

        document.addEventListener('keydown', function (event) {
            if (event.key !== 'Escape') {
                return;
            }
            var zoznam = otvorene();
            if (!zoznam.length) {
                return;
            }
            event.stopImmediatePropagation();
            Array.prototype.forEach.call(zoznam, function (d) {
                d.removeAttribute('open');
                var spust = d.querySelector('.kalPridat__spust');
                if (spust) {
                    spust.focus();
                }
            });
        });
    }

    // ── Inicializácia ───────────────────────────────────────────────────────

    function initMesiace() {
        var nav = document.querySelector('[data-kal-nav]');
        if (!nav || !DATA || !DATA.podujatia) {
            return;
        }

        function prejdiNa(hodnota, pushnut) {
            var mp = parseMesiac(hodnota);
            vykresliMesiac(mp[0], mp[1]);
            if (pushnut) {
                history.pushState({ mesiac: hodnota }, '', location.pathname + '?mesiac=' + hodnota);
            }
        }

        ['[data-kal-prev]', '[data-kal-next]'].forEach(function (sel) {
            var el = document.querySelector(sel);
            if (!el) {
                return;
            }
            el.addEventListener('click', function (event) {
                // Ctrl/cmd/stredný klik nechaj prehliadaču — používateľ chce nové okno.
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
                    return;
                }
                event.preventDefault();
                prejdiNa(el.getAttribute('data-mesiac'), true);
            });
        });

        // Tlačidlo Späť/Dopredu v prehliadači
        window.addEventListener('popstate', function () {
            var param = new URLSearchParams(location.search).get('mesiac');
            prejdiNa(param, false);
        });

        // Prekresli hneď — zjednotí server-side a klientsky výstup a nastaví data-mesiac
        // na šípkach, aby prvý klik vedel, kam ide.
        prejdiNa(nav.getAttribute('data-mesiac'), false);
    }

    function initPrepinac() {
        var prepinac = document.querySelector('.kalPrepinac');
        if (!prepinac) {
            return;
        }

        var tlacidla = prepinac.querySelectorAll('[data-kal-view]');
        var panely = document.querySelectorAll('[data-kal-panel]');
        if (!tlacidla.length || !panely.length) {
            return;
        }

        // Skrývanie zapneme až teraz — dovtedy je všetko viditeľné aj bez JS.
        document.documentElement.classList.add('js-kal');

        function prepni(view) {
            Array.prototype.forEach.call(panely, function (panel) {
                panel.classList.toggle('active', panel.getAttribute('data-kal-panel') === view);
            });
            Array.prototype.forEach.call(tlacidla, function (btn) {
                var je = btn.getAttribute('data-kal-view') === view;
                btn.classList.toggle('active', je);
                btn.setAttribute('aria-selected', je ? 'true' : 'false');
            });
        }

        Array.prototype.forEach.call(tlacidla, function (btn) {
            btn.setAttribute('type', 'button');
            btn.addEventListener('click', function () {
                prepni(btn.getAttribute('data-kal-view'));
            });
        });

        if (!document.querySelector('[data-kal-panel].active')) {
            prepni(panely[0].getAttribute('data-kal-panel'));
        }
    }

    function initArchiv() {
        var hlavicky = document.querySelectorAll('[data-kal-rok]');
        Array.prototype.forEach.call(hlavicky, function (btn) {
            var obsah = document.getElementById('kal-rok-' + btn.getAttribute('data-kal-rok'));
            if (!obsah) {
                return;
            }
            btn.addEventListener('click', function () {
                var otvorene = btn.getAttribute('aria-expanded') === 'true';
                btn.setAttribute('aria-expanded', otvorene ? 'false' : 'true');
                obsah.hidden = otvorene;
            });
        });
    }

    function init() {
        DATA = nacitajData();
        initPrepinac();
        initArchiv();
        initMesiace();
        // Pred initBublina() — pozri poznámku o poradí Escape listenerov v initPridat().
        initPridat();
        initBublina();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
