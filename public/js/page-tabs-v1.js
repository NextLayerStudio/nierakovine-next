/**
 * Tab navigácia v obsahu stránok — <button data-toggle="tab" data-tabs=".gtabs" data-tab=".tab-1">
 * prepína panely .gtab vnútri kontajnera .gtabs.
 *
 * Pôvodný noisk.sk to riešil inline jQuery snippetom, ktorý pri prvom `$(tabs).find('.gtab').hide()`
 * skryl panely vo VŠETKÝCH .gtabs kontajneroch na stránke (data-tabs je globálny selektor).
 * Tu je každá skupina tlačidiel naviazaná na najbližší nasledujúci kontajner, takže viac skupín
 * na jednej stránke (organizujeme má dve) funguje nezávisle.
 *
 * Progressive enhancement: skrývanie panelov robí CSS až cez triedu .js-tabs, ktorú pridá tento
 * skript. Bez JS ostanú všetky panely viditeľné a obsah je dostupný.
 *
 * CSS: .gtabs.js-tabs .gtab { display: none } / .gtab.active { display: block }
 *      (themes/noi/modules/pages/component.scss)
 */
(function () {
    'use strict';

    if (window.__pageTabsBound) {
        return;
    }
    window.__pageTabsBound = true;

    var TRIGGER = '[data-toggle="tab"]';

    /**
     * Nájde kontajner panelov patriaci k tlačidlu: prehľadáva súrodencov za tlačidlom a postupuje
     * o úroveň vyššie, kým nenarazí na prvý element zodpovedajúci `selector`. Fallback na prvý
     * výskyt v dokumente (jedna skupina na stránke = pôvodné správanie).
     */
    function findContainer(btn, selector) {
        var node = btn;

        while (node && node !== document.body) {
            var sib = node.nextElementSibling;
            while (sib) {
                if (sib.matches(selector)) {
                    return sib;
                }
                var inner = sib.querySelector(selector);
                if (inner) {
                    return inner;
                }
                sib = sib.nextElementSibling;
            }
            node = node.parentElement;
        }

        return document.querySelector(selector);
    }

    function panels(container) {
        return container.querySelectorAll(':scope > .gtab');
    }

    /** Tlačidlá, ktoré ovládajú daný kontajner (počítané pri inite, nie pri každom kliku). */
    function syncButtons(group, openPanel) {
        group.forEach(function (item) {
            var isOpen = openPanel !== null && item.panel === openPanel;
            item.btn.classList.toggle('active', isOpen);
            item.btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });
    }

    function init() {
        var triggers = document.querySelectorAll(TRIGGER);
        if (!triggers.length) {
            return;
        }

        // Zoskup tlačidlá podľa kontajnera, ktorý ovládajú.
        var groups = new Map();

        Array.prototype.forEach.call(triggers, function (btn) {
            var selector = btn.getAttribute('data-tabs');
            var tabSelector = btn.getAttribute('data-tab');
            if (!selector || !tabSelector) {
                return;
            }

            var container = findContainer(btn, selector);
            if (!container) {
                return;
            }

            var panel = container.querySelector(':scope > ' + tabSelector);
            if (!panel) {
                return;
            }

            if (!groups.has(container)) {
                groups.set(container, []);
            }
            groups.get(container).push({ btn: btn, panel: panel });

            btn.setAttribute('aria-controls', panel.id || '');
            if (btn.tagName === 'BUTTON' && !btn.getAttribute('type')) {
                btn.setAttribute('type', 'button');
            }
        });

        groups.forEach(function (group, container) {
            // Skrývanie zapneme až teraz — dovtedy je obsah viditeľný aj bez JS.
            container.classList.add('js-tabs');

            // Východiskový panel = ten, ktorý má .active priamo v markupe.
            var open = null;
            Array.prototype.forEach.call(panels(container), function (panel) {
                if (open === null && panel.classList.contains('active')) {
                    open = panel;
                } else {
                    panel.classList.remove('active');
                }
            });
            syncButtons(group, open);

            group.forEach(function (item) {
                item.btn.addEventListener('click', function (event) {
                    event.preventDefault();

                    var wasOpen = item.panel.classList.contains('active');

                    Array.prototype.forEach.call(panels(container), function (panel) {
                        panel.classList.remove('active');
                    });

                    // Klik na už otvorený tab ho zavrie — správanie toggle.
                    if (!wasOpen) {
                        item.panel.classList.add('active');
                    }

                    syncButtons(group, wasOpen ? null : item.panel);
                });
            });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
