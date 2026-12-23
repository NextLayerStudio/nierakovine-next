/**
 * Cookie consent — ovládanie lišty a kategórií súhlasu.
 *
 * Cookie `cookie_consent` má tvar:
 *   all                    — súhlas so všetkým
 *   necessary              — len nevyhnutné
 *   c.analytics            — vlastný výber, kategórie oddelené bodkou
 *   c.analytics.marketing
 *
 * Bodka je zámerná: cookie-value nesmie obsahovať čiarku ani bodkočiarku, takže JSON by
 * sa musel kódovať. Staré hodnoty `all`/`necessary` z pôvodnej lišty zostávajú platné —
 * tá istá logika je aj v PHP (App\Module\CookieConsent\Service\ConsentState).
 */
(function () {
    'use strict';

    var bar = document.getElementById('cc-bar');
    if (!bar) { return; }

    var COOKIE_NAME = 'cookie_consent';
    var panel = document.getElementById('cc-panel');
    var toggle = document.getElementById('cc-toggle');
    var lastFocused = null;

    function days() {
        var d = parseInt(bar.getAttribute('data-days'), 10);
        if (!d || d < 1) { d = 180; }
        return Math.min(d, 365);
    }

    function readCookie() {
        var parts = document.cookie ? document.cookie.split('; ') : [];
        for (var i = 0; i < parts.length; i++) {
            if (parts[i].indexOf(COOKIE_NAME + '=') === 0) {
                return decodeURIComponent(parts[i].slice(COOKIE_NAME.length + 1));
            }
        }
        return null;
    }

    function allows(category) {
        var raw = readCookie();
        if (!raw) { return false; }
        if (raw === 'all') { return true; }
        if (raw === 'necessary') { return false; }
        var parts = raw.split('.');
        if (parts.shift() !== 'c') { return false; }
        return parts.indexOf(category) !== -1;
    }

    function writeConsent(value) {
        var d = new Date();
        d.setTime(d.getTime() + days() * 24 * 60 * 60 * 1000);
        var secure = window.location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = COOKIE_NAME + '=' + value + '; expires=' + d.toUTCString() + '; path=/; SameSite=Lax' + secure;
    }

    function loadGA(id) {
        if (!id || window.__ccGaLoaded) { return; }
        window.__ccGaLoaded = true;

        var s = document.createElement('script');
        s.async = true;
        s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
        document.head.appendChild(s);

        window.dataLayer = window.dataLayer || [];
        function gtag() { window.dataLayer.push(arguments); }
        window.gtag = window.gtag || gtag;
        gtag('js', new Date());
        gtag('config', id, bar.getAttribute('data-anonymize') === '1' ? { anonymize_ip: true } : {});
    }

    /** Ostatné skripty si na tento event vedia naviazať vlastné načítanie. */
    function announce() {
        var detail = { analytics: allows('analytics'), marketing: allows('marketing') };
        try {
            document.dispatchEvent(new CustomEvent('cookie-consent:change', { detail: detail }));
        } catch (e) {
            // Starý prehliadač bez CustomEvent — súhlas je uložený, event je len bonus.
        }
    }

    function apply() {
        if (allows('analytics')) { loadGA(bar.getAttribute('data-gtag')); }
        announce();
    }

    function hide() {
        bar.classList.add('cc-bar--hidden');
        closePanel();
        if (lastFocused && typeof lastFocused.focus === 'function') {
            lastFocused.focus();
            lastFocused = null;
        }
    }

    function show() {
        lastFocused = document.activeElement;
        bar.classList.remove('cc-bar--hidden');
        openPanel();
        var first = panel ? panel.querySelector('input:not([disabled])') : null;
        (first || bar.querySelector('.cc-btn')).focus();
    }

    function openPanel() {
        if (!panel || !toggle) { return; }
        panel.hidden = false;
        toggle.setAttribute('aria-expanded', 'true');
    }

    function closePanel() {
        if (!panel || !toggle) { return; }
        panel.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
    }

    function decide(value) {
        writeConsent(value);
        apply();
        hide();
    }

    function saveSelection() {
        var chosen = [];
        var boxes = panel ? panel.querySelectorAll('[data-cc-cat]') : [];
        for (var i = 0; i < boxes.length; i++) {
            if (boxes[i].checked) { chosen.push(boxes[i].getAttribute('data-cc-cat')); }
        }
        decide(chosen.length ? 'c.' + chosen.join('.') : 'necessary');
    }

    function on(id, handler) {
        var el = document.getElementById(id);
        if (el) { el.addEventListener('click', handler); }
    }

    on('cc-all', function () { decide('all'); });
    on('cc-necessary', function () { decide('necessary'); });
    on('cc-save', saveSelection);

    if (toggle) {
        toggle.addEventListener('click', function () {
            if (panel.hidden) { openPanel(); } else { closePanel(); }
        });
    }

    // Odkaz „Nastavenia cookies“ kdekoľvek na stránke (pätička) otvorí lištu znova.
    document.addEventListener('click', function (e) {
        var trigger = e.target.closest ? e.target.closest('[data-cc-open]') : null;
        if (!trigger) { return; }
        e.preventDefault();
        show();
    });

    bar.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !bar.classList.contains('cc-bar--hidden')) {
            // Zatvorenie klávesou nie je súhlas — lišta sa skryje len ak už voľba existuje.
            if (readCookie()) { hide(); }
        }
    });

    // Analytika sa musí naštartovať aj pri návrate na stránku so skrytou lištou.
    apply();
})();
