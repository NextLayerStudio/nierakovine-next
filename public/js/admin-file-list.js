/**
 * AdminFileList — zdieľaný zoznam VIACERÝCH súborov (PDF) pre admin formuláre.
 *
 * Nahrádza JSON <textarea class="js-file-list" data-upload-url="..." data-accept=".pdf">
 * prehľadným UI:
 *   - zoznam riadkov, každý = { file, label }
 *   - odkaz na súbor + nepovinný text odkazu (label)
 *   - presunúť hore/dole, odstrániť
 *   - tlačidlo „+ Nahrať PDF" → AJAX upload na data-upload-url, pridá nový riadok
 * JSON sa priebežne synchronizuje späť do <textarea> (serverová logika ostáva rovnaká).
 *
 * Upload endpoint vracia JSON { ok: true, path: '/files/...' } alebo { error: '...' }.
 * Akceptuje aj starý formát (pole reťazcov) — znormalizuje na { file, label }.
 * Auto-init na DOMContentLoaded; pre dynamický obsah zavolaj AdminFileList.init(container).
 */
window.AdminFileList = (function () {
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

    function basename(p) { return (p || '').split('/').pop(); }

    function enhance(textarea) {
        if (!textarea || textarea.dataset.fileListReady) return;
        var uploadUrl = textarea.getAttribute('data-upload-url');
        var accept = textarea.getAttribute('data-accept') || '';
        textarea.dataset.fileListReady = '1';

        var model = [];
        try {
            var parsed = JSON.parse(textarea.value || '[]');
            if (Array.isArray(parsed)) model = parsed;
        } catch (e) { model = []; }
        model = model.map(function (it) {
            return (typeof it === 'string')
                ? { file: it, label: '' }
                : { file: it.file || '', label: it.label || '' };
        });

        var wrap = el('div', { class: 'file-list' });
        textarea.parentNode.insertBefore(wrap, textarea);
        wrap.appendChild(textarea);
        textarea.classList.remove('js-file-list');
        textarea.style.display = 'none';

        var rowsBox = el('div', { class: 'file-list__rows' });
        var addLabel = el('label', { class: 'button buttonSmall file-list__add' });
        addLabel.appendChild(el('span', {}, '+ Nahrať súbor'));
        var addInput = el('input', { type: 'file' });
        if (accept) addInput.accept = accept;
        addInput.hidden = true;
        addLabel.appendChild(addInput);
        var status = el('span', { class: 'file-list__status' });

        wrap.insertBefore(rowsBox, textarea);
        wrap.insertBefore(addLabel, textarea);
        wrap.insertBefore(status, textarea);

        function sync() { textarea.value = JSON.stringify(model); }

        function render() {
            rowsBox.innerHTML = '';
            if (!model.length) {
                rowsBox.appendChild(el('p', { class: 'file-list__empty' }, 'Zatiaľ žiadny súbor.'));
            }
            model.forEach(function (row, idx) {
                var r = el('div', { class: 'file-row' });

                var link = el('a', { class: 'file-row__name', href: row.file, target: '_blank' }, basename(row.file));
                r.appendChild(link);

                var lbl = el('input', { type: 'text', class: 'file-row__label', placeholder: 'Text odkazu (nepovinné, inak „Viac info")' });
                lbl.value = row.label || '';
                lbl.addEventListener('input', function () { model[idx].label = lbl.value; sync(); });
                r.appendChild(lbl);

                var up = el('button', { type: 'button', class: 'file-row__btn', title: 'Hore' }, '↑');
                up.disabled = idx === 0;
                up.addEventListener('click', function () { if (idx > 0) { var t = model[idx - 1]; model[idx - 1] = model[idx]; model[idx] = t; sync(); render(); } });

                var down = el('button', { type: 'button', class: 'file-row__btn', title: 'Dole' }, '↓');
                down.disabled = idx === model.length - 1;
                down.addEventListener('click', function () { if (idx < model.length - 1) { var t = model[idx + 1]; model[idx + 1] = model[idx]; model[idx] = t; sync(); render(); } });

                var del = el('button', { type: 'button', class: 'file-row__btn file-row__btn--danger', title: 'Odstrániť' }, '✕');
                del.addEventListener('click', function () { model.splice(idx, 1); sync(); render(); });

                r.appendChild(up); r.appendChild(down); r.appendChild(del);
                rowsBox.appendChild(r);
            });
        }

        addInput.addEventListener('change', function () {
            var f = addInput.files[0];
            if (!f) return;
            status.textContent = 'Nahrávam…';
            status.className = 'file-list__status is-loading';

            var fd = new FormData();
            fd.append('file', f);

            fetch(uploadUrl, { method: 'POST', body: fd, headers: { 'X-Requested-With': 'XMLHttpRequest' } })
                .then(function (r) { return r.json(); })
                .then(function (res) {
                    if (res && res.ok && res.path) {
                        model.push({ file: res.path, label: '' });
                        sync();
                        render();
                        status.textContent = 'Nahraté ✓';
                        status.className = 'file-list__status is-ok';
                    } else {
                        status.textContent = (res && res.error) ? res.error : 'Chyba pri nahrávaní.';
                        status.className = 'file-list__status is-err';
                    }
                })
                .catch(function () {
                    status.textContent = 'Chyba pri nahrávaní.';
                    status.className = 'file-list__status is-err';
                })
                .finally(function () { addInput.value = ''; });
        });

        render();
        sync();
    }

    function init(root) {
        (root || document).querySelectorAll('textarea.js-file-list').forEach(enhance);
    }

    document.addEventListener('DOMContentLoaded', function () { init(document); });

    return { init: init, enhance: enhance };
})();
