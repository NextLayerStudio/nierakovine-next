/**
 * Filtrovanie a zoraďovanie admin tabuliek — čisto klientske.
 *
 * Aktivuje sa len tam, kde je to explicitne vyžiadané, aby to nezasiahlo ostatné
 * admin tabuľky v projekte:
 *
 *   <input class="js-table-filter" data-table="#mojaTabulka">
 *   <table id="mojaTabulka" class="tableList" data-table-sort>
 *       <thead><tr><th data-sort="text">Názov</th><th data-sort="date">Termín</th>
 *                  <th data-sort="none">Akcie</th></tr></thead>
 *
 * data-sort:  text | number | date | none  (bez atribútu = text)
 * Hodnotu na porovnanie berie z `data-sort-value` na <td>, inak z textu bunky —
 * vďaka tomu sa dá dátum zoradiť chronologicky, hoci sa zobrazuje ako d.m.Y.
 */
(function () {
    'use strict';

    if (window.__adminTableToolsBound) {
        return;
    }
    window.__adminTableToolsBound = true;

    function riadky(tabulka) {
        var telo = tabulka.tBodies[0];
        return telo ? Array.prototype.slice.call(telo.rows) : [];
    }

    // ── Filtrovanie ─────────────────────────────────────────────────────────

    function initFilter(input) {
        var tabulka = document.querySelector(input.getAttribute('data-table'));
        if (!tabulka) {
            return;
        }

        // `data-count` je voliteľné. Prázdny reťazec sa nesmie poslať do querySelector —
        // hodí SyntaxError a celá inicializácia filtra sa preruší ešte pred naviazaním
        // poslucháča, takže hľadanie potom nerobí vôbec nič.
        var pocetSelector = input.getAttribute('data-count');
        var pocet = pocetSelector ? document.querySelector(pocetSelector) : null;

        function filtruj() {
            var dopyt = input.value.trim().toLowerCase();
            var vidno = 0;

            riadky(tabulka).forEach(function (tr) {
                var zhoda = dopyt === '' || tr.textContent.toLowerCase().indexOf(dopyt) !== -1;
                tr.hidden = !zhoda;
                if (zhoda) {
                    vidno++;
                }
            });

            if (pocet) {
                pocet.textContent = vidno;
            }
        }

        input.addEventListener('input', filtruj);
        // Esc vyčistí pole
        input.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && input.value !== '') {
                input.value = '';
                filtruj();
            }
        });
        filtruj();
    }

    // ── Filtre po stĺpcoch ──────────────────────────────────────────────────
    //
    //   <button type="button" class="button" data-filters-toggle aria-controls="mojFilter">Filter</button>
    //   <form id="mojFilter" class="js-table-filters" data-table="#mojaTabulka" data-count="#pocet" hidden>
    //       <input  data-filter-col="*">                        — celý riadok
    //       <input  data-filter-col="1">                        — obsahuje (text bunky)
    //       <select data-filter-col="4" data-filter-match="exact"> — presná zhoda
    //       <button type="reset">Zrušiť filter</button>
    //   </form>
    //
    // Hodnotu bunky berie z `data-filter-value` na <td>, inak z textu bunky — tak sa
    // dá filtrovať aj stĺpec, v ktorom je len ikona. Hľadá sa bez ohľadu na diakritiku
    // a veľkosť písmen. Stav sa pamätá v sessionStorage, aby po návrate z editácie
    // záznamu filter ostal.

    function normalizuj(text) {
        return String(text).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
    }

    function hodnotaBunky(tr, index) {
        var td = tr.cells[index];
        if (!td) {
            return '';
        }
        var raw = td.getAttribute('data-filter-value');
        return normalizuj(raw === null ? td.textContent : raw);
    }

    function initFilterGroup(form) {
        var tabulka = document.querySelector(form.getAttribute('data-table'));
        if (!tabulka) {
            return;
        }

        var pocetSelector = form.getAttribute('data-count');
        var pocet = pocetSelector ? document.querySelector(pocetSelector) : null;
        var polia = Array.prototype.slice.call(form.querySelectorAll('[data-filter-col]'));
        var prepinace = form.id
            ? Array.prototype.slice.call(document.querySelectorAll('[data-filters-toggle][aria-controls="' + form.id + '"]'))
            : [];
        var kluc = 'adminTableFilters:' + location.pathname + ':' + (form.id || form.getAttribute('data-table'));

        function ulozStav() {
            var stav = {};
            polia.forEach(function (pole, i) {
                if (pole.value !== '') {
                    stav[i] = pole.value;
                }
            });
            try {
                sessionStorage.setItem(kluc, JSON.stringify(stav));
            } catch (e) { /* súkromné okno — filter len nebude pamätaný */ }
        }

        function filtruj() {
            var aktivne = polia
                .filter(function (pole) { return pole.value.trim() !== ''; })
                .map(function (pole) {
                    return {
                        stlpec: pole.getAttribute('data-filter-col'),
                        presne: pole.getAttribute('data-filter-match') === 'exact',
                        dopyt: normalizuj(pole.value)
                    };
                });
            var vidno = 0;

            riadky(tabulka).forEach(function (tr) {
                var zhoda = aktivne.every(function (f) {
                    var hodnota = f.stlpec === '*' ? normalizuj(tr.textContent) : hodnotaBunky(tr, parseInt(f.stlpec, 10));
                    return f.presne ? hodnota === f.dopyt : hodnota.indexOf(f.dopyt) !== -1;
                });
                tr.hidden = !zhoda;
                if (zhoda) {
                    vidno++;
                }
            });

            if (pocet) {
                pocet.textContent = vidno;
            }

            // Na tlačidle je vidieť, že filter zužuje zoznam, aj keď je panel zavretý.
            prepinace.forEach(function (btn) {
                var badge = btn.querySelector('[data-filters-count]');
                if (badge) {
                    badge.textContent = aktivne.length ? '(' + aktivne.length + ')' : '';
                }
                btn.classList.toggle('is-active', aktivne.length > 0);
            });

            ulozStav();
            return aktivne.length;
        }

        function nastavPanel(otvor) {
            form.hidden = !otvor;
            prepinace.forEach(function (btn) {
                btn.setAttribute('aria-expanded', otvor ? 'true' : 'false');
            });
            if (otvor && polia[0]) {
                polia[0].focus();
            }
        }

        try {
            var ulozene = JSON.parse(sessionStorage.getItem(kluc) || '{}');
            Object.keys(ulozene).forEach(function (i) {
                if (polia[i]) {
                    polia[i].value = ulozene[i];
                }
            });
        } catch (e) { /* bez uloženého stavu */ }

        polia.forEach(function (pole) {
            pole.addEventListener(pole.tagName === 'SELECT' ? 'change' : 'input', filtruj);
            pole.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' && pole.value !== '') {
                    pole.value = '';
                    filtruj();
                }
            });
        });

        // Enter v poli nesmie odoslať formulár (stránka by sa znovu načítala).
        form.addEventListener('submit', function (e) { e.preventDefault(); });
        // `reset` vyprázdni polia až po udalosti, preto filtrovanie odložíme.
        form.addEventListener('reset', function () { setTimeout(filtruj, 0); });

        prepinace.forEach(function (btn) {
            btn.addEventListener('click', function () {
                nastavPanel(form.hidden);
            });
        });

        // S uloženým filtrom sa panel otvorí sám — skryté riadky bez viditeľného
        // dôvodu by vyzerali ako strata dát.
        if (filtruj() > 0) {
            form.hidden = false;
            prepinace.forEach(function (btn) { btn.setAttribute('aria-expanded', 'true'); });
        }
    }

    // ── Zoraďovanie ─────────────────────────────────────────────────────────

    function hodnota(tr, index, typ) {
        var td = tr.cells[index];
        if (!td) {
            return typ === 'number' || typ === 'date' ? 0 : '';
        }

        var raw = td.getAttribute('data-sort-value');
        if (raw === null) {
            raw = td.textContent;
        }
        raw = raw.trim();

        if (typ === 'number') {
            var n = parseFloat(raw.replace(',', '.').replace(/[^\d.-]/g, ''));
            return isNaN(n) ? 0 : n;
        }
        if (typ === 'date') {
            // data-sort-value je ISO (YYYY-MM-DD) — porovnateľné ako reťazec.
            return raw;
        }

        return raw.toLowerCase();
    }

    function initSort(tabulka) {
        var hlavicky = tabulka.querySelectorAll('thead th');

        Array.prototype.forEach.call(hlavicky, function (th, index) {
            var typ = th.getAttribute('data-sort') || 'text';
            if (typ === 'none') {
                return;
            }

            th.classList.add('is-sortable');
            th.setAttribute('tabindex', '0');
            th.setAttribute('role', 'button');

            function zorad() {
                var smerAsc = th.getAttribute('data-smer') !== 'asc';

                var zoznam = riadky(tabulka);
                zoznam.sort(function (a, b) {
                    var va = hodnota(a, index, typ);
                    var vb = hodnota(b, index, typ);
                    if (va < vb) { return smerAsc ? -1 : 1; }
                    if (va > vb) { return smerAsc ? 1 : -1; }
                    return 0;
                });

                var telo = tabulka.tBodies[0];
                zoznam.forEach(function (tr) { telo.appendChild(tr); });

                Array.prototype.forEach.call(hlavicky, function (iny) {
                    iny.removeAttribute('data-smer');
                    iny.removeAttribute('aria-sort');
                });
                th.setAttribute('data-smer', smerAsc ? 'asc' : 'desc');
                th.setAttribute('aria-sort', smerAsc ? 'ascending' : 'descending');
            }

            th.addEventListener('click', zorad);
            th.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    zorad();
                }
            });
        });
    }

    function init() {
        document.querySelectorAll('.js-table-filter').forEach(initFilter);
        document.querySelectorAll('.js-table-filters').forEach(initFilterGroup);
        document.querySelectorAll('[data-table-sort]').forEach(initSort);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
