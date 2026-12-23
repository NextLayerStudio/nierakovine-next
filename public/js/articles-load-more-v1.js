/**
 * Dočítanie ďalších článkov bez obnovenia stránky.
 *
 * Tlačidlo vykresľuje `article/loadMore.twig`, dávku dodáva modulová routa
 * `articles/more`. Keď profil zadá `href` (napr. archív), je z tlačidla odkaz a bez JS
 * funguje ďalej; bez `href` je to `<button>`. Preto sa tu nikde nepredpokladá, že prvok
 * má `href` ani že leží v zozname článkov.
 */
(function () {
    'use strict';

    var TLACIDLO = '[data-articles-more]';

    function pridajParametre(endpoint, offset, limit) {
        // Endpoint už môže niesť `?sekcia=…` z path(), preto sa oddeľovač vyberá.
        var oddelovac = endpoint.indexOf('?') === -1 ? '?' : '&';
        return endpoint + oddelovac + 'offset=' + offset + '&limit=' + limit;
    }

    function init() {
        var odkaz = document.querySelector(TLACIDLO);
        if (!odkaz) return;

        var zoznam = document.querySelector(odkaz.getAttribute('data-articles-more'));
        if (!zoznam) return;

        var endpoint = odkaz.getAttribute('data-endpoint');
        if (!endpoint) return;

        var davka = parseInt(odkaz.getAttribute('data-batch'), 10) || 4;
        var offset = parseInt(odkaz.getAttribute('data-offset'), 10) || 0;
        var archiv = odkaz.getAttribute('href');
        var jeTlacidlo = odkaz.tagName === 'BUTTON';
        var povodnyText = odkaz.textContent.trim();
        var nacitava = false;

        // Kotva je prvok, PRED ktorý sa dopisuje — ale len ak je priamym dieťaťom
        // zoznamu. Keď tlačidlo stojí mimo zoznamu (vlastný obal pod výpisom),
        // insertBefore() by spadlo na NotFoundError, preto sa v tom prípade pripája
        // na koniec zoznamu.
        var obalTlacidla = odkaz.closest('p') || odkaz;
        var kotva = obalTlacidla.parentNode === zoznam ? obalTlacidla : null;

        odkaz.addEventListener('click', function (e) {
            e.preventDefault();
            if (nacitava) return;

            nacitava = true;
            odkaz.textContent = 'Načítavam…';
            odkaz.setAttribute('aria-busy', 'true');
            if (jeTlacidlo) odkaz.disabled = true;

            fetch(pridajParametre(endpoint, offset, davka), {
                headers: { 'X-Requested-With': 'XMLHttpRequest' }
            })
                .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
                .then(function (data) {
                    if (data.html) {
                        // Vloženie cez pomocný obal, nech ostane HTML článkov nedotknuté.
                        var obal = document.createElement('div');
                        obal.innerHTML = data.html;
                        while (obal.firstChild) {
                            if (kotva) {
                                zoznam.insertBefore(obal.firstChild, kotva);
                            } else {
                                zoznam.appendChild(obal.firstChild);
                            }
                        }
                    }

                    offset += data.count || 0;
                    odkaz.setAttribute('data-offset', String(offset));

                    if (!data.hasMore) {
                        // Preč ide celý obal, nech po dočítaní nezostane prázdny pás.
                        var naOdstranenie = odkaz.parentNode && odkaz.parentNode.id === 'loadMoreWrap'
                            ? odkaz.parentNode
                            : odkaz;
                        naOdstranenie.remove();
                        return;
                    }

                    odkaz.textContent = povodnyText;
                })
                .catch(function () {
                    odkaz.textContent = povodnyText;
                    // Keď dočítanie zlyhá a profil zadal archív, nechávame návštevníkovi
                    // pôvodnú cestu. Bez neho tlačidlo len ožije na ďalší pokus.
                    if (archiv && archiv !== '#') {
                        window.location.href = archiv;
                    }
                })
                .finally(function () {
                    nacitava = false;
                    odkaz.removeAttribute('aria-busy');
                    if (jeTlacidlo) odkaz.disabled = false;
                });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
