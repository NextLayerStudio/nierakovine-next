/**
 * Po rozbalení panela „Hľadať v archíve“ skočí kurzor rovno do poľa hľadania.
 *
 * Kto panel otvoril, chce písať — bez tohto musí po otvorení ešte trafiť myšou pole,
 * ktoré je jediné, kvôli čomu panel otváral. Zbalenie fokus nerieši.
 *
 * Panel je `<details id="hladanie">` v `online-poradna/public.twig` a bez tohto skriptu
 * funguje ďalej, len si človek do poľa klikne sám.
 */
(function () {
    'use strict';

    function init() {
        var panel = document.getElementById('hladanie');

        if (!panel) {
            return;
        }

        var input = panel.querySelector('#opHladat');

        if (!input) {
            return;
        }

        panel.addEventListener('toggle', function () {
            // Otvorený panel pri načítaní stránky (zapnutý filter) žiadny `toggle`
            // nepošle — fokus teda nikoho neprekvapí hneď po príchode na stránku.
            if (!panel.open) {
                return;
            }

            // `preventScroll`: panel sa práve rozbalil pod prstom a človek naň pozerá,
            // posúvať mu pritom stránku pod rukami je zbytočné.
            input.focus({ preventScroll: true });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
