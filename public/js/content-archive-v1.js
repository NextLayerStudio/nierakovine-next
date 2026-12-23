/**
 * Rozbaľovací archív v obsahu DB stránok — `<div class="planArchive">` s tlačidlom
 * `.planArchiveToggle` a obsahom `.planArchiveBody`.
 *
 * Prečo divy a nie `<details>/<summary>`: obsah stránky prechádza WYSIWYG editorom
 * (APIHTMLEDITOR v3 = TipTap/ProseMirror), ktorý má uzavretý whitelist tagov. `details`
 * ani `summary` v ňom nie sú — pri otvorení editora by sa wrappery zahodili a po uložení
 * by sa štruktúra nenávratne stratila. Z blokových prvkov prežije `<div>` (node
 * `div_editable`), a to LEN s atribútom `class`. Preto sa tu `role`, `tabindex`,
 * `aria-expanded` a `aria-controls` dopĺňajú za behu a v DB nie sú.
 * Viď docs/wysiwyg-editor-styly.md.
 *
 * Progressive enhancement: skrývanie robí CSS až cez triedu `.js-archive`, ktorú pridá
 * tento skript. Bez JS ostane archív rozbalený a obsah dostupný.
 *
 * CSS: .planArchive.js-archive:not(.is-open) .planArchiveBody { display: none }
 *      (themes/<téma>/modules/pages/component.scss)
 */
(function () {
    'use strict';

    if (window.__contentArchiveBound) {
        return;
    }
    window.__contentArchiveBound = true;

    var seq = 0;

    function toggle(archive, btn, body) {
        var open = archive.classList.toggle('is-open');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    function init() {
        var archives = document.querySelectorAll('.planArchive');

        Array.prototype.forEach.call(archives, function (archive) {
            var btn = archive.querySelector(':scope > .planArchiveToggle');
            var body = archive.querySelector(':scope > .planArchiveBody');
            if (!btn || !body) {
                return;
            }

            if (!body.id) {
                seq += 1;
                body.id = 'planArchiveBody-' + seq;
            }

            btn.setAttribute('role', 'button');
            btn.setAttribute('tabindex', '0');
            btn.setAttribute('aria-controls', body.id);
            btn.setAttribute('aria-expanded', 'false');

            // Až teraz — dovtedy je archív viditeľný aj bez JS.
            archive.classList.add('js-archive');

            btn.addEventListener('click', function () {
                toggle(archive, btn, body);
            });
            btn.addEventListener('keydown', function (event) {
                if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
                    event.preventDefault();
                    toggle(archive, btn, body);
                }
            });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
