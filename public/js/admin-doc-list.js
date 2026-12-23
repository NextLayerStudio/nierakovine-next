/**
 * AdminDocList — zdieľaný editor zoznamu dokumentov pre admin formuláre.
 *
 * Nahrádza JSON <textarea class="js-doc-list" data-upload-url="..."> prehľadným UI:
 *   - zoznam riadkov, každý = { label_sk, file_sk, file_en, external }
 *   - názov (label_sk), prepínač „Externý odkaz"
 *   - ak NIE je externý: upload PDF/súboru pre SK a EN verziu cez AJAX (data-upload-url)
 *   - ak JE externý: jedno pole URL (uloží sa do file_sk aj file_en)
 *   - pridať / odstrániť / presunúť hore-dole
 * JSON sa priebežne synchronizuje späť do <textarea>, takže serverová logika ostáva rovnaká.
 *
 * Upload endpoint vracia JSON { ok: true, path: '/files/...' } alebo { error: '...' }.
 * Auto-init na DOMContentLoaded; pre dynamický obsah zavolaj AdminDocList.init(container).
 */
window.AdminDocList = (function () {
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
        if (!textarea || textarea.dataset.docListReady) return;
        var uploadUrl = textarea.getAttribute('data-upload-url');
        textarea.dataset.docListReady = '1';

        var model = [];
        try {
            var parsed = JSON.parse(textarea.value || '[]');
            if (Array.isArray(parsed)) model = parsed;
        } catch (e) { model = []; }

        // Stav rozbalenia sledujeme podľa referencie na objekt riadka (prežije reorder/remove).
        var opened = new Set();

        var wrap = el('div', { class: 'doc-list' });
        textarea.parentNode.insertBefore(wrap, textarea);
        wrap.appendChild(textarea);
        textarea.classList.remove('js-doc-list');
        textarea.style.display = 'none';

        var rowsBox = el('div', { class: 'doc-list__rows' });
        var addBtn = el('button', { type: 'button', class: 'button doc-list__add' }, '+ Pridať dokument');
        wrap.insertBefore(rowsBox, textarea);
        wrap.insertBefore(addBtn, textarea);

        function sync() {
            textarea.value = JSON.stringify(model);
        }

        function uploadInto(field, idx, fileInput, statusEl) {
            var f = fileInput.files[0];
            if (!f) return;
            statusEl.textContent = 'Nahrávam…';
            statusEl.className = 'doc-file__status is-loading';
            var fd = new FormData();
            fd.append('file', f);
            fetch(uploadUrl, { method: 'POST', body: fd, headers: { 'X-Requested-With': 'XMLHttpRequest' } })
                .then(function (r) { return r.json(); })
                .then(function (res) {
                    if (res && res.ok && res.path) {
                        model[idx][field] = res.path;
                        sync();
                        render();
                    } else {
                        statusEl.textContent = (res && res.error) ? res.error : 'Chyba pri nahrávaní.';
                        statusEl.className = 'doc-file__status is-err';
                    }
                })
                .catch(function () {
                    statusEl.textContent = 'Chyba pri nahrávaní.';
                    statusEl.className = 'doc-file__status is-err';
                })
                .finally(function () { fileInput.value = ''; });
        }

        // Jeden upload slot (SK alebo EN verzia súboru).
        function fileSlot(idx, field, label) {
            var slot = el('div', { class: 'doc-file' });
            slot.appendChild(el('span', { class: 'doc-file__lbl' }, label));

            var path = model[idx][field] || '';
            if (path) {
                var link = el('a', { class: 'doc-file__name', href: path, target: '_blank' }, basename(path));
                slot.appendChild(link);
                var clear = el('button', { type: 'button', class: 'doc-file__clear', title: 'Odstrániť súbor' }, '✕');
                clear.addEventListener('click', function () { model[idx][field] = ''; sync(); render(); });
                slot.appendChild(clear);
            } else {
                slot.appendChild(el('span', { class: 'doc-file__name doc-file__name--empty' }, '— žiadny súbor —'));
            }

            var btnLabel = el('label', { class: 'button buttonSmall doc-file__btn' }, path ? 'Nahradiť…' : 'Nahrať…');
            var fileInput = el('input', { type: 'file' });
            fileInput.accept = '.pdf,.doc,.docx,.ppt,.pptx,image/*';
            fileInput.hidden = true;
            btnLabel.appendChild(fileInput);
            var status = el('span', { class: 'doc-file__status' });
            fileInput.addEventListener('change', function () { uploadInto(field, idx, fileInput, status); });
            slot.appendChild(btnLabel);
            slot.appendChild(status);
            return slot;
        }

        function badge(text, kind) {
            return el('span', { class: 'doc-row__badge doc-row__badge--' + (kind || 'muted') }, text);
        }

        // Súhrn stavu riadka (viditeľný aj keď je zbalený): URL / SK / EN / prázdne.
        function buildSummary(row) {
            var box = el('span', { class: 'doc-row__summary' });
            if (row.external) {
                box.appendChild(row.file_sk ? badge('URL', 'ok') : badge('URL — prázdne', 'muted'));
                return box;
            }
            var any = false;
            if (row.file_sk) { box.appendChild(badge('SK', 'ok')); any = true; }
            if (row.file_en) { box.appendChild(badge('EN', 'ok')); any = true; }
            if (!any) box.appendChild(badge('žiadne súbory', 'muted'));
            return box;
        }

        function render() {
            rowsBox.innerHTML = '';
            if (!model.length) {
                rowsBox.appendChild(el('p', { class: 'doc-list__empty' }, 'Zatiaľ žiadne dokumenty.'));
            }
            model.forEach(function (row, idx) {
                if (typeof row.external === 'undefined') row.external = false;
                var isOpen = opened.has(row);
                var r = el('div', { class: 'doc-row' + (isOpen ? ' doc-row--open' : '') });

                // ── Hlavička (vždy viditeľná) ──
                var top = el('div', { class: 'doc-row__top' });

                var chevron = el('button', { type: 'button', class: 'doc-row__chevron', title: 'Zbaliť / rozbaliť' },
                    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none"><path d="M6 4l4 4-4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>');
                function toggle() { if (opened.has(row)) opened.delete(row); else opened.add(row); render(); }
                chevron.addEventListener('click', toggle);
                top.appendChild(chevron);

                var labelInput = el('input', { type: 'text', class: 'doc-row__label', placeholder: 'Názov dokumentu (zobrazí sa ako text odkazu)' });
                labelInput.value = row.label_sk || '';
                labelInput.addEventListener('input', function () { model[idx].label_sk = labelInput.value; sync(); });
                top.appendChild(labelInput);

                var summary = buildSummary(row);
                summary.addEventListener('click', toggle);
                top.appendChild(summary);

                var actions = el('div', { class: 'doc-row__actions' });
                var up = el('button', { type: 'button', class: 'doc-row__btn', title: 'Hore' }, '↑');
                up.disabled = idx === 0;
                up.addEventListener('click', function () { if (idx > 0) { var t = model[idx - 1]; model[idx - 1] = model[idx]; model[idx] = t; sync(); render(); } });
                var down = el('button', { type: 'button', class: 'doc-row__btn', title: 'Dole' }, '↓');
                down.disabled = idx === model.length - 1;
                down.addEventListener('click', function () { if (idx < model.length - 1) { var t = model[idx + 1]; model[idx + 1] = model[idx]; model[idx] = t; sync(); render(); } });
                var del = el('button', { type: 'button', class: 'doc-row__btn doc-row__btn--danger', title: 'Odstrániť' }, '✕');
                del.addEventListener('click', function () { model.splice(idx, 1); opened.delete(row); sync(); render(); });
                actions.appendChild(up); actions.appendChild(down); actions.appendChild(del);
                top.appendChild(actions);
                r.appendChild(top);

                // ── Telo (rozbaľovacie) ──
                var body = el('div', { class: 'doc-row__body' });

                var extLabel = el('label', { class: 'doc-row__ext' });
                var extCb = el('input', { type: 'checkbox' });
                extCb.checked = !!row.external;
                extCb.addEventListener('change', function () { model[idx].external = extCb.checked; sync(); render(); });
                extLabel.appendChild(extCb);
                extLabel.appendChild(el('span', {}, 'Externý odkaz (URL namiesto nahratia súboru)'));
                body.appendChild(extLabel);

                if (row.external) {
                    var urlRow = el('div', { class: 'doc-file' });
                    urlRow.appendChild(el('span', { class: 'doc-file__lbl' }, 'URL'));
                    var urlInput = el('input', { type: 'text', class: 'doc-row__url', placeholder: 'https://…' });
                    urlInput.value = row.file_sk || '';
                    urlInput.addEventListener('input', function () { model[idx].file_sk = urlInput.value; model[idx].file_en = urlInput.value; sync(); });
                    urlRow.appendChild(urlInput);
                    body.appendChild(urlRow);
                } else {
                    var files = el('div', { class: 'doc-row__files' });
                    files.appendChild(fileSlot(idx, 'file_sk', 'SK'));
                    files.appendChild(fileSlot(idx, 'file_en', 'EN'));
                    body.appendChild(files);
                }

                r.appendChild(body);
                rowsBox.appendChild(r);
            });
        }

        addBtn.addEventListener('click', function () {
            var nr = { label_sk: '', file_sk: '', file_en: '', external: false };
            model.push(nr);
            opened.add(nr); // nový (prázdny) riadok rovno otvor na vyplnenie
            sync();
            render();
        });

        render();
        sync();
    }

    function init(root) {
        (root || document).querySelectorAll('textarea.js-doc-list').forEach(enhance);
    }

    document.addEventListener('DOMContentLoaded', function () { init(document); });

    return { init: init, enhance: enhance };
})();
