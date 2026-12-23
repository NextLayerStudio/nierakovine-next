/**
 * AdminFileField — zdieľaný upload JEDNÉHO súboru (PDF/dokument) pre admin formuláre.
 *
 * Progresívne vylepší <input type="text" class="js-file-upload" data-upload-url="..."
 *                              data-accept=".pdf" data-list-url="...">:
 *   - zobrazí odkaz na aktuálny súbor (ak je cesta vyplnená),
 *   - pridá tlačidlo „Nahrať súbor…", ktoré pošle súbor AJAXom na data-upload-url,
 *   - po úspechu vloží vrátenú cestu do inputu,
 *   - ak je zadané data-list-url, pridá aj <select> na výber spomedzi už nahraných súborov.
 *
 * data-list-url je voliteľné — bez neho sa widget správa presne ako predtým (len upload).
 * Endpoint vracia { ok: true, files: [{ path, name, size }] }.
 *
 * data-locale-hint="sk,en" (voliteľné) pridá pod pole nápovedu ku konvencii jazykových
 * variantov: `nazov-sk.pdf` / `nazov-en.pdf`. Prepis za behu robí LocalizedAssetResolver
 * (modules/pages) — na EN stránke sa podstrčí `-en` variant, ak na disku existuje.
 * Je to opt-in, aby sa hláška neobjavovala pri poliach, kde jazykový variant nedáva zmysel.
 *
 * Upload endpoint vracia JSON { ok: true, path: '/files/...' } alebo { error: '...' }.
 * Pôvodný <input> ostáva nositeľom hodnoty (formulár odošle cestu ako doteraz).
 * Auto-init na DOMContentLoaded; pre dynamický obsah zavolaj AdminFileField.init(container).
 */
window.AdminFileField = (function () {
    'use strict';

    function basename(p) { return (p || '').split('/').pop(); }

    function enhance(input) {
        if (!input || input.dataset.fileReady) return;
        var url = input.getAttribute('data-upload-url');
        if (!url) return;
        input.dataset.fileReady = '1';

        var accept = input.getAttribute('data-accept') || '';

        var wrap = document.createElement('div');
        wrap.className = 'file-upload';
        input.parentNode.insertBefore(wrap, input);

        // Pôvodný input ostáva nositeľom hodnoty, ale skryjeme ho — cestu nikto neprepisuje
        // ručne, nastavuje ju výber zo zoznamu alebo upload. Aktuálny súbor je aj tak vidno
        // v .file-upload__current, a to čitateľnejšie (názov + odkaz namiesto celej cesty).
        wrap.appendChild(input);
        input.classList.remove('js-file-upload');
        input.classList.add('file-upload__path');
        input.hidden = true;

        var controls = document.createElement('div');
        controls.className = 'file-upload__controls';
        wrap.appendChild(controls);

        var current = document.createElement('a');
        current.className = 'file-upload__current';
        current.target = '_blank';

        var label = document.createElement('label');
        label.className = 'button buttonSmall file-upload__btn';

        var btnText = document.createElement('span');
        label.appendChild(btnText);

        var file = document.createElement('input');
        file.type = 'file';
        if (accept) file.accept = accept;
        file.hidden = true;
        label.appendChild(file);

        var status = document.createElement('span');
        status.className = 'file-upload__status';

        // Výber spomedzi už nahraných súborov — len ak je zadané data-list-url.
        var listUrl = input.getAttribute('data-list-url');
        var picker = null;
        if (listUrl) {
            picker = document.createElement('select');
            picker.className = 'file-upload__picker';
            picker.innerHTML = '<option value="">— vybrať z nahraných —</option>';
            controls.appendChild(picker);

            picker.addEventListener('change', function () {
                if (picker.value) {
                    input.value = picker.value;
                    renderCurrent();
                    status.textContent = '';
                    status.className = 'file-upload__status';
                }
            });
        }

        controls.appendChild(current);
        controls.appendChild(label);
        controls.appendChild(status);

        // Nápoveda ku konvencii jazykových variantov — len keď o ňu pole požiada.
        var localeHint = (input.getAttribute('data-locale-hint') || '').split(',')
            .map(function (l) { return l.trim(); }).filter(Boolean);
        if (localeHint.length > 1) {
            var hint = document.createElement('small');
            hint.className = 'file-upload__hint';
            hint.textContent = 'Jazykové verzie: pomenujte súbory rovnako a odlíšte ich príponou pred koncovkou — '
                + localeHint.map(function (l) { return 'nazov-' + l + '.pdf'; }).join(' / ')
                + '. Na stránke v inom jazyku sa automaticky ponúkne príslušný variant, ak existuje.';
            wrap.appendChild(hint);
        }

        function renderCurrent() {
            var v = (input.value || '').trim();
            if (v) {
                current.textContent = basename(v);
                current.href = v;
                current.style.display = '';
                btnText.textContent = 'Nahradiť…';
            } else {
                current.textContent = '';
                current.removeAttribute('href');
                current.style.display = 'none';
                btnText.textContent = 'Nahrať súbor…';
            }
        }
        renderCurrent();
        input.addEventListener('input', renderCurrent);

        /** Naplní <select> zoznamom nahraných súborov a predvolí ten aktuálny. */
        function nacitajZoznam() {
            if (!picker) return;

            fetch(listUrl, { headers: { 'X-Requested-With': 'XMLHttpRequest' } })
                .then(function (r) { return r.json(); })
                .then(function (res) {
                    if (!res || !res.ok || !res.files) return;

                    var html = '<option value="">— vybrať z nahraných —</option>';
                    res.files.forEach(function (f) {
                        var kb = f.size ? ' (' + Math.round(f.size / 1024) + ' kB)' : '';
                        html += '<option value="' + f.path + '">' + f.name + kb + '</option>';
                    });
                    picker.innerHTML = html;

                    // Ak aktuálna hodnota v zozname je, predvoľ ju; ak nie, ostane prázdna
                    // voľba a hodnota v inpute sa nezmení (napr. externá alebo stará cesta).
                    picker.value = (input.value || '').trim();
                })
                .catch(function () { /* zoznam je len pomôcka — upload funguje aj tak */ });
        }
        nacitajZoznam();

        file.addEventListener('change', function () {
            var f = file.files[0];
            if (!f) return;
            status.textContent = 'Nahrávam…';
            status.className = 'file-upload__status is-loading';

            var fd = new FormData();
            fd.append('file', f);

            fetch(url, { method: 'POST', body: fd, headers: { 'X-Requested-With': 'XMLHttpRequest' } })
                .then(function (r) { return r.json(); })
                .then(function (res) {
                    if (res && res.ok && res.path) {
                        input.value = res.path;
                        renderCurrent();
                        nacitajZoznam();   // nový súbor musí pribudnúť aj do výberu
                        status.textContent = 'Nahraté ✓';
                        status.className = 'file-upload__status is-ok';
                    } else {
                        status.textContent = (res && res.error) ? res.error : 'Chyba pri nahrávaní.';
                        status.className = 'file-upload__status is-err';
                    }
                })
                .catch(function () {
                    status.textContent = 'Chyba pri nahrávaní.';
                    status.className = 'file-upload__status is-err';
                })
                .finally(function () { file.value = ''; });
        });
    }

    function init(root) {
        (root || document).querySelectorAll('input.js-file-upload').forEach(enhance);
    }

    document.addEventListener('DOMContentLoaded', function () { init(document); });

    return { init: init, enhance: enhance };
})();
