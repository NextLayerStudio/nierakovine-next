/**
 * Editor množstevných zliav (šablóna cart-promotions/_tierEditor.twig).
 *
 * Každý [data-qd-editor] ukazuje všetky zľavy jedného cieľa (celý web / kategória / produkt)
 * so zoznamom distribútorov, pre ktorých platia, a formulár na pridanie / úpravu zľavy:
 * stupne + zaškrtnutí distribútori. Dáta idú cez JSON endpoint admin/cart-promotions/mnozstevne/sada.
 * Cieľ je pevný (data-target — karta Ceny v úprave produktu), alebo sa číta z poľa
 * data-target-from (výber kategórie, hľadanie produktu na stránke Množstevné zľavy).
 */
(function () {
    'use strict';

    function formatPercent(value) {
        var n = Number(value);
        return (Math.round(n) === n ? String(n) : n.toFixed(2)).replace('.', ',');
    }

    function tiersText(group) {
        if (group.none) {
            return 'bez množstevnej zľavy';
        }
        return group.tiers.map(function (t) {
            return 'od ' + t.min_qty + ' ks −' + formatPercent(t.percent) + ' %';
        }).join(' · ');
    }

    function initEditor(root) {
        var q = function (name) { return root.querySelector('[data-qd="' + name + '"]'); };
        var targetFrom = root.getAttribute('data-target-from');
        var sourceEl = targetFrom ? document.querySelector(targetFrom) : null;
        var form = q('form');
        var rowsEl = q('rows');
        var noneEl = q('none');          // prepínač „Bez množstevnej zľavy“
        var tiersModeEl = q('mode-tiers'); // prepínač „Zľava podľa počtu kusov“
        var msgEl = q('msg');
        var formMsgEl = q('form-msg');
        var state = { groups: [], distributors: [], editing: null }; // editing = upravovaná skupina alebo {} pri novej

        function target() {
            return sourceEl ? sourceEl.value : root.getAttribute('data-target');
        }

        function showMessage(kind, text) {
            msgEl.hidden = !text;
            msgEl.className = text ? 'flash flash--' + kind : '';
            msgEl.textContent = '';
            if (Array.isArray(text)) {
                var ul = document.createElement('ul');
                text.forEach(function (t) {
                    var li = document.createElement('li');
                    li.textContent = t;
                    ul.appendChild(li);
                });
                msgEl.appendChild(ul);
            } else if (text) {
                msgEl.textContent = text;
            }
        }

        function request(method, body) {
            var url = root.getAttribute('data-url');
            var opts = { credentials: 'same-origin' };
            if (method === 'GET') {
                url += '?' + new URLSearchParams({ scope: root.getAttribute('data-scope'), target: target() || '' }).toString();
            } else {
                body.scope = root.getAttribute('data-scope');
                body.target = target() || '';
                body._token = root.getAttribute('data-token');
                opts.method = 'POST';
                opts.headers = { 'Content-Type': 'application/json' };
                opts.body = JSON.stringify(body);
            }
            return fetch(url, opts).then(function (r) {
                return r.json().then(function (j) { return { ok: r.ok, data: j }; });
            });
        }

        // ── zoznam zliav ─────────────────────────────────────────────────────
        function renderList(data) {
            state.groups = data.groups || [];
            state.distributors = data.distributors || [];
            var tbody = q('groups');
            tbody.innerHTML = '';
            state.groups.forEach(function (g) {
                var tr = q('group-template').content.firstElementChild.cloneNode(true);
                tr.querySelector('[data-qd="g-dists"]').textContent = g.labels.join(', ');
                tr.querySelector('[data-qd="g-tiers"]').textContent = tiersText(g);
                tr.querySelector('[data-qd="g-edit"]').addEventListener('click', function () { openForm(g); });
                tr.querySelector('[data-qd="g-delete"]').addEventListener('click', function () {
                    if (window.confirm('Zmazať zľavu pre: ' + g.labels.join(', ') + '?')) {
                        save({ distributors: [], replace: g.distributor_ids });
                    }
                });
                tbody.appendChild(tr);
            });
            q('list-wrap').hidden = state.groups.length === 0;
            q('empty').hidden = state.groups.length > 0;

            var eff = q('effective');
            eff.hidden = !data.effective;
            eff.textContent = data.effective
                ? 'Bez vlastnej zľavy platí ' + data.effective.label + ': ' + tiersText({ none: false, tiers: data.effective.tiers }) + '.'
                : '';
        }

        // ── formulár ─────────────────────────────────────────────────────────
        function syncForm() {
            var none = noneEl ? noneEl.checked : false;
            q('rows-wrap').hidden = none;
        }

        function addRow(tier) {
            var row = q('row-template').content.firstElementChild.cloneNode(true);
            row.querySelector('[data-qd="qty"]').value = tier ? tier.min_qty : '';
            row.querySelector('[data-qd="pct"]').value = tier ? tier.percent : '';
            row.querySelector('[data-qd="remove"]').addEventListener('click', function () { row.remove(); });
            rowsEl.appendChild(row);
            return row;
        }

        // Distribútori pod sebou; pri každom, čo mu platí teraz — aby bolo jasné, čo zaškrtnutie zmení.
        function renderDistributors(group) {
            var wrap = q('dists');
            wrap.innerHTML = '';
            var mine = group && group.distributor_ids ? group.distributor_ids : [];
            var groupOf = function (id) {
                return state.groups.filter(function (g) { return g.distributor_ids.indexOf(id) !== -1; })[0] || null;
            };
            var defaultGroup = groupOf(0);
            var withoutOwn = state.distributors.filter(function (d) { return !groupOf(d.id); }).map(function (d) { return d.name; });

            var options = [{
                id: 0,
                name: state.distributors.length ? 'Ostatní distribútori' : 'Všetci',
                hint: state.distributors.length
                    ? 'všetci, ktorí nemajú vlastnú zľavu' + (withoutOwn.length ? ' — teraz: ' + withoutOwn.join(', ') : ' — teraz nikto')
                    : ''
            }].concat(state.distributors.map(function (d) {
                var g = groupOf(d.id);
                var hint;
                if (g && g === group) {
                    hint = 'v tejto zľave';
                } else if (g) {
                    hint = 'teraz má inú zľavu: ' + tiersText(g) + ' — zaškrtnutím ju nahradíte touto';
                } else if (defaultGroup && defaultGroup !== group) {
                    hint = 'teraz platí zľava ostatných: ' + tiersText(defaultGroup);
                } else {
                    hint = 'teraz bez vlastnej zľavy';
                }
                return { id: d.id, name: d.name, hint: hint };
            }));

            options.forEach(function (o) {
                var row = document.createElement('p');
                var label = document.createElement('label');
                label.className = 'ai-checkbox-label';
                var cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.value = String(o.id);
                cb.setAttribute('data-qd', 'dist');
                // Nová zľava, keď ešte žiadna nie je: predvolene „ostatní“ = platí všade.
                cb.checked = mine.indexOf(o.id) !== -1 || (!group.distributor_ids && state.groups.length === 0 && o.id === 0);
                var name = document.createElement('strong');
                name.textContent = o.name;
                label.appendChild(cb);
                label.appendChild(name);
                row.appendChild(label);
                if (o.hint) {
                    row.appendChild(document.createElement('br'));
                    var hint = document.createElement('span');
                    hint.className = 'ai-muted';
                    hint.textContent = o.hint;
                    row.appendChild(hint);
                }
                wrap.appendChild(row);
            });
            // Web bez distribútorov: jediná voľba, netreba ju ukazovať.
            q('dist-wrap').hidden = state.distributors.length === 0;
        }

        // Chyba uloženia patrí do okna — pod ním by ju nebolo vidno.
        function showFormError(text) {
            formMsgEl.hidden = !text;
            formMsgEl.textContent = Array.isArray(text) ? text.join(' ') : (text || '');
        }

        function openForm(group) {
            state.editing = group || {};
            rowsEl.innerHTML = '';
            (group && !group.none ? group.tiers : []).forEach(addRow);
            if (!group || group.none) {
                if (!rowsEl.children.length) { addRow(null); }
            }
            if (noneEl) { noneEl.checked = !!(group && group.none); }
            if (tiersModeEl) { tiersModeEl.checked = !(group && group.none); }
            q('form-title').textContent = group ? 'Upraviť zľavu' : 'Nová zľava';
            renderDistributors(state.editing);
            syncForm();
            showMessage('', '');
            showFormError('');
            if (!form.open) { form.showModal(); }
            var first = rowsEl.querySelector('[data-qd="qty"]');
            if (first && !group) { first.focus(); }
        }

        function closeForm() {
            if (form.open) { form.close(); }
            state.editing = null;
        }

        function save(body) {
            var button = q('save');
            button.disabled = true;
            return request('POST', body).then(function (res) {
                button.disabled = false;
                if (!res.ok) {
                    var err = res.data.errors || res.data.error || 'Uloženie zlyhalo.';
                    form.open ? showFormError(err) : showMessage('error', err);
                    return;
                }
                if (root.hasAttribute('data-reload')) {
                    window.location.reload();
                    return;
                }
                closeForm();
                renderList(res.data);
                showMessage('success', body.distributors.length ? 'Množstevná zľava uložená.' : 'Množstevná zľava zmazaná.');
            }).catch(function () {
                button.disabled = false;
                form.open ? showFormError('Uloženie zlyhalo.') : showMessage('error', 'Uloženie zlyhalo.');
            });
        }

        function submitForm() {
            var chosen = Array.prototype.filter.call(q('dists').querySelectorAll('[data-qd="dist"]'), function (cb) { return cb.checked; })
                .map(function (cb) { return Number(cb.value); });
            if (state.distributors.length === 0) {
                chosen = [0];
            }
            if (!chosen.length) {
                showFormError('Zaškrtnite aspoň jedného distribútora, pre ktorého zľava platí.');
                return;
            }
            save({
                distributors: chosen,
                replace: state.editing && state.editing.distributor_ids ? state.editing.distributor_ids : [],
                none: noneEl ? noneEl.checked : false,
                tiers: Array.prototype.map.call(rowsEl.children, function (row) {
                    return { min_qty: row.querySelector('[data-qd="qty"]').value, percent: row.querySelector('[data-qd="pct"]').value };
                })
            });
        }

        function load() {
            var hasTarget = root.getAttribute('data-scope') === 'all' || !!target();
            q('body').hidden = !hasTarget;
            q('pick').hidden = hasTarget;
            closeForm();
            showMessage('', '');
            if (!hasTarget) {
                return;
            }
            request('GET').then(function (res) {
                if (!res.ok) {
                    showMessage('error', res.data.error || 'Načítanie zlyhalo.');
                    return;
                }
                renderList(res.data);
            }).catch(function () { showMessage('error', 'Načítanie zlyhalo.'); });
        }

        q('add').addEventListener('click', function () { openForm(null); });
        q('add-tier').addEventListener('click', function () { addRow(null).querySelector('[data-qd="qty"]').focus(); });
        q('save').addEventListener('click', submitForm);
        q('cancel').addEventListener('click', closeForm);
        q('cancel-x').addEventListener('click', closeForm);
        // Esc zatvorí <dialog> sám — stav úpravy treba zahodiť aj vtedy.
        form.addEventListener('close', function () { state.editing = null; });
        if (noneEl) { noneEl.addEventListener('change', syncForm); }
        if (tiersModeEl) { tiersModeEl.addEventListener('change', syncForm); }
        if (sourceEl) { sourceEl.addEventListener('change', load); }
        root.qdLoad = load;
        load();
    }

    // Hľadanie produktu: datalist plnený zo servera, vybraná položka „ID — názov“ nastaví skryté ID.
    function initProductSearch(input) {
        var list = document.getElementById(input.getAttribute('list'));
        var hidden = document.getElementById('qdProduct');
        var timer = null;

        input.addEventListener('input', function () {
            var match = /^(\d+) — /.exec(input.value);
            if (match) {
                if (hidden.value !== match[1]) {
                    hidden.value = match[1];
                    hidden.dispatchEvent(new Event('change'));
                }
                return;
            }
            window.clearTimeout(timer);
            timer = window.setTimeout(function () {
                var term = input.value.trim();
                if (term.length < 2 && !/^\d+$/.test(term)) {
                    return;
                }
                fetch(input.getAttribute('data-search-url') + '?q=' + encodeURIComponent(term), { credentials: 'same-origin' })
                    .then(function (r) { return r.json(); })
                    .then(function (items) {
                        list.innerHTML = '';
                        items.forEach(function (p) {
                            var opt = document.createElement('option');
                            opt.value = p.id + ' — ' + p.title + (p.sku ? ' (' + p.sku + ')' : '');
                            list.appendChild(opt);
                        });
                    });
            }, 250);
        });
    }

    // „Upraviť“ v tabuľkách nastavených sád: otvorí editor daného cieľa so všetkými jeho zľavami.
    function initEditButtons() {
        document.querySelectorAll('[data-qd-edit]').forEach(function (button) {
            button.addEventListener('click', function () {
                var selector = button.getAttribute('data-qd-edit');
                var source = document.querySelector(selector);
                var editor = document.querySelector('[data-qd-editor][data-target-from="' + selector + '"]');
                if (!source || !editor) {
                    return;
                }
                source.value = button.getAttribute('data-target');
                var label = button.getAttribute('data-label');
                var query = document.getElementById('qdProductQuery');
                if (label && query && selector === '#qdProduct') {
                    query.value = label;
                }
                editor.qdLoad();
                editor.closest('fieldset').scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });
    }

    function init() {
        document.querySelectorAll('[data-qd-editor]').forEach(initEditor);
        var search = document.getElementById('qdProductQuery');
        if (search) {
            initProductSearch(search);
        }
        initEditButtons();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
