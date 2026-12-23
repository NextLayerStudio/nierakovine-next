/**
 * Dočítanie ďalších otázok v Online poradni bez obnovenia stránky.
 *
 * Tlačidlo vykresľuje `online-poradna/_questionsLoadMore.twig`, dávku dodáva routa
 * `online-poradna/otazky`. Kontrakt odpovede (`{html, count, hasMore}`) je zhodný
 * s dočítavaním článkov, len atribúty sú iné — sesterský skript je
 * `modules/articles/assets/js/articles-load-more-v1.js`.
 *
 * Endpoint už nesie aktuálny filter, takže sa dočítavajú otázky z toho istého výberu,
 * aký si návštevník nastavil.
 */
(function () {
    'use strict';

    var TLACIDLO = '[data-poradna-more]';

    function pridajParametre(endpoint, offset, limit) {
        // Endpoint už môže niesť `?diagnoza=…` z path(), preto sa oddeľovač vyberá.
        var oddelovac = endpoint.indexOf('?') === -1 ? '?' : '&';
        return endpoint + oddelovac + 'offset=' + offset + '&limit=' + limit;
    }

    function init() {
        var tlacidlo = document.querySelector(TLACIDLO);
        if (!tlacidlo) return;

        var zoznam = document.querySelector(tlacidlo.getAttribute('data-poradna-more'));
        if (!zoznam) return;

        var endpoint = tlacidlo.getAttribute('data-endpoint');
        if (!endpoint) return;

        var davka = parseInt(tlacidlo.getAttribute('data-batch'), 10) || 10;
        var offset = parseInt(tlacidlo.getAttribute('data-offset'), 10) || 0;
        var povodnyText = tlacidlo.textContent.trim();
        var nacitava = false;

        tlacidlo.addEventListener('click', function (e) {
            e.preventDefault();
            if (nacitava) return;

            nacitava = true;
            tlacidlo.textContent = 'Načítavam otázky…';
            tlacidlo.setAttribute('aria-busy', 'true');
            tlacidlo.disabled = true;

            fetch(pridajParametre(endpoint, offset, davka), {
                headers: { 'X-Requested-With': 'XMLHttpRequest' }
            })
                .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
                .then(function (data) {
                    if (data.html) {
                        // Vloženie cez pomocný obal, nech ostane HTML položiek nedotknuté.
                        var obal = document.createElement('div');
                        obal.innerHTML = data.html;
                        while (obal.firstChild) {
                            zoznam.appendChild(obal.firstChild);
                        }
                    }

                    offset += data.count || 0;
                    tlacidlo.setAttribute('data-offset', String(offset));

                    if (!data.hasMore) {
                        // Preč ide celý obal, nech po dočítaní nezostane prázdny pás.
                        var naOdstranenie = tlacidlo.parentNode && tlacidlo.parentNode.id === 'opMoreWrap'
                            ? tlacidlo.parentNode
                            : tlacidlo;
                        naOdstranenie.remove();
                        return;
                    }

                    tlacidlo.textContent = povodnyText;
                })
                .catch(function () {
                    // Bez archívu ako záložnej cesty ostáva len skúsiť znova.
                    tlacidlo.textContent = povodnyText;
                })
                .finally(function () {
                    nacitava = false;
                    tlacidlo.removeAttribute('aria-busy');
                    tlacidlo.disabled = false;
                });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
