/**
 * Zdieľanie otázok Online poradne (šablóna `online-poradna/_share.twig`).
 *
 *  - `[data-op-copy]`  — skopíruje odkaz do schránky a na chvíľu ukáže „Odkaz skopírovaný“.
 *  - `[data-op-share]` — natívne zdieľanie systému (`navigator.share`). Na telefóne tak
 *    ponúkne Instagram, Messenger a ďalšie aplikácie, ktoré webový „share“ odkaz nemajú.
 *    Tlačidlo je v HTML `hidden` a odkryje sa, len keď to prehliadač vie.
 *
 * Kliky sa chytajú delegovane na `document`, takže fungujú aj na kartách, ktoré
 * dočíta poradna-load-more-v1.js.
 */
(function () {
    'use strict';

    var KOPIROVAT = '[data-op-copy]';
    var ZDIELAT = '[data-op-share]';

    function odkryNativne(koren) {
        if (typeof navigator.share !== 'function') {
            return;
        }
        var tlacidla = (koren || document).querySelectorAll(ZDIELAT);
        for (var i = 0; i < tlacidla.length; i++) {
            tlacidla[i].hidden = false;
        }
    }

    function skopiruj(text) {
        if (navigator.clipboard && window.isSecureContext) {
            // Clipboard API vie odmietnuť (chýbajúce povolenie) — vtedy záloha.
            return navigator.clipboard.writeText(text).catch(function () {
                return skopirujStaro(text);
            });
        }

        return skopirujStaro(text);
    }

    // Záloha pre http:// a staršie prehliadače.
    function skopirujStaro(text) {
        return new Promise(function (resolve, reject) {
            var pole = document.createElement('textarea');
            pole.value = text;
            pole.setAttribute('readonly', '');
            pole.style.position = 'fixed';
            pole.style.opacity = '0';
            document.body.appendChild(pole);
            pole.select();
            try {
                document.execCommand('copy') ? resolve() : reject();
            } catch (e) {
                reject(e);
            } finally {
                document.body.removeChild(pole);
            }
        });
    }

    function potvrd(tlacidlo, text) {
        var stitok = tlacidlo.querySelector('[data-op-copy-label]');
        if (!stitok) {
            return;
        }
        if (!stitok.hasAttribute('data-original')) {
            stitok.setAttribute('data-original', stitok.textContent);
        }
        stitok.textContent = text;
        tlacidlo.classList.add('is-done');

        clearTimeout(tlacidlo._opTimer);
        tlacidlo._opTimer = setTimeout(function () {
            stitok.textContent = stitok.getAttribute('data-original');
            tlacidlo.classList.remove('is-done');
        }, 2500);
    }

    document.addEventListener('click', function (e) {
        var kopia = e.target.closest(KOPIROVAT);
        if (kopia) {
            e.preventDefault();
            skopiruj(kopia.getAttribute('data-op-copy')).then(
                function () { potvrd(kopia, 'Odkaz skopírovaný'); },
                function () { potvrd(kopia, 'Nepodarilo sa skopírovať'); }
            );
            return;
        }

        var nativne = e.target.closest(ZDIELAT);
        if (nativne && typeof navigator.share === 'function') {
            e.preventDefault();
            navigator.share({
                title: nativne.getAttribute('data-title') || document.title,
                url: nativne.getAttribute('data-url') || location.href
            }).catch(function () { /* zrušené používateľom */ });
        }
    });

    // Dočítané karty prídu neskôr — stráži ich MutationObserver na zozname.
    function sleduj() {
        odkryNativne(document);
        var zoznam = document.getElementById('opQuestionsList');
        if (zoznam && typeof navigator.share === 'function' && 'MutationObserver' in window) {
            new MutationObserver(function () { odkryNativne(zoznam); })
                .observe(zoznam, { childList: true });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', sleduj);
    } else {
        sleduj();
    }
})();
