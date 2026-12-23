/**
 * Radenie admin tabuliek podľa stĺpcov.
 *
 * Zapne sa na každej tabuľke s atribútom `data-sortable`; radiť sa dá podľa
 * stĺpcov, ktorých `<th>` má `data-sort`. Hodnotu berie z `data-sort-value`
 * bunky (závažnosť má rebríček, dátum timestamp), inak z jej textu.
 *
 * Bez JavaScriptu ostáva tabuľka použiteľná v poradí, v akom ju poslal server —
 * radenie je nadstavba, nie podmienka.
 *
 * Kód pochádza z modulu accessibility, kde bol inline v šablóne. Sem sa presunul,
 * keď ho začal potrebovať aj link-checker; trieda tlačidla je preto neutrálna
 * (`ai-sort`, štýl v `_adminKit.scss`), nie modulová.
 */
(function () {
    'use strict';

    function value(row, index) {
        var cell = row.children[index];
        if (!cell) { return ''; }

        return cell.hasAttribute('data-sort-value')
            ? cell.getAttribute('data-sort-value')
            : cell.textContent.trim();
    }

    function compare(a, b) {
        var na = parseFloat(a.replace(',', '.'));
        var nb = parseFloat(b.replace(',', '.'));

        // Číselne len keď sú číslami OBE hodnoty a nič iné v nich nie je —
        // inak by „404 Not Found" porovnalo ako 404 a zvyšok zahodilo.
        if (!isNaN(na) && !isNaN(nb)
            && /^[-+]?[0-9.,\s]+%?$/.test(a) && /^[-+]?[0-9.,\s]+%?$/.test(b)) {
            return na - nb;
        }

        // `numeric: true` zaradí „4.1.2" za „1.3.1" podľa čísel, nie znak po znaku.
        return a.localeCompare(b, 'sk', { numeric: true, sensitivity: 'base' });
    }

    function init(table) {
        var body = table.tBodies[0];
        if (!body || table.hasAttribute('data-sort-ready')) { return; }
        table.setAttribute('data-sort-ready', '');

        var heads = Array.prototype.slice.call(
            table.tHead ? table.tHead.rows[0].cells : []
        );

        heads.forEach(function (th, index) {
            if (!th.hasAttribute('data-sort')) { return; }

            var label = th.textContent.trim();
            th.textContent = '';
            th.setAttribute('aria-sort', 'none');

            // Tlačidlo, nie klikateľné `<th>`: takto je stĺpec dosiahnuteľný
            // klávesnicou a čítačka ho ohlási ako ovládací prvok.
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ai-sort';
            btn.innerHTML = '<span></span><span class="ai-sort__arrow" aria-hidden="true"></span>';
            btn.firstChild.textContent = label;
            btn.title = 'Zoradiť podľa: ' + label;
            th.appendChild(btn);

            btn.addEventListener('click', function () {
                var descending = th.getAttribute('aria-sort') === 'ascending';

                heads.forEach(function (other) {
                    if (other.hasAttribute('data-sort')) {
                        other.setAttribute('aria-sort', 'none');
                    }
                });
                th.setAttribute('aria-sort', descending ? 'descending' : 'ascending');

                var rows = Array.prototype.slice.call(body.rows);
                rows.sort(function (r1, r2) {
                    var result = compare(value(r1, index), value(r2, index));

                    return descending ? -result : result;
                });
                rows.forEach(function (row) { body.appendChild(row); });
            });
        });
    }

    function scan(root) {
        (root || document).querySelectorAll('table[data-sortable]').forEach(init);
    }

    scan();

    // Tabuľka dokreslená AJAXom (napr. filtrovanie nálezov v kontrole odkazov)
    // sa musí zapojiť tiež — `data-sort-ready` zabráni dvojitej inicializácii.
    document.addEventListener('admin:content-changed', function (e) {
        scan(e.target instanceof Element ? e.target : document);
    });

    window.adminTableSort = { scan: scan };
})();
