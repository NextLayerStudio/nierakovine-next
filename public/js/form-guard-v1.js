/**
 * Ochrana formulárov (App\Service\FormGuard) — doplní token reCAPTCHA v3 tesne pred odoslaním.
 *
 * Formulár ho má, keď obsahuje {{ form_guard('akcia') }} → skryté pole
 * `g-recaptcha-response` s data-fg-action (a data-fg-key, keď je na profile v3 kľúč).
 * Bez kľúča skript nerobí nič — chránia ostatné vrstvy (honeypot, čas, limity).
 *
 * Funguje pre bežné aj AJAX formuláre bez zásahu do ich vlastného JS: zachytí submit
 * vo fáze capture (skôr než handler formulára), počká na token a vyvolá submit znova —
 * handler formulára (fetch + FormData) už token v poli má; bez handlera ide natívny POST.
 * Google api.js sa načíta lenivo, pri prvom kontakte s formulárom.
 */
(function () {
    'use strict';

    var loading = null;

    function field(form) {
        return form.querySelector('input[name="g-recaptcha-response"][data-fg-action][data-fg-key]');
    }

    function load(key) {
        if (loading) {
            return loading;
        }
        loading = new Promise(function (resolve, reject) {
            var s = document.createElement('script');
            s.src = 'https://www.google.com/recaptcha/api.js?render=' + encodeURIComponent(key);
            s.async = true;
            s.onload = function () { window.grecaptcha.ready(resolve); };
            s.onerror = reject;
            document.head.appendChild(s);
        });
        return loading;
    }

    function token(input) {
        var key = input.getAttribute('data-fg-key');
        return load(key).then(function () {
            return window.grecaptcha.execute(key, { action: input.getAttribute('data-fg-action') });
        });
    }

    // Lenivé načítanie — prvý focus alebo dotyk vo formulári s ochranou.
    function warm(e) {
        var form = e.target && e.target.closest ? e.target.closest('form') : null;
        var input = form ? field(form) : null;
        if (input) {
            load(input.getAttribute('data-fg-key')).catch(function () {});
        }
    }
    document.addEventListener('focusin', warm);
    document.addEventListener('pointerdown', warm);

    document.addEventListener('submit', function (e) {
        var form = e.target;
        var input = form && form.tagName === 'FORM' ? field(form) : null;
        if (!input) {
            return;
        }
        // Druhý prechod (už s tokenom) necháme ísť k handleru formulára.
        if (form.getAttribute('data-fg-pass') === '1') {
            form.removeAttribute('data-fg-pass');
            return;
        }

        e.preventDefault();
        e.stopImmediatePropagation();
        var submitter = e.submitter || null;

        // Druhý prechod: vlastná udalosť submit (requestSubmit() ju v Chrome pri opakovanom
        // odoslaní toho istého formulára nevyvolá). Keď ju handler formulára (AJAX) nezruší,
        // odošle sa formulár natívne — aj s menom/hodnotou tlačidla, ktorým ho používateľ odoslal.
        var send = function () {
            form.setAttribute('data-fg-pass', '1');
            var ev;
            try {
                ev = new SubmitEvent('submit', { bubbles: true, cancelable: true, submitter: submitter });
            } catch (x) {
                ev = document.createEvent('Event');
                ev.initEvent('submit', true, true);
            }
            var proceed = form.dispatchEvent(ev);
            form.removeAttribute('data-fg-pass');
            if (!proceed) {
                return;
            }
            var extra = null;
            if (submitter && submitter.name) {
                extra = document.createElement('input');
                extra.type = 'hidden';
                extra.name = submitter.name;
                extra.value = submitter.value;
                form.appendChild(extra);
            }
            HTMLFormElement.prototype.submit.call(form);
            if (extra) {
                extra.remove();
            }
        };

        // Google nedostupný (blokovaný) — odošleme bez tokenu, server povie, čo ďalej.
        var timer = setTimeout(function () { input.value = ''; send(); timer = null; }, 8000);
        token(input).then(function (t) {
            if (timer === null) {
                return;
            }
            clearTimeout(timer);
            input.value = t;
            send();
        }).catch(function () {
            if (timer === null) {
                return;
            }
            clearTimeout(timer);
            send();
        });
    }, true);
})();
