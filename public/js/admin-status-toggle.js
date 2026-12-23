/**
 * AdminStatusToggle — zdieľaný AJAX prepínač statusu pre admin zoznamy.
 *
 * Progresívne vylepší <button class="js-status-toggle" data-toggle-url="...">:
 *   - po kliknutí pošle POST na data-toggle-url (s mini-loaderom),
 *   - endpoint vráti JSON { ok: true, visible: true|false },
 *   - podľa výsledku prepne triedu .is-visible (CSS rieši ikonku oka / preškrtnutého oka).
 *
 * Auto-init na DOMContentLoaded; pre dynamický obsah AdminStatusToggle.init(container).
 */
window.AdminStatusToggle = (function () {
    'use strict';

    function enhance(btn) {
        if (!btn || btn.dataset.stReady) return;
        var url = btn.getAttribute('data-toggle-url');
        if (!url) return;
        btn.dataset.stReady = '1';

        btn.addEventListener('click', function () {
            if (btn.disabled) return;
            btn.disabled = true;
            btn.classList.add('is-loading');
            fetch(url, { method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest' } })
                .then(function (r) { return r.json(); })
                .then(function (res) {
                    if (res && res.ok) { btn.classList.toggle('is-visible', !!res.visible); }
                })
                .catch(function () { /* ticho — necháme pôvodný stav */ })
                .finally(function () {
                    btn.disabled = false;
                    btn.classList.remove('is-loading');
                });
        });
    }

    function init(root) {
        (root || document).querySelectorAll('.js-status-toggle[data-toggle-url]').forEach(enhance);
    }

    document.addEventListener('DOMContentLoaded', function () { init(document); });

    return { init: init, enhance: enhance };
})();
