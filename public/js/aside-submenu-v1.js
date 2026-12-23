/**
 * Zbalenie bočného zoznamu podstránok na úzkych obrazovkách.
 *
 * Šablóna vykreslí `<details … open data-collapse-below="1024">`, teda ROZBALENÝ.
 * Bez JavaScriptu tak zostane zoznam otvorený — presne ako pred zavedením tejto
 * funkcie — a nikomu sa obsah nestratí. Tento skript ho pod uvedenou šírkou zavrie
 * a nad ňou zase otvorí; na desktope je `<summary>` skryté cez CSS, takže tam nie je
 * čo ovládať.
 *
 * Prečo nie `<details>` bez `open` a otváranie cez CSS: obsah zavretého `<details>`
 * skrýva prehliadač sám a spoľahlivo sa to neprebíja — v novších verziách cez
 * `::details-content`, v starších inak. Jeden atribút navyše je lacnejší než pravidlo,
 * ktoré niekde tichu prestane platiť.
 *
 * Vlastný stav používateľa sa nešliape: keď si zoznam na mobile otvorí ručne, skript
 * doň zasiahne až pri skutočnej zmene šírky (prechod cez hranicu), nie pri každom
 * prekreslení.
 */
(function () {
    'use strict';

    if (window.__asideSubmenuCollapseBound) {
        return;
    }
    window.__asideSubmenuCollapseBound = true;

    function bind(box) {
        var below = parseInt(box.getAttribute('data-collapse-below'), 10);
        if (!below || box.dataset.collapseBound === '1') {
            return;
        }
        box.dataset.collapseBound = '1';

        var mq = window.matchMedia('(max-width: ' + (below - 1) + 'px)');

        var apply = function (matches) {
            if (matches) {
                box.removeAttribute('open');
            } else {
                box.setAttribute('open', '');
            }
        };

        apply(mq.matches);

        // `addEventListener` na MediaQueryList nemá Safari < 14; `addListener` je
        // zastarané, ale funguje všade. Skúšame moderné, padáme na staré.
        if (typeof mq.addEventListener === 'function') {
            mq.addEventListener('change', function (e) { apply(e.matches); });
        } else if (typeof mq.addListener === 'function') {
            mq.addListener(function (e) { apply(e.matches); });
        }
    }

    function init() {
        var boxes = document.querySelectorAll('details[data-collapse-below]');
        Array.prototype.forEach.call(boxes, bind);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
}());
