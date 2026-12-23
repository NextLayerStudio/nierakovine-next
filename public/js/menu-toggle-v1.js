/**
 * Menu modul — rozbaľovanie desktop megamenu na klik (li.has-submenu → trieda .open).
 *
 * Načítava sa on-demand cez register_module_js('menu') priamo z menuTemplate.twig,
 * takže je dostupné v KAŽDOM projekte, ktorý renderuje štandardné menu cez getMenu()
 * — bez per-projekt inline skriptov, na ktoré sa dá zabudnúť.
 *
 * Menu je klikateľné (JS trieda .open), zámerne NIE cez CSS :hover.
 * CSS: li.has-submenu.open > .megamenu { display: block } (modules/menu/assets/style.scss).
 */
(function () {
    'use strict';

    // Idempotencia — dokument-level listenery nabindujeme len raz.
    if (window.__menuToggleBound) {
        return;
    }
    window.__menuToggleBound = true;

    function getPanel(item) {
        return item.querySelector(':scope > .megamenu, :scope > ul');
    }

    function getTrigger(item) {
        return item.querySelector(':scope > a');
    }

    /**
     * Fokusovateľné prvky otvoreného panela v poradí, v akom sú v dokumente.
     * `offsetParent === null` odfiltruje to, čo je práve skryté (zabalený stĺpec na mobile),
     * aby šípka neposlala fokus na neviditeľnú položku.
     */
    function panelItems(item) {
        var panel = getPanel(item);
        if (!panel) {
            return [];
        }

        return Array.prototype.filter.call(
            panel.querySelectorAll('a[href], button:not([disabled])'),
            function (el) { return el.offsetParent !== null; }
        );
    }

    /** Presunie fokus na prvok v paneli; index sa cyklicky zalomí. */
    function focusPanelItem(item, index) {
        var items = panelItems(item);
        if (!items.length) {
            return;
        }

        var i = ((index % items.length) + items.length) % items.length;
        items[i].focus();
    }

    function openSubmenu(item, trigger) {
        closeAll(item);
        item.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');
    }

    function closeAll(except) {
        var items = document.querySelectorAll('li.has-submenu.open');
        Array.prototype.forEach.call(items, function (item) {
            if (item === except) {
                return;
            }
            item.classList.remove('open');
            var trigger = getTrigger(item);
            // Stav rozbalenia patrí na prepínač, nie na panel — aria-expanded na
            // obyčajnom <div> je neplatné ARIA a čítačka ho aj tak ignoruje.
            if (trigger) { trigger.setAttribute('aria-expanded', 'false'); }
        });
    }

    /**
     * Mobilný panel #mobileNavigation má vlastný markup (.mobileMenuItem /
     * .mobileSubmenuList), nie li.has-submenu, takže potrebuje vlastnú väzbu.
     * Položka s podmenu sa klikom rozbalí namiesto navigácie — šípka
     * .mobileMenuArrow to signalizuje už dnes.
     *
     * Trieda .js-submenu-ready na paneli je zámerná poistka: CSS skrýva podmenu
     * len keď JS naozaj beží. Bez neho zostane rozbalené ako predtým, takže
     * projekt bez tohto skriptu neprestane byť použiteľný.
     */
    function initMobileSubmenus() {
        var panel = document.getElementById('mobileNavigation');
        if (!panel) {
            return;
        }

        // Aj druhá úroveň sa rozbaľuje — položky ako „Rakovina prsníka" majú v
        // konfigurácii len deti a žiadnu vlastnú adresu, takže bez rozbalenia by
        // sa na konkrétne stránky diagnózy z menu nedalo dostať.
        var items = panel.querySelectorAll('.mobileMenuItem, .mobileSubmenuItem');
        var bound = 0;

        Array.prototype.forEach.call(items, function (item) {
            var sub = item.querySelector(':scope > .mobileSubmenuList');
            // Keď má polozka vlastnu adresu, sablona vedla odkazu vykresli tlacidlo so
            // sipkou — rozbaluje potom len ono a text zostava odkazom. Bez adresy ziadne
            // tlacidlo nie je a rozbaluje cely riadok, ako doteraz.
            var trigger = item.querySelector(':scope > .mobileMenuToggle, :scope > .mobileSubmenuToggle')
                || item.querySelector(':scope > .mobileMenuLink, :scope > .mobileSubmenuLink');
            if (!sub || !trigger || trigger.dataset.mobileSubmenuBound === '1') {
                return;
            }
            trigger.dataset.mobileSubmenuBound = '1';
            trigger.setAttribute('aria-expanded', 'false');
            bound++;

            trigger.addEventListener('click', function (event) {
                event.preventDefault();

                var willOpen = !item.classList.contains('is-open');
                item.classList.toggle('is-open', willOpen);
                trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            });
        });

        if (bound) {
            panel.classList.add('js-submenu-ready');
        }
    }

    /**
     * Poistka proti tichému konfliktu: keď má stránka vlastnú inline obsluhu
     * `li.has-submenu`, oba handlery si prekážajú — jeden .open pridá, druhý ho
     * v tom istom kliku vyhodnotí ako "už otvorené" a zavrie. Navonok to vyzerá,
     * že menu nereaguje, pritom v konzole nie je ani chyba. Preto to hlásime.
     */
    function warnOnDuplicateHandler() {
        try {
            var dup = Array.prototype.some.call(document.scripts, function (s) {
                if (s.src || !s.textContent || s.textContent.indexOf('li.has-submenu') === -1) {
                    return false;
                }
                // Mobilný panel má vlastný markup aj vlastnú triedu stavu a na desktopové
                // megamenu nesiaha — skript scopovaný pod #mobileNavigation nie je duplikát.
                // Bez tejto výnimky varovanie svietilo aj tam, kde bolo všetko v poriadku,
                // a pri skutočnej kolízii by mu už nikto neveril.
                return s.textContent.indexOf('mobileNavigation') === -1;
            });
            if (dup && window.console) {
                console.warn(
                    '[menu-toggle] Stránka obsahuje aj inline obsluhu "li.has-submenu". '
                    + 'Dva handlery na tom istom odkaze sa navzájom rušia a megamenu sa neotvorí. '
                    + 'Odstráň inline skript zo šablóny — rozbaľovanie rieši menu-toggle-v1.js.'
                );
            }
        } catch (e) { /* diagnostika nesmie zhodiť menu */ }
    }

    function init() {
        warnOnDuplicateHandler();

        var submenuItems = document.querySelectorAll('li.has-submenu');

        // Mobilný panel ide AŽ ZA desktopom a v try/catch — keby v ňom niečo
        // zlyhalo, nesmie to zhodiť naviazanie megamenu (skript by skončil
        // uprostred a na desktope by sa submenu neotváralo).
        try {
            initMobileSubmenus();
        } catch (e) {
            if (window.console) { console.warn('[menu] mobilné submenu sa nenaviazalo:', e); }
        }

        if (!submenuItems.length) {
            return;
        }

        Array.prototype.forEach.call(submenuItems, function (item) {
            var trigger = getTrigger(item);
            if (!trigger || trigger.dataset.submenuBound === '1') {
                return;
            }
            trigger.dataset.submenuBound = '1';

            trigger.addEventListener('click', function (event) {
                event.preventDefault();
                event.stopPropagation();

                var willOpen = !item.classList.contains('open');
                closeAll(item);
                item.classList.toggle('open', willOpen);
                trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            });

            // Prepínač bez cieľa je <a role="button"> BEZ href — taký odkaz prehliadač
            // na Enter neaktivuje a medzerník by len odskroloval stránku. Obsluha
            // klávesnice je preto na nás, inak je menu pre nemyšového používateľa mŕtve.
            trigger.addEventListener('keydown', function (event) {
                if (trigger.getAttribute('role') !== 'button') {
                    return;
                }
                if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
                    event.preventDefault();
                    trigger.click();
                }
            });

            // Šípky v rozbalenom paneli — pohyb po položkách bez Tabu.
            //
            // Nie je to len pohodlie: prehliadač sa dá nastaviť tak, že Tab preskakuje
            // odkazy a zastavuje len na tlačidlách a formulárových poliach (Safari a
            // macOS to tak majú predvolene, Vivaldi to ponúka ako voľbu). V megamenu sú
            // nadpisy stĺpcov <button>, ale samotné položky <a> — s takým nastavením sa
            // teda Tabom dá prejsť po nadpisoch a na odkazy sa používateľ nedostane.
            // `focus()` z JS platí vždy, bez ohľadu na to nastavenie.
            item.addEventListener('keydown', function (event) {
                var keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
                if (keys.indexOf(event.key) === -1) {
                    return;
                }

                var items = panelItems(item);
                var onTrigger = event.target === trigger;

                // Zo zatvoreného prepínača šípka panel najprv otvorí.
                if (onTrigger && !item.classList.contains('open')) {
                    if (event.key === 'Home' || event.key === 'End') {
                        return;
                    }
                    event.preventDefault();
                    openSubmenu(item, trigger);
                    items = panelItems(item);
                }

                if (!items.length) {
                    return;
                }

                var current = items.indexOf(event.target);
                if (!onTrigger && current === -1) {
                    return; // fokus nie je v tomto paneli ani na jeho prepínači
                }

                event.preventDefault();

                if (event.key === 'Home') {
                    focusPanelItem(item, 0);
                } else if (event.key === 'End') {
                    focusPanelItem(item, items.length - 1);
                } else if (event.key === 'ArrowDown') {
                    focusPanelItem(item, onTrigger ? 0 : current + 1);
                } else {
                    focusPanelItem(item, onTrigger ? items.length - 1 : current - 1);
                }
            });

            // Odchod fokusu zo skupiny (Tab za poslednou položkou panela, Shift+Tab pred
            // prepínač) musí panel zavrieť. Myš má na to klik mimo menu; klávesnica by
            // inak nechala visieť otvorený panel niekde, kde už fokus nie je.
            // `relatedTarget` je prvok, ktorý fokus preberá — pri odchode z okna je null,
            // vtedy sa nezatvára, aby sa panel nezavrel pri prepnutí do inej aplikácie.
            item.addEventListener('focusout', function (event) {
                var next = event.relatedTarget;
                if (!next || item.contains(next)) {
                    return;
                }
                item.classList.remove('open');
                trigger.setAttribute('aria-expanded', 'false');
            });
        });
    }

    // Zavretie pri kliknutí mimo menu.
    document.addEventListener('click', function (event) {
        if (!event.target.closest('li.has-submenu')) {
            closeAll(null);
        }
    });

    // Zavretie klávesou Escape. Keď bol fokus vnútri panela, musí sa vrátiť na prepínač —
    // inak ho zavretý panel vezme so sebou, fokus spadne na <body> a používateľ tabuje
    // znovu od začiatku stránky.
    document.addEventListener('keydown', function (event) {
        if (event.key !== 'Escape') {
            return;
        }

        var openItem = document.querySelector('li.has-submenu.open');
        var focusInside = openItem && openItem.contains(document.activeElement);

        closeAll(null);

        if (focusInside) {
            var trigger = getTrigger(openItem);
            if (trigger) { trigger.focus(); }
        }
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
