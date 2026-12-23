/**
 * Atribúty produktov v admine — všetky dáta chodia cez `/api/v1/us-admin/*`.
 *
 * Stránka zámerne nemá vlastnú cestu do DB: pravidlá pre atribúty už sú vyladené v API
 * a druhá implementácia by sa s ňou časom rozišla. Adresy prichádzajú z `data-` atribútov
 * koreňového prvku, aby v tomto súbore nebol žiadny Twig.
 *
 * Nie je to samoúčelné SPA — server vykreslí kostru stránky, JS dopĺňa len obsah.
 */
(function () {
    'use strict';

    var root = document.querySelector('[data-attributes-page]');
    if (!root) {
        return;
    }

    var API = root.getAttribute('data-api') || '/api/v1/us-admin';
    var TOKEN_URL = root.getAttribute('data-token-url');
    var DETAIL_URL = root.getAttribute('data-detail-url') || '';
    var LIST_URL = root.getAttribute('data-list-url') || '';
    var TOKEN = '';

    // ── Prístup k API ───────────────────────────────────────────────────────

    async function getToken(force) {
        if (TOKEN && !force) {
            return TOKEN;
        }
        var r = await fetch(TOKEN_URL, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
        if (!r.ok) {
            throw new Error('Neviem získať prístupový token (' + r.status + '). Skúste sa odhlásiť a znova prihlásiť.');
        }
        var j = await r.json();
        TOKEN = j.token || '';
        if (!TOKEN) {
            throw new Error('Prístupový token je prázdny.');
        }
        return TOKEN;
    }

    /** Token expiruje — pri 401 ho raz obnovíme a request zopakujeme. */
    async function apiFetch(path, opts) {
        opts = opts || {};
        var token = await getToken(false);
        var headers = Object.assign({ Accept: 'application/json' }, opts.headers || {});
        headers.Authorization = 'Bearer ' + token;
        if (opts.body && !(opts.body instanceof FormData)) {
            headers['Content-Type'] = 'application/json';
            opts = Object.assign({}, opts, { body: JSON.stringify(opts.body) });
        }
        var r = await fetch(API + path, Object.assign({}, opts, { headers: headers }));
        if (r.status === 401) {
            headers.Authorization = 'Bearer ' + (await getToken(true));
            r = await fetch(API + path, Object.assign({}, opts, { headers: headers }));
        }
        return r;
    }

    /** Chybové odpovede API nemajú jednotný tvar — raz `{error}`, raz holý HTML výpis. */
    async function apiJson(path, opts) {
        var r = await apiFetch(path, opts);
        var text = await r.text();
        var data = null;
        try {
            data = text ? JSON.parse(text) : null;
        } catch (e) {
            data = null;
        }
        if (!r.ok) {
            var message = (data && data.error) ? data.error : ('API odpovedalo ' + r.status);
            throw new Error(message);
        }
        return data;
    }

    // ── Pomocné ─────────────────────────────────────────────────────────────

    var TYPES_WITH_VALUES = ['predefined', 'predefined_array'];

    function el(tag, className, text) {
        var n = document.createElement(tag);
        if (className) { n.className = className; }
        if (text !== undefined && text !== null) { n.textContent = String(text); }
        return n;
    }

    function cell(row, label, node) {
        var td = el('td');
        td.setAttribute('data-label', label);
        td.appendChild(node);
        row.appendChild(td);
        return td;
    }

    function notice(message, kind) {
        var bar = root.querySelector('[data-notice]');
        if (!bar) { return; }
        bar.textContent = message || '';
        bar.className = 'ai-notice pAttrNotice' + (kind ? ' pAttrNotice--' + kind : '');
        bar.hidden = !message;
        if (message) { bar.scrollIntoView({ block: 'nearest' }); }
    }

    function busy(on) {
        root.classList.toggle('pAttrPage--busy', !!on);
        root.querySelectorAll('button[type="submit"], [data-save]').forEach(function (b) { b.disabled = !!on; });
    }

    /** Čísla chodia z API ako stringy — porovnania robíme až po prevode. */
    function num(value) {
        return Number(value) || 0;
    }

    /**
     * Malý upload obrázka hodnoty.
     *
     * Zdieľaný `AdminImageField` sa sem nedá použiť: posiela pole `file`, kým endpoint
     * `POST /attribute-predefined-value-image` číta `$_FILES['pv_image']`, neposiela JWT
     * a čaká odpoveď `{ok, path}`, kým API vracia `{path}`. Preto tých pár riadkov tu.
     */
    function imageField(input, endpoint, field) {
        endpoint = endpoint || '/attribute-predefined-value-image';
        field = field || 'pv_image';
        var wrap = el('div', 'pAttrImage');
        var pick = el('button', 'button pAttrImage__btn', 'Nahrať…');
        pick.type = 'button';
        var file = el('input');
        file.type = 'file';
        file.accept = 'image/*';
        file.hidden = true;
        var status = el('small', 'pAttrImage__status');

        pick.addEventListener('click', function () { file.click(); });
        file.addEventListener('change', async function () {
            var f = file.files[0];
            if (!f) { return; }
            status.textContent = 'Nahrávam…';
            var fd = new FormData();
            fd.append(field, f);
            try {
                var out = await apiJson(endpoint, { method: 'POST', body: fd });
                input.value = (out && out.path) || '';
                status.textContent = input.value ? 'Nahraté ✓' : 'Server nevrátil cestu.';
            } catch (e) {
                status.textContent = 'Nahrávanie zlyhalo: ' + e.message;
            }
            file.value = '';
        });

        wrap.appendChild(input);
        wrap.appendChild(pick);
        wrap.appendChild(file);
        wrap.appendChild(status);

        return wrap;
    }

    function usageLabel(products, variations) {
        if (!products && !variations) {
            return null;
        }
        return products + ' produktov · ' + variations + ' variantov';
    }

    // ── Zoznam atribútov ────────────────────────────────────────────────────

    async function initList() {
        var tbody = root.querySelector('[data-rows]');
        var empty = root.querySelector('[data-empty]');
        var search = root.querySelector('[data-search]');
        var all = [];
        var usage = {};

        function render() {
            var q = (search && search.value || '').trim().toLowerCase();
            var rows = q ? all.filter(function (a) { return (a.title || '').toLowerCase().indexOf(q) !== -1; }) : all;
            tbody.textContent = '';
            rows.forEach(function (a) {
                var hasValues = TYPES_WITH_VALUES.indexOf(a.type) !== -1;
                var u = usage[a.id] || null;
                var tr = el('tr');

                var name = el('td');
                name.setAttribute('data-label', 'Atribút');
                var link = el('a', null);
                link.href = DETAIL_URL.replace('__id__', a.id);
                link.appendChild(el('strong', null, a.title || '(bez názvu)'));
                name.appendChild(link);
                if (num(a.is_variation)) {
                    name.appendChild(el('span', 'pAttrTag pAttrTag--strong', 'variantný'));
                }
                if (a.description) {
                    var d = a.description.length > 90 ? a.description.slice(0, 90) + '…' : a.description;
                    name.appendChild(el('small', 'pAttrNote', d));
                }
                tr.appendChild(name);

                cell(tr, 'Typ', el('span', null, root.dataset['type' + a.type] || a.type || '—'));
                cell(tr, 'Hodnoty', hasValues
                    ? el('span', null, u ? u.value_count : '…')
                    : el('span', 'ai-muted', 'nemá číselník'));

                var used = u ? usageLabel(u.product_count, u.variation_count) : null;
                cell(tr, 'Používajú ho', u
                    ? (used ? el('span', 'pAttrTag pAttrTag--ok', used) : el('span', 'ai-muted', 'nikde'))
                    : el('span', 'ai-muted', '…'));
                cell(tr, 'Poradie', el('span', null, num(a.priority)));

                tbody.appendChild(tr);
            });
            empty.hidden = rows.length > 0;
            empty.textContent = all.length === 0 ? 'Zatiaľ tu nie je žiadny atribút.' : 'Nič sa nenašlo.';
        }

        try {
            all = await apiJson('/attributes');
            render();
        } catch (e) {
            empty.hidden = false;
            empty.textContent = '';
            notice('Zoznam atribútov sa nepodarilo načítať: ' + e.message, 'error');
            return;
        }

        if (search) {
            search.addEventListener('input', render);
            var form = search.closest('form');
            if (form) { form.addEventListener('submit', function (ev) { ev.preventDefault(); render(); }); }
        }

        // Počty dobiehajú druhým volaním, nech sa tabuľka ukáže hneď.
        try {
            (await apiJson('/attributes-usage')).forEach(function (u) { usage[u.attribute_id] = u; });
            render();
        } catch (e) {
            notice('Počty použitia sa nepodarilo načítať: ' + e.message, 'warn');
        }

        initNewAttribute();
    }

    function initNewAttribute() {
        var dialog = document.getElementById('pattr-new');
        if (!dialog || typeof dialog.showModal !== 'function') { return; }
        root.querySelectorAll('[data-open-new-attribute]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                dialog.showModal();
                dialog.querySelector('[name="title"]').focus();
            });
        });
        dialog.querySelectorAll('[data-close-new-attribute]').forEach(function (btn) {
            btn.addEventListener('click', function () { dialog.close(); });
        });
        dialog.querySelector('form').addEventListener('submit', async function (ev) {
            ev.preventDefault();
            var f = ev.target;
            var title = f.elements.title.value.trim();
            if (!title) {
                notice('Zadajte názov atribútu.', 'error');
                return;
            }
            busy(true);
            try {
                // PUT s id 0 zakladá (upsert). Všetky polia sú povinné — API bez nich spadne.
                var created = await apiJson('/attribute/0', {
                    method: 'PUT',
                    body: {
                        title: title,
                        description: '',
                        attribute_group_id: 0,
                        type: f.elements.type.value,
                        is_variation: f.elements.is_variation.checked ? 1 : 0,
                        prefix: '',
                        suffix: '',
                        priority: 0
                    }
                });
                window.location.href = DETAIL_URL.replace('__id__', created.id);
            } catch (e) {
                busy(false);
                dialog.close();
                notice('Atribút sa nepodarilo založiť: ' + e.message, 'error');
            }
        });
    }

    // ── Detail atribútu ─────────────────────────────────────────────────────

    async function initDetail() {
        var id = num(root.getAttribute('data-attribute-id'));
        var form = root.querySelector('[data-attribute-form]');
        var tbody = root.querySelector('[data-values]');
        var valuesCard = root.querySelector('[data-values-card]');
        var noValues = root.querySelector('[data-no-values]');
        var attribute = null;

        function hasValues() {
            return TYPES_WITH_VALUES.indexOf(form.elements.type.value) !== -1;
        }

        function toggleValues() {
            var on = hasValues();
            valuesCard.hidden = !on;
            noValues.hidden = on;
        }

        function valueRow(v) {
            var tr = el('tr');
            tr.dataset.id = v ? v.id : '0';

            var value = el('input');
            value.type = 'text';
            value.name = 'value';
            value.value = v ? v.value : '';
            if (!v) { value.placeholder = 'nová hodnota'; }
            cell(tr, 'Hodnota', value);

            var color = el('input');
            color.type = 'text';
            color.className = 'pAttrColor';
            color.name = 'color';
            color.placeholder = '#000000';
            color.value = v && v.color ? v.color : '';
            cell(tr, 'Farba', color);

            var image = el('input');
            image.type = 'text';
            image.name = 'image';
            image.placeholder = 'bez obrázka';
            image.value = v && v.image ? v.image : '';
            cell(tr, 'Obrázok', imageField(image));

            var priority = el('input');
            priority.type = 'number';
            priority.name = 'priority';
            priority.min = '0';
            priority.max = '99999';
            priority.value = v ? num(v.priority) : '';
            cell(tr, 'Poradie', priority);

            var used = v && v.usage ? usageLabel(v.usage.product_count, v.usage.variation_count) : null;
            if (used) {
                tr.dataset.locked = '1';
                value.readOnly = false;
                cell(tr, 'Používa sa', el('span', 'pAttrTag pAttrTag--warn', used));
            } else {
                cell(tr, 'Používa sa', el('span', 'ai-muted', v ? 'nikde — dá sa zmazať' : '—'));
            }

            return tr;
        }

        async function loadValues() {
            tbody.textContent = '';
            var values = [];
            var usage = {};
            try {
                values = await apiJson('/attribute-predefined-values/' + id) || [];
                (await apiJson('/attribute-usage/' + id)).values.forEach(function (u) { usage[u.id] = u; });
            } catch (e) {
                notice('Hodnoty sa nepodarilo načítať: ' + e.message, 'error');
                return;
            }
            // Poradie = priority zostupne (vyššie číslo skôr) — rovnako ako na e-shope.
            values.sort(function (a, b) { return num(b.priority) - num(a.priority) || num(a.id) - num(b.id); });
            values.forEach(function (v) {
                v.usage = usage[v.id] || null;
                tbody.appendChild(valueRow(v));
            });
            for (var i = 0; i < 3; i++) {
                tbody.appendChild(valueRow(null));
            }
        }

        try {
            attribute = await apiJson('/attribute/' + id);
        } catch (e) {
            notice('Atribút sa nepodarilo načítať: ' + e.message, 'error');
            return;
        }
        if (!attribute || !attribute.id) {
            notice('Atribút neexistuje.', 'error');
            return;
        }

        root.querySelector('[data-title]').textContent = attribute.title || '(bez názvu)';
        form.elements.title.value = attribute.title || '';
        form.elements.description.value = attribute.description || '';
        form.elements.full_description.value = attribute.full_description || '';
        form.elements.type.value = attribute.type || 'predefined';
        form.elements.prefix.value = attribute.prefix || '';
        form.elements.suffix.value = attribute.suffix || '';
        form.elements.priority.value = num(attribute.priority);
        // Ikona atribútu (pri normách piktogram) — POST /attribute-image vráti cestu, uloží ju PUT.
        var imageInput = el('input');
        imageInput.type = 'text';
        imageInput.id = 'a_image';
        imageInput.placeholder = 'bez obrázka';
        imageInput.value = attribute.image || '';
        root.querySelector('[data-attribute-image]').appendChild(imageField(imageInput, '/attribute-image', 'attribute_image'));
        form.elements.is_variation.checked = !!num(attribute.is_variation);
        root.querySelector('[data-variation-tag]').hidden = !num(attribute.is_variation);
        form.hidden = false;

        toggleValues();
        form.elements.type.addEventListener('change', toggleValues);
        if (hasValues()) {
            await loadValues();
        }

        form.addEventListener('submit', async function (ev) {
            ev.preventDefault();
            notice('');
            var title = form.elements.title.value.trim();
            if (!title) {
                notice('Názov atribútu je povinný.', 'error');
                return;
            }
            busy(true);
            try {
                await apiJson('/attribute/' + id, {
                    method: 'PUT',
                    body: {
                        title: title,
                        description: form.elements.description.value.trim(),
                        // Skupinu spravuje externý admin — len ju prenesieme, nech sa nevynuluje.
                        attribute_group_id: num(attribute.attribute_group_id),
                        type: form.elements.type.value,
                        is_variation: form.elements.is_variation.checked ? 1 : 0,
                        prefix: form.elements.prefix.value.trim(),
                        suffix: form.elements.suffix.value.trim(),
                        priority: num(form.elements.priority.value),
                        image: imageInput.value.trim(),
                        full_description: form.elements.full_description.value.trim() || null
                    }
                });
            } catch (e) {
                busy(false);
                notice('Atribút sa nepodarilo uložiť: ' + e.message, 'error');
                return;
            }

            var report = hasValues() ? await saveValues() : { added: 0, saved: 0, deleted: 0, errors: [] };
            busy(false);
            if (hasValues()) { await loadValues(); }

            var parts = [];
            if (report.added) { parts.push('pridané ' + report.added); }
            if (report.saved) { parts.push('upravené ' + report.saved); }
            if (report.deleted) { parts.push('zmazané ' + report.deleted); }
            var summary = 'Atribút uložený' + (parts.length ? '. Hodnoty: ' + parts.join(', ') : '') + '.';
            notice(report.errors.length ? summary + ' ' + report.errors.join(' ') : summary,
                report.errors.length ? 'error' : 'ok');
        });

        /** Riadky sa ukladajú po jednom — API hromadný zápis nemá. Chyba riadka beh nezastaví. */
        async function saveValues() {
            var report = { added: 0, saved: 0, deleted: 0, errors: [] };
            var rows = Array.prototype.slice.call(tbody.querySelectorAll('tr'));
            var taken = {};
            rows.forEach(function (tr) {
                var v = tr.querySelector('[name="value"]').value.trim().toLowerCase();
                if (v) { taken[v] = (taken[v] || 0) + 1; }
            });

            for (var i = 0; i < rows.length; i++) {
                var tr = rows[i];
                var rowId = num(tr.dataset.id);
                var value = tr.querySelector('[name="value"]').value.trim();

                if (rowId && !value) {
                    if (tr.dataset.locked === '1') {
                        report.errors.push('Hodnotu nemožno zmazať, používajú ju produkty alebo varianty.');
                        continue;
                    }
                    try {
                        await apiJson('/attribute-predefined-value/' + rowId, { method: 'DELETE' });
                        report.deleted++;
                    } catch (e) {
                        report.errors.push('Zmazanie zlyhalo: ' + e.message);
                    }
                    continue;
                }
                if (!value) {
                    continue;
                }
                // Unikátny kľúč (attribute_id, value) by inak vrátil neprečítateľnú chybu 500.
                if (taken[value.toLowerCase()] > 1) {
                    report.errors.push('Hodnota „' + value + '“ je v zozname dvakrát, uložila sa len raz.');
                    taken[value.toLowerCase()] = 1;
                    if (!rowId) { continue; }
                }
                try {
                    // PUT prepisuje celý riadok — posielame ho vždy celý vrátane attribute_id.
                    await apiJson('/attribute-predefined-value/' + (rowId || 0), {
                        method: 'PUT',
                        body: {
                            attribute_id: id,
                            value: value,
                            color: tr.querySelector('[name="color"]').value.trim() || null,
                            image: tr.querySelector('[name="image"]').value.trim() || null,
                            priority: num(tr.querySelector('[name="priority"]').value)
                        }
                    });
                    rowId ? report.saved++ : report.added++;
                } catch (e) {
                    report.errors.push('Hodnotu „' + value + '“ sa nepodarilo uložiť: ' + e.message);
                }
            }
            return report;
        }

        var del = root.querySelector('[data-delete-attribute]');
        if (del) {
            del.addEventListener('click', async function () {
                if (!window.confirm('Naozaj zmazať atribút ' + (attribute.title || '') + ' aj so všetkými hodnotami?')) {
                    return;
                }
                busy(true);
                try {
                    await apiJson('/attribute/' + id, { method: 'DELETE' });
                    window.location.href = LIST_URL;
                } catch (e) {
                    busy(false);
                    notice('Atribút sa nepodarilo zmazať: ' + e.message, 'error');
                }
            });
        }
    }

    if (root.hasAttribute('data-attribute-id')) {
        initDetail();
    } else {
        initList();
    }
})();
