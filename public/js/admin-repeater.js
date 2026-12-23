/**
 * AdminRepeater — zdieľaný editor zoznamu objektov (JSON pole) pre admin formuláre.
 *
 * Nahrádza JSON <textarea class="js-repeater" data-fields='[...]'> prehľadnými riadkami.
 * Schéma polí sa zadáva cez data-fields (JSON), napr.:
 *   [{"key":"nazov","label":"Názov","type":"text","basis":260},
 *    {"key":"faza","label":"Fáza","type":"text","basis":90},
 *    {"key":"pzp","label":"PZP","type":"number","basis":90}]
 * Podporované type: text | number | textarea.
 *
 * JSON sa priebežne synchronizuje späť do <textarea>, takže serverová logika ostáva rovnaká.
 * Auto-init na DOMContentLoaded; pre dynamický obsah zavolaj AdminRepeater.init(container).
 */
window.AdminRepeater = (function () {
    'use strict';

    function el(tag, attrs, html) {
        var e = document.createElement(tag);
        if (attrs) Object.keys(attrs).forEach(function (k) {
            if (k === 'class') e.className = attrs[k];
            else if (k === 'type') e.type = attrs[k];
            else e.setAttribute(k, attrs[k]);
        });
        if (html !== undefined) e.innerHTML = html;
        return e;
    }

    function enhance(textarea) {
        if (!textarea || textarea.dataset.repeaterReady) return;

        var fields = [];
        try { fields = JSON.parse(textarea.getAttribute('data-fields') || '[]'); } catch (e) { fields = []; }
        if (!Array.isArray(fields) || !fields.length) return;
        textarea.dataset.repeaterReady = '1';

        var model = [];
        try { var p = JSON.parse(textarea.value || '[]'); if (Array.isArray(p)) model = p; } catch (e) { model = []; }

        var wrap = el('div', { class: 'repeater' });
        textarea.parentNode.insertBefore(wrap, textarea);
        wrap.appendChild(textarea);
        textarea.classList.remove('js-repeater');
        textarea.style.display = 'none';

        var rowsBox = el('div', { class: 'repeater__rows' });
        var addBtn = el('button', { type: 'button', class: 'button repeater__add' }, '+ Pridať položku');
        wrap.insertBefore(rowsBox, textarea);
        wrap.insertBefore(addBtn, textarea);

        function sync() { textarea.value = JSON.stringify(model); }

        function render() {
            rowsBox.innerHTML = '';
            if (!model.length) {
                rowsBox.appendChild(el('p', { class: 'repeater__empty' }, 'Žiadne položky.'));
            }
            model.forEach(function (row, idx) {
                var r = el('div', { class: 'rep-row' });

                var fwrap = el('div', { class: 'rep-row__fields' });
                fields.forEach(function (f) {
                    var fieldBox = el('label', { class: 'rep-field' });
                    if (f.basis) fieldBox.style.flex = '1 1 ' + f.basis + 'px';
                    fieldBox.appendChild(el('span', { class: 'rep-field__lbl' }, f.label || f.key));

                    var input;
                    if (f.type === 'textarea') {
                        input = el('textarea', { class: 'rep-field__input', rows: '2' });
                    } else {
                        input = el('input', { type: f.type === 'number' ? 'number' : 'text', class: 'rep-field__input' });
                    }
                    var cur = row[f.key];
                    input.value = (cur === undefined || cur === null) ? '' : cur;
                    input.placeholder = f.label || f.key;
                    input.addEventListener('input', function () {
                        var v = input.value;
                        if (f.type === 'number' && v !== '' && !isNaN(+v)) v = +v;
                        model[idx][f.key] = v;
                        sync();
                    });
                    fieldBox.appendChild(input);
                    fwrap.appendChild(fieldBox);
                });
                r.appendChild(fwrap);

                var actions = el('div', { class: 'rep-row__actions' });
                var up = el('button', { type: 'button', class: 'rep-row__btn', title: 'Hore' }, '↑');
                up.disabled = idx === 0;
                up.addEventListener('click', function () { if (idx > 0) { var t = model[idx - 1]; model[idx - 1] = model[idx]; model[idx] = t; sync(); render(); } });
                var down = el('button', { type: 'button', class: 'rep-row__btn', title: 'Dole' }, '↓');
                down.disabled = idx === model.length - 1;
                down.addEventListener('click', function () { if (idx < model.length - 1) { var t = model[idx + 1]; model[idx + 1] = model[idx]; model[idx] = t; sync(); render(); } });
                var del = el('button', { type: 'button', class: 'rep-row__btn rep-row__btn--danger', title: 'Odstrániť' }, '✕');
                del.addEventListener('click', function () { model.splice(idx, 1); sync(); render(); });
                actions.appendChild(up); actions.appendChild(down); actions.appendChild(del);
                r.appendChild(actions);

                rowsBox.appendChild(r);
            });
        }

        addBtn.addEventListener('click', function () {
            var nr = {};
            fields.forEach(function (f) { nr[f.key] = ''; });
            model.push(nr);
            sync();
            render();
        });

        render();
        sync();
    }

    function init(root) {
        (root || document).querySelectorAll('textarea.js-repeater').forEach(enhance);
    }

    document.addEventListener('DOMContentLoaded', function () { init(document); });

    return { init: init, enhance: enhance };
})();
