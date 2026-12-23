/**
 * Potvrdenie nezvratnej akcie: `<form data-confirm="Naozaj zmazať…?">` alebo
 * `<button data-confirm="…">`.
 *
 * Značka `data-confirm` sa v šablónach adminu používala, ale nikto ju neobsluhoval — tlačidlá
 * „Zmazať“ teda mazali bez jediného spýtania. Tento súbor je tá chýbajúca obsluha; nič iné
 * v šablónach meniť netreba.
 *
 * Text na tlačidle má prednosť pred textom na formulári, aby sa jeden formulár s viacerými
 * akciami (uložiť / zmazať) dal pýtať len tam, kde to treba.
 */
(function () {
    'use strict';

    function ask(message) {
        return window.confirm(message);
    }

    document.addEventListener('submit', function (event) {
        var form = event.target;
        if (!form || form.tagName !== 'FORM') {
            return;
        }
        // submitter je tlačidlo, ktorým sa formulár odoslal (Safari < 15.4 ho neposiela).
        var submitter = event.submitter || form.querySelector('button[type="submit"][data-confirm]');
        var message = (submitter && submitter.getAttribute('data-confirm')) || form.getAttribute('data-confirm');
        if (!message || form.dataset.confirmed === '1') {
            return;
        }
        if (!ask(message)) {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        // Potvrdené — ďalšie odoslanie toho istého formulára (napr. po zlyhaní) sa už nepýta dvakrát.
        form.dataset.confirmed = '1';
        window.setTimeout(function () { delete form.dataset.confirmed; }, 0);
    }, true);

    // Odkazy, ktoré niečo mažú priamo (GET), napr. „Odobrať“ v zozname.
    document.addEventListener('click', function (event) {
        var link = event.target.closest && event.target.closest('a[data-confirm]');
        if (link && !ask(link.getAttribute('data-confirm'))) {
            event.preventDefault();
        }
    });
})();
