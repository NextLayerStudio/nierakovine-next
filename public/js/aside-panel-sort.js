/**
 * Editor bočných panelov — presúvanie prvkov a skrývanie nepoužitých polí.
 *
 * Presúvanie je vlastná implementácia, nie knižnica: rovnaký vzor už v repe je
 * (modules/restaurants/assets/js/restaurants-menu-sort.js, pôvodne skola-onkologie),
 * takže druhá závislosť by pribudla bez úžitku.
 *
 * Ukladá sa hneď po pustení, nie tlačidlom — presun je priama manipulácia a čakajúca
 * zmena „ktorú treba ešte potvrdiť" nad ňou mätie. Stránka sa NEobnovuje: v otvorených
 * formulároch môžu byť rozpísané texty, ktoré by reload zahodil.
 *
 * Bez myši sa presúva klávesmi ↑ a ↓ na úchyte.
 */
(function () {
    'use strict';

    function init() {
        Array.prototype.forEach.call(document.querySelectorAll('[data-aside-sort]'), initSort);
        Array.prototype.forEach.call(document.querySelectorAll('[data-item-type]'), initTypeToggle);
        initModals();
    }

    // ── dialógy ─────────────────────────────────────────────────────────────────
    // Otvára ich `[data-modal-open="#id"]`, zatvára `[data-modal-close]`, Escape
    // a kliknutie na tmavé pozadie. Zámerne bez knižnice — trieda `.is-open` na
    // `.adminModal` je v admine zavedený tvar (modules/admin/assets/style.scss).
    function initModals() {
        function close(modal) {
            modal.classList.remove('is-open');
        }

        function open(modal) {
            modal.classList.add('is-open');
            var first = modal.querySelector('input:not([type=hidden]), select, textarea');
            if (first) { first.focus(); }
        }

        Array.prototype.forEach.call(document.querySelectorAll('[data-modal-open]'), function (btn) {
            btn.addEventListener('click', function () {
                var modal = document.querySelector(btn.getAttribute('data-modal-open'));
                if (modal) { open(modal); }
            });
        });

        Array.prototype.forEach.call(document.querySelectorAll('.adminModal'), function (modal) {
            Array.prototype.forEach.call(modal.querySelectorAll('[data-modal-close]'), function (btn) {
                btn.addEventListener('click', function () { close(modal); });
            });

            // Kliknutie mimo bieleho boxu zatvára; kliknutie vnútri nie.
            modal.addEventListener('click', function (e) {
                if (e.target === modal) { close(modal); }
            });
        });

        document.addEventListener('keydown', function (e) {
            if (e.key !== 'Escape') { return; }
            Array.prototype.forEach.call(document.querySelectorAll('.adminModal.is-open'), close);
        });
    }

    // ── presúvanie prvkov ────────────────────────────────────────────────────────
    function initSort(root) {
        var status = document.querySelector('[data-sort-status]');
        var dragged = null;

        function rows() {
            return Array.prototype.slice.call(root.querySelectorAll('[data-item-id]'));
        }

        function save() {
            var url = root.getAttribute('data-sort-url');
            var body = new FormData();
            rows().forEach(function (row) {
                body.append('order[]', row.getAttribute('data-item-id'));
            });

            if (status) { status.textContent = 'Ukladám poradie…'; }

            fetch(url, { method: 'POST', body: body, credentials: 'same-origin' })
                .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
                .then(function () { if (status) { status.textContent = 'Poradie uložené.'; } })
                .catch(function () {
                    // Ticho zlyhať by znamenalo, že si používateľ myslí, že je uložené.
                    if (status) { status.textContent = 'Poradie sa nepodarilo uložiť. Skúste to znova.'; }
                });
        }

        rows().forEach(function (row) {
            var handle = row.querySelector('[data-sort-handle]');
            if (!handle) { return; }

            handle.addEventListener('mousedown', function () { row.draggable = true; });
            handle.addEventListener('mouseup', function () { row.draggable = false; });

            row.addEventListener('dragstart', function (e) {
                dragged = row;
                row.classList.add('is-dragging');
                e.dataTransfer.effectAllowed = 'move';
                // Bez tohto Firefox ťahanie vôbec nespustí.
                e.dataTransfer.setData('text/plain', '');
            });

            row.addEventListener('dragend', function () {
                row.classList.remove('is-dragging');
                row.draggable = false;
                dragged = null;
                save();
            });

            row.addEventListener('dragover', function (e) {
                if (!dragged || dragged === row) { return; }
                e.preventDefault();

                var box = row.getBoundingClientRect();
                var predna = e.clientY < box.top + box.height / 2;
                root.insertBefore(dragged, predna ? row : row.nextSibling);
            });

            handle.addEventListener('keydown', function (e) {
                if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') { return; }
                e.preventDefault();

                var sused = e.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling;
                if (!sused || !sused.hasAttribute('data-item-id')) { return; }

                root.insertBefore(e.key === 'ArrowUp' ? row : sused, e.key === 'ArrowUp' ? sused : row);
                handle.focus();
                save();
            });
        });
    }

    // ── skrývanie polí, ktoré vybraný typ nepoužíva ──────────────────────────────
    function initTypeToggle(select) {
        var form = select.closest('form');
        if (!form) { return; }

        function apply() {
            var type = select.value;
            Array.prototype.forEach.call(form.querySelectorAll('[data-for]'), function (group) {
                var types = group.getAttribute('data-for').split(/\s+/);
                group.hidden = types.indexOf(type) === -1;
            });
        }

        select.addEventListener('change', apply);
        apply();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
