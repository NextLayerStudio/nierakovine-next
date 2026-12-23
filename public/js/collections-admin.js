/**
 * Admin modulu Kolekcie produktov.
 *
 * - [data-col-confirm]       formulár (mazanie) sa odošle až po potvrdení
 * - [data-col-editor]        editor kolekcie: našepkávač produktov + riadky s prioritou
 *                            (odosiela sa obyčajný POST formulár, validuje CollectionService)
 * - [data-col-product-tab]   karta Kolekcie v úprave produktu — číta a ukladá cez us-admin API
 *                            /api/v1/us-admin/product-collections/{id} (JWT z /admin/api-token)
 */
(function () {
    'use strict';

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function debounce(fn, ms) {
        var t = null;
        return function () {
            var args = arguments;
            clearTimeout(t);
            t = setTimeout(function () { fn.apply(null, args); }, ms);
        };
    }

    // ── potvrdenie mazania ──────────────────────────────────────────────────
    document.querySelectorAll('form[data-col-confirm]').forEach(function (form) {
        form.addEventListener('submit', function (e) {
            if (!window.confirm(form.getAttribute('data-col-confirm'))) {
                e.preventDefault();
            }
        });
    });

    // ── editor kolekcie ─────────────────────────────────────────────────────
    document.querySelectorAll('[data-col-editor]').forEach(function (form) {
        var searchUrl = form.getAttribute('data-search-url');
        var input = form.querySelector('[data-col-search]');
        var results = form.querySelector('[data-col-results]');
        var rows = form.querySelector('[data-col-rows]');
        var empty = form.querySelector('[data-col-empty]');
        var seq = rows.querySelectorAll('[data-col-row]').length;

        function productIds() {
            return Array.prototype.map.call(
                rows.querySelectorAll('input[name$="[product_id]"]'),
                function (el) { return parseInt(el.value, 10); }
            );
        }

        function priorities() {
            return Array.prototype.map.call(rows.querySelectorAll('[data-col-priority]'), function (el) {
                return parseInt(el.value, 10) || 0;
            });
        }

        // Nový produkt ide na koniec: o 10 menej než najnižšia priorita (prvý dostane 100).
        function nextPriority() {
            var list = priorities();
            return list.length ? Math.min.apply(null, list) - 10 : 100;
        }

        function syncEmpty() {
            empty.hidden = rows.querySelector('[data-col-row]') !== null;
        }

        // Riadky zoradené ako na webe: vyššia priorita skôr, pri zhode pôvodné poradie.
        function sortRows() {
            var list = Array.prototype.slice.call(rows.querySelectorAll('[data-col-row]'));
            list.map(function (row, i) {
                return { row: row, i: i, p: parseInt(row.querySelector('[data-col-priority]').value, 10) || 0 };
            }).sort(function (a, b) {
                return b.p - a.p || a.i - b.i;
            }).forEach(function (item) {
                rows.appendChild(item.row);
            });
        }

        function addRow(p) {
            if (productIds().indexOf(p.id) !== -1) {
                return;
            }
            var i = seq++;
            var tr = document.createElement('tr');
            tr.setAttribute('data-col-row', '');
            tr.innerHTML =
                '<td data-label="" class="colThumbCell">' +
                    (p.image_url
                        ? '<img class="colThumb" src="' + esc(p.image_url) + '" alt="" loading="lazy" width="48" height="48">'
                        : '<span class="colThumb colThumb--empty" aria-hidden="true"></span>') +
                '</td>' +
                '<td data-label="Produkt">' +
                    '<a href="/admin/products/edit/' + p.id + '" target="_blank" rel="noopener">' + esc(p.title) + '</a> ' +
                    '<span class="ai-muted">#' + p.id + (p.code ? ' · ' + esc(p.code) : '') + '</span>' +
                    (p.status !== 1 ? ' <span class="status status--inactive">skrytý — na webe sa nezobrazí</span>' : '') +
                    '<input type="hidden" name="products[' + i + '][product_id]" value="' + p.id + '">' +
                '</td>' +
                '<td data-label="Priorita">' +
                    '<input type="number" step="1" class="colPriority" id="colPriority' + i + '" aria-label="Priorita produktu ' + esc(p.title) + '"' +
                    ' name="products[' + i + '][priority]" value="' + nextPriority() + '" data-col-priority>' +
                '</td>' +
                '<td data-label="" class="cellActions"><button type="button" class="button red" data-col-remove>Odobrať</button></td>';
            rows.appendChild(tr);
            syncEmpty();
        }

        function hideResults() {
            results.hidden = true;
            results.innerHTML = '';
        }

        var search = debounce(function (q) {
            if (q.length < 2 && !/^\d+$/.test(q)) {
                hideResults();
                return;
            }
            fetch(searchUrl + '?q=' + encodeURIComponent(q), { credentials: 'same-origin', headers: { Accept: 'application/json' } })
                .then(function (r) { return r.ok ? r.json() : []; })
                .then(function (list) {
                    if (input.value.trim() !== q) {
                        return;
                    }
                    var taken = productIds();
                    if (!list.length) {
                        results.innerHTML = '<li class="colResults__none">Nič sa nenašlo.</li>';
                        results.hidden = false;
                        return;
                    }
                    results.innerHTML = list.map(function (p, idx) {
                        var inside = taken.indexOf(p.id) !== -1;
                        return '<li><button type="button" class="colResults__item" data-idx="' + idx + '"' + (inside ? ' disabled' : '') + '>' +
                            (p.image_url ? '<img class="colThumb" src="' + esc(p.image_url) + '" alt="" width="48" height="48">' : '<span class="colThumb colThumb--empty" aria-hidden="true"></span>') +
                            '<span>' + esc(p.title) + ' <span class="ai-muted">#' + p.id + (p.code ? ' · ' + esc(p.code) : '') +
                            (p.status !== 1 ? ' · skrytý' : '') + (inside ? ' · už v kolekcii' : '') + '</span></span>' +
                            '</button></li>';
                    }).join('');
                    results.hidden = false;
                    results.querySelectorAll('[data-idx]').forEach(function (btn) {
                        btn.addEventListener('click', function () {
                            addRow(list[parseInt(btn.getAttribute('data-idx'), 10)]);
                            input.value = '';
                            hideResults();
                            input.focus();
                        });
                    });
                })
                .catch(hideResults);
        }, 250);

        input.addEventListener('input', function () { search(input.value.trim()); });
        input.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                // Enter v hľadaní nesmie odoslať celý formulár — vyberie prvý výsledok.
                e.preventDefault();
                var first = results.querySelector('[data-idx]:not([disabled])');
                if (first) {
                    first.click();
                }
            } else if (e.key === 'Escape') {
                hideResults();
            }
        });

        rows.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-col-remove]');
            if (btn) {
                btn.closest('[data-col-row]').remove();
                syncEmpty();
            }
        });
        rows.addEventListener('change', function (e) {
            if (e.target.matches('[data-col-priority]')) {
                sortRows();
                e.target.focus();
            }
        });

        syncEmpty();
    });

    // ── karta Kolekcie v úprave produktu ────────────────────────────────────
    document.querySelectorAll('[data-col-product-tab]').forEach(function (root) {
        var api = root.getAttribute('data-api');
        var tokenUrl = root.getAttribute('data-token-url');
        var productId = root.getAttribute('data-product-id');
        var list = root.querySelector('[data-col-list]');
        var select = root.querySelector('[data-col-select]');
        var addBtn = root.querySelector('[data-col-add]');
        var msg = root.querySelector('[data-col-msg]');
        var token = null;
        var current = [];
        var loaded = false;

        function getToken() {
            if (token) {
                return Promise.resolve(token);
            }
            return fetch(tokenUrl, { credentials: 'same-origin' })
                .then(function (r) { return r.json(); })
                .then(function (j) { token = j.token || null; return token; });
        }

        function call(url, opts) {
            opts = opts || {};
            return getToken().then(function (t) {
                var headers = { Accept: 'application/json' };
                if (t) {
                    headers.Authorization = 'Bearer ' + t;
                }
                if (opts.body) {
                    headers['Content-Type'] = 'application/json';
                }
                return fetch(url, { method: opts.method || 'GET', headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
            }).then(function (r) {
                return r.json().then(function (j) {
                    if (!r.ok) {
                        throw new Error(j.error || ('HTTP ' + r.status));
                    }
                    return j;
                });
            });
        }

        function say(text, ok) {
            msg.textContent = text;
            msg.className = 'save-msg ' + (ok ? 'ok' : 'err');
        }

        function render() {
            if (!current.length) {
                list.innerHTML = '<p class="ai-empty">Produkt nie je v žiadnej kolekcii.</p>';
            } else {
                list.innerHTML = '<ul class="colChips">' + current.map(function (c) {
                    return '<li class="colChip">' +
                        '<a href="/admin/collections/' + c.id + '" target="_blank" rel="noopener">' + esc(c.name) + '</a>' +
                        ' <span class="ai-muted">' + esc(c.group_name) + ' · ' + c.products_count + ' prod.</span>' +
                        ' <button type="button" class="colChip__remove" data-remove="' + c.id + '" aria-label="Odobrať z kolekcie ' + esc(c.name) + '">✕</button>' +
                        '</li>';
                }).join('') + '</ul>';
            }
            var ids = current.map(function (c) { return c.id; });
            Array.prototype.forEach.call(select.options, function (o) {
                o.disabled = o.value !== '' && ids.indexOf(parseInt(o.value, 10)) !== -1;
            });
        }

        function save(ids) {
            say('Ukladám…', true);
            return call(api + '/product-collections/' + productId, { method: 'PUT', body: { collection_ids: ids } })
                .then(function (j) { current = j.data; render(); say('Uložené ✓', true); })
                .catch(function (err) { say('Chyba: ' + err.message, false); });
        }

        function load() {
            if (loaded) {
                return;
            }
            loaded = true;
            list.innerHTML = '<p class="ai-muted">Načítavam…</p>';
            Promise.all([
                call(api + '/product-collections/' + productId),
                call(api + '/collections?size=500')
            ]).then(function (res) {
                current = res[0].data;
                select.innerHTML = '<option value="">— vyberte kolekciu —</option>' + res[1].data.map(function (c) {
                    return '<option value="' + c.id + '">' + esc(c.name) + ' (' + esc(c.group_name) + ')</option>';
                }).join('');
                render();
            }).catch(function (err) {
                loaded = false;
                list.innerHTML = '<p class="ai-notice ai-notice--err">Kolekcie sa nenačítali: ' + esc(err.message) + '</p>';
            });
        }

        addBtn.addEventListener('click', function () {
            var id = parseInt(select.value, 10);
            if (!id) {
                return;
            }
            var ids = current.map(function (c) { return c.id; });
            if (ids.indexOf(id) === -1) {
                ids.push(id);
            }
            select.value = '';
            save(ids);
        });

        list.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-remove]');
            if (!btn) {
                return;
            }
            var id = parseInt(btn.getAttribute('data-remove'), 10);
            save(current.map(function (c) { return c.id; }).filter(function (x) { return x !== id; }));
        });

        // Načíta sa až pri otvorení karty (rovnako ako ostatné karty produktu).
        var tabBtn = document.querySelector('[data-col-tab-button]');
        if (tabBtn) {
            tabBtn.addEventListener('click', load);
        }
        if (root.closest('.tab-panel.active')) {
            load();
        }
    });
})();
