/**
 * Zobrazenie zadávaného hesla („očko“) v admine.
 *
 * Je v `_shared`, lebo ho používajú dva moduly: `mailbox` (heslo k schránke, klientske
 * tajomstvo OAuth) aj `project` (nastavenia ticketov).
 *
 * Polia sú write-only — uložená hodnota sa do formulára nikdy nevracia — takže preklep
 * v novom hesle alebo v klientskom tajomstve sa inak zistí až tým, že sa schránka neprihlási.
 *
 * Tlačidlo doplní tento skript, nie šablóna: bez JS by v HTML ostal ovládací prvok, ktorý nič
 * nerobí. Vzor ikon je prevzatý zo zmeny hesla v zákazníckom účte.
 */
(function () {
    'use strict';

    var EYE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';
    var EYE_OFF = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-10-8-10-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

    function decorate(input) {
        var wrap = document.createElement('div');
        wrap.className = 'etEyeWrap';
        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(input);

        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'etEyeBtn';
        button.innerHTML = EYE;
        button.setAttribute('aria-label', 'Zobraziť heslo');
        wrap.appendChild(button);

        button.addEventListener('click', function () {
            var show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            button.innerHTML = show ? EYE_OFF : EYE;
            button.setAttribute('aria-label', show ? 'Skryť heslo' : 'Zobraziť heslo');
        });
    }

    function init() {
        Array.prototype.slice.call(document.querySelectorAll('input[type="password"].etInput')).forEach(decorate);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
