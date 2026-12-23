/**
 * AdminButtonLoading — loader na admin tlačidlách po kliknutí.
 *
 * Rieši dve veci naraz: používateľ vidí, že sa niečo deje (na pomalších stránkach
 * admin po kliknutí dlho mlčí), a nedá sa odoslať formulár dvakrát.
 *
 * Zapína sa LEN tam, kde po kliknutí naozaj príde nová stránka:
 *   - odkazy (`a[href]`) mimo nového okna, kotiev a mailto/tel,
 *   - odosielanie formulára — počúva sa `submit`, nie klik, takže loader nenaskočí,
 *     keď prehliadač zastaví odoslanie na HTML5 validácii.
 *
 * Zámerne NEreaguje na `button[type="button"]` (prepínače, „pridať riadok“ a spol.):
 * tam po kliknutí nič nenavigujeme a loader by sa točil donekonečna. Rovnako sa
 * vynecháva `.js-status-toggle`, ktorý si vlastný loader riadi sám cez AJAX.
 * Únikový ventil pre výnimky: `data-no-loader` na prvku alebo na formulári.
 *
 * Auto-init na DOMContentLoaded; pre dynamicky doplnený obsah netreba nič — počúva
 * sa delegovane na dokumente.
 */
window.AdminButtonLoading = (function () {
    'use strict';

    var TRIEDA = 'is-loading';

    // Poistka: keď sa navigácia nezačne (zrušený download, stiahnutie súboru,
    // prerušené spojenie), tlačidlo sa po chvíli odomkne samo.
    var TIMEOUT_MS = 15000;

    function jeVylucene(el) {
        return !el
            || el.hasAttribute('data-no-loader')
            || el.classList.contains('js-status-toggle')
            || el.classList.contains(TRIEDA)
            || el.closest('[data-no-loader]') !== null;
    }

    function zapni(el) {
        if (jeVylucene(el)) {
            return;
        }
        el.classList.add(TRIEDA);

        // `pointer-events:none` z CSS zabráni druhému kliknutiu myšou, klávesnica
        // ho ale obíde — `aria-disabled` navyše povie odčítaču obrazovky, čo sa deje.
        el.setAttribute('aria-disabled', 'true');

        window.setTimeout(function () { vypni(el); }, TIMEOUT_MS);
    }

    function vypni(el) {
        el.classList.remove(TRIEDA);
        el.removeAttribute('aria-disabled');
    }

    function vypniVsetky() {
        var prvky = document.querySelectorAll('.' + TRIEDA);
        for (var i = 0; i < prvky.length; i++) {
            // Status toggle si svoj loader riadi sám — jeho stav nepatrí nám.
            if (!prvky[i].classList.contains('js-status-toggle')) {
                vypni(prvky[i]);
            }
        }
    }

    /** Klik, ktorý otvára stránku inde (nové okno, stiahnutie) alebo vôbec nenaviguje. */
    function jeObycajnaNavigacia(e, odkaz) {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.defaultPrevented) {
            return false;
        }
        if (odkaz.target && odkaz.target !== '_self') {
            return false;
        }
        if (odkaz.hasAttribute('download')) {
            return false;
        }

        var href = odkaz.getAttribute('href') || '';
        if (href === '' || href.charAt(0) === '#') {
            return false;
        }
        if (/^(javascript|mailto|tel):/i.test(href)) {
            return false;
        }

        // Odkaz na to isté miesto len s inou kotvou stránku nenačíta.
        return !(odkaz.hash && odkaz.pathname === window.location.pathname
            && odkaz.search === window.location.search);
    }

    function naKlik(e) {
        // Ktorýkoľvek odkaz, ktorý vyzerá ako tlačidlo — moduly si triedy pomenúvajú
        // po svojom (.ce-btn, .etBtn…), takže sa nedá vymenovať konečný zoznam.
        // Bežné textové odkazy v obsahu vynechávame: pri nich loader nikto nečaká
        // a `pointer-events:none` by len prekážal.
        var odkaz = e.target.closest ? e.target.closest('a') : null;
        if (!odkaz || !vyzeraAkoTlacidlo(odkaz) || !jeObycajnaNavigacia(e, odkaz)) {
            return;
        }
        zapni(odkaz);
    }

    /** Odkaz štýlovaný ako tlačidlo — podľa triedy s „btn“ v názve alebo .button. */
    function vyzeraAkoTlacidlo(el) {
        return /(^|[\s-])(button|btn)([\s-]|$)/i.test(el.className || '');
    }

    function naSubmit(e) {
        var form = e.target;
        if (!form || form.hasAttribute('data-no-loader')) {
            return;
        }

        // `onsubmit="return confirm(...)"` beží skôr než tento delegovaný handler
        // a pri odmietnutí len zruší predvolenú akciu — event bublá ďalej. Bez tejto
        // kontroly by loader naskočil aj po kliknutí na „Nie“ v potvrdzovacom okne.
        if (e.defaultPrevented) {
            return;
        }

        // `submitter` povie, ktoré tlačidlo formulár odoslalo (Uložiť vs. Zmazať);
        // staršie prehliadače ho nemajú, tam padáme na prvé submit tlačidlo.
        var btn = e.submitter || form.querySelector('button[type="submit"], input[type="submit"], button:not([type])');
        if (btn) {
            zapni(btn);
        }
    }

    function init() {
        document.addEventListener('click', naKlik);
        document.addEventListener('submit', naSubmit);

        // Návrat tlačidlom Späť vracia stránku z bfcache aj s loaderom zamrznutým
        // v pôvodnom stave — vtedy ho treba zhasnúť, inak tlačidlo ostane mŕtve.
        window.addEventListener('pageshow', function (e) {
            if (e.persisted) {
                vypniVsetky();
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    return { zapni: zapni, vypni: vypni, vypniVsetky: vypniVsetky };
})();
