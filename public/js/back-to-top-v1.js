/**
 * Tlačidlo „Späť hore" — objaví sa vpravo dole, keď je návštevník hlboko v stránke.
 *
 * Načítava sa cez register_module_js('menu') z menuTemplate.twig, teda na každej
 * stránke, ktorá renderuje štandardné menu — rovnako ako menu-toggle-v1.js.
 *
 * Markup si robí skript sám a do šablóny nepridáva nič. Bez JavaScriptu je tlačidlo
 * aj tak nepoužiteľné (nemalo by čo robiť), takže serverom vykreslený prvok by na
 * stránke len visel. Vďaka tomu ho dostane každý profil bez zásahu do jeho šablón.
 *
 * CSS: `.backToTop` v modules/menu/assets/base.scss (farby si prebíja téma).
 */
(function () {
    'use strict';

    if (window.__backToTopBound) {
        return;
    }
    window.__backToTopBound = true;

    // Tlačidlo má zmysel až vtedy, keď je cesta späť naozaj dlhá. Prah je viazaný na
    // výšku okna, nie na pevný počet pixelov — na mobile je „hlboko" niečo iné než
    // na monitore.
    var THRESHOLD_FACTOR = 1.5;

    var button = null;
    var visible = false;
    var ticking = false;

    function create() {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'backToTop';
        // Text z `window.scI18n` (vypíše ho renderModuleJs), slovenský originál ako fallback —
        // widget si tlačidlo vyrába sám, takže ho nemá odkiaľ preložiť.
        var label = (window.scI18n && window.scI18n.backToTop) || 'Späť hore';
        button.setAttribute('aria-label', label);
        button.setAttribute('title', label);
        button.hidden = true;
        button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"'
            + ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
            + '<path d="M12 19V5M5 12l7-7 7 7"/></svg>';

        button.addEventListener('click', function () {
            // Kto má v systéme obmedzené animácie, dostane skok bez plynulého rolovania.
            var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });

            // Po skoku hore patrí zameranie na začiatok stránky, nie na tlačidlo,
            // ktoré medzitým zmizne — inak by čítačka ostala visieť v prázdne.
            var main = document.getElementById('main-content') || document.body;
            if (main.tabIndex < 0) {
                main.tabIndex = -1;
            }
            main.focus({ preventScroll: true });
        });

        document.body.appendChild(button);
    }

    function update() {
        ticking = false;

        var shouldShow = window.scrollY > window.innerHeight * THRESHOLD_FACTOR;
        if (shouldShow === visible) {
            return;
        }

        visible = shouldShow;

        if (shouldShow) {
            // `hidden` musí padnúť skôr, než sa pridá trieda, inak nie je čo animovať.
            button.hidden = false;
            requestAnimationFrame(function () {
                button.classList.add('is-visible');
            });
        } else {
            button.classList.remove('is-visible');
        }
    }

    function onScroll() {
        if (ticking) {
            return;
        }
        ticking = true;
        requestAnimationFrame(update);
    }

    function init() {
        if (!document.body) {
            return;
        }

        create();

        // Až po dobehnutí prechodu tlačidlo naozaj zmizne z poradia prvkov —
        // dovtedy je len priehľadné, aby bolo čo animovať.
        button.addEventListener('transitionend', function (event) {
            if (event.propertyName === 'opacity' && !visible) {
                button.hidden = true;
            }
        });

        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll, { passive: true });
        update();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
