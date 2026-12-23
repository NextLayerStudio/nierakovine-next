/**
 * AdminTags — zdieľaný „tag/chip" editor zoznamu krátkych hodnôt pre admin formuláre.
 *
 * Nahrádza JSON <textarea class="js-tags" data-key="nazov"> kompaktnými pilulkami:
 *   - každá hodnota = chip s ✕ na odstránenie,
 *   - písaním + Enter (alebo čiarka) sa pridá nová,
 *   - Backspace pri prázdnom vstupe zmaže poslednú.
 * Ukladá späť do <textarea> v rovnakom JSON tvare:
 *   - s data-key → pole objektov [{ "<key>": "hodnota" }]
 *   - bez data-key → pole reťazcov ["hodnota", ...]
 *
 * Auto-init na DOMContentLoaded; pre dynamický obsah zavolaj AdminTags.init(container).
 */
window.AdminTags = (function () {
    'use strict';

    function enhance(textarea) {
        if (!textarea || textarea.dataset.tagsReady) return;
        textarea.dataset.tagsReady = '1';

        var key = textarea.getAttribute('data-key') || '';

        var model = [];
        try {
            var p = JSON.parse(textarea.value || '[]');
            if (Array.isArray(p)) {
                model = p.map(function (it) {
                    if (it && typeof it === 'object') return key && it[key] != null ? String(it[key]) : '';
                    return it != null ? String(it) : '';
                }).filter(function (s) { return s !== ''; });
            }
        } catch (e) { model = []; }

        var wrap = document.createElement('div');
        wrap.className = 'tags';
        textarea.parentNode.insertBefore(wrap, textarea);
        wrap.appendChild(textarea);
        textarea.classList.remove('js-tags');
        textarea.style.display = 'none';

        var input = document.createElement('input');
        input.type = 'text';
        input.className = 'tags__input';
        input.placeholder = textarea.getAttribute('data-placeholder') || 'Pridať a stlačiť Enter…';
        wrap.appendChild(input);

        function sync() {
            var out = model.map(function (s) {
                if (key) { var o = {}; o[key] = s; return o; }
                return s;
            });
            textarea.value = JSON.stringify(out);
        }

        function render() {
            Array.prototype.slice.call(wrap.querySelectorAll('.tag')).forEach(function (t) { t.remove(); });
            model.forEach(function (s, idx) {
                var chip = document.createElement('span');
                chip.className = 'tag';
                chip.appendChild(document.createTextNode(s));
                var x = document.createElement('button');
                x.type = 'button';
                x.className = 'tag__x';
                x.title = 'Odstrániť';
                x.innerHTML = '&times;';
                x.addEventListener('click', function () { model.splice(idx, 1); sync(); render(); input.focus(); });
                chip.appendChild(x);
                wrap.insertBefore(chip, input);
            });
        }

        function addCurrent() {
            var v = input.value.trim();
            if (v) { model.push(v); input.value = ''; sync(); render(); }
        }

        input.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                addCurrent();
            } else if (e.key === 'Backspace' && input.value === '' && model.length) {
                model.pop(); sync(); render();
            }
        });
        input.addEventListener('blur', addCurrent);
        wrap.addEventListener('click', function (e) { if (e.target === wrap) input.focus(); });

        render();
        sync();
    }

    function init(root) {
        (root || document).querySelectorAll('textarea.js-tags').forEach(enhance);
    }

    document.addEventListener('DOMContentLoaded', function () { init(document); });

    return { init: init, enhance: enhance };
})();
