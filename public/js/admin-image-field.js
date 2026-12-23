/**
 * AdminImageField — zdieľaný upload obrázka s náhľadom pre admin formuláre.
 *
 * Progresívne vylepší <input type="text" class="js-image-upload" data-upload-url="...">:
 *   - zobrazí náhľad aktuálnej cesty,
 *   - pridá tlačidlo „Nahrať obrázok…", ktoré pošle súbor AJAXom na data-upload-url,
 *   - po úspechu vloží vrátenú cestu do inputu a obnoví náhľad.
 *
 * API endpoint musí vrátiť JSON { ok: true, path: '/files/...' } alebo { error: '...' }.
 * Pôvodný <input> ostáva nositeľom hodnoty, takže formulár odošle cestu ako doteraz.
 * Auto-init na DOMContentLoaded; pre dynamický obsah zavolaj AdminImageField.init(container).
 */
window.AdminImageField = (function () {
    'use strict';

    function enhance(input) {
        if (!input || input.dataset.imgReady) return;
        var url = input.getAttribute('data-upload-url');
        if (!url) return;
        input.dataset.imgReady = '1';

        var wrap = document.createElement('div');
        wrap.className = 'img-upload';
        input.parentNode.insertBefore(wrap, input);

        var preview = document.createElement('div');
        preview.className = 'img-upload__preview';
        var img = document.createElement('img');
        img.alt = '';
        preview.appendChild(img);

        var controls = document.createElement('div');
        controls.className = 'img-upload__controls';

        wrap.appendChild(preview);
        wrap.appendChild(controls);

        // Presuň pôvodný input medzi ovládacie prvky (ostáva nositeľom hodnoty).
        controls.appendChild(input);
        input.classList.remove('js-image-upload');
        input.classList.add('img-upload__path');

        var label = document.createElement('label');
        label.className = 'button img-upload__btn';
        label.textContent = 'Nahrať obrázok…';
        var file = document.createElement('input');
        file.type = 'file';
        file.accept = 'image/*';
        file.hidden = true;
        label.appendChild(file);

        var status = document.createElement('span');
        status.className = 'img-upload__status';

        controls.appendChild(label);
        controls.appendChild(status);

        function renderPreview() {
            var v = (input.value || '').trim();
            if (v) {
                img.src = v;
                img.style.display = '';
                preview.classList.remove('img-upload__preview--empty');
            } else {
                img.removeAttribute('src');
                img.style.display = 'none';
                preview.classList.add('img-upload__preview--empty');
            }
        }
        renderPreview();
        input.addEventListener('input', renderPreview);

        file.addEventListener('change', function () {
            var f = file.files[0];
            if (!f) return;
            status.textContent = 'Nahrávam…';
            status.className = 'img-upload__status is-loading';

            var fd = new FormData();
            fd.append('file', f);

            fetch(url, { method: 'POST', body: fd, headers: { 'X-Requested-With': 'XMLHttpRequest' } })
                .then(function (r) {
                    // Keď server spadne (500) alebo presmeruje na login (302 → HTML),
                    // r.json() vyhodí parse error a pôvodná hláška „Chyba pri nahrávaní"
                    // zamlčala príčinu. Preto čítame text a JSON parsujeme sami.
                    return r.text().then(function (body) {
                        try {
                            return { res: JSON.parse(body), httpStatus: r.status };
                        } catch (e) {
                            return { res: null, httpStatus: r.status, body: body };
                        }
                    });
                })
                .then(function (out) {
                    var res = out.res;
                    if (res && res.ok && res.path) {
                        input.value = res.path;
                        renderPreview();
                        status.textContent = 'Nahraté ✓';
                        status.className = 'img-upload__status is-ok';
                        return;
                    }
                    if (res && res.error) {
                        status.textContent = res.error;
                    } else if (out.httpStatus === 401 || out.httpStatus === 403 || out.httpStatus === 302) {
                        status.textContent = 'Nahrávanie zamietnuté (HTTP ' + out.httpStatus + ') — pravdepodobne vypršané prihlásenie, obnovte stránku.';
                    } else {
                        status.textContent = 'Server odpovedal HTTP ' + out.httpStatus + ' bez JSON — pozrite var/log a konzolu.';
                        if (out.body) { console.error('[AdminImageField] odpoveď servera:', out.body.slice(0, 2000)); }
                    }
                    status.className = 'img-upload__status is-err';
                })
                .catch(function (e) {
                    status.textContent = 'Spojenie so serverom zlyhalo: ' + e.message;
                    status.className = 'img-upload__status is-err';
                })
                .finally(function () { file.value = ''; });
        });
    }

    function init(root) {
        (root || document).querySelectorAll('input.js-image-upload').forEach(enhance);
    }

    document.addEventListener('DOMContentLoaded', function () { init(document); });

    return { init: init, enhance: enhance };
})();
