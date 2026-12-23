/*
 * AdminImageCrop — orez obrázka ťahaním a priblížením v rámčeku s daným pomerom.
 *
 * Vychádza z crop modálu v modules/onaona/assets/js/onaona.js:335-457. Rozdiely:
 *   - rámček je obdĺžnik (onaona počíta so štvorcom a drží rozmer v jedinom `S`),
 *   - výsledkom je obdĺžnik v zlomkoch zdroja, nie canvas blob — orez robí server,
 *     aby sa pri opakovanej úprave obrázok neprekódovával stále dokola,
 *   - vodidlá pre druhý pomer a indikátor kvality.
 *
 * Canvas sa používa len na zmenšenie nahrávaného súboru: to obchádza
 * upload_max_filesize a zároveň zapečie EXIF orientáciu (PHP tu nemá exif rozšírenie).
 *
 * Markup si widget vyrobí sám, šablóna nepotrebuje nič. Štýly sú v adminUtils.scss.
 *
 * Použitie:
 *   AdminImageCrop.open({
 *     feed, ratio, guideRatio, picture, source, focus, label, date,
 *     sourceUrl, uploadUrl, cropUrl,
 *     onDone: function (r) { r.picture; r.source; r.focus; r.width; r.height; }
 *   });
 */
(function () {
    'use strict';

    var MAX_UPLOAD_DIM = 2000;      // px — po zmenšení je JPEG bezpečne pod 2 MB
    var UPLOAD_QUALITY = 0.88;
    var MIN_CROP_PX    = 400;       // pod tým už zoom nemá zmysel, len rozmazáva
    var MAX_ZOOM       = 4;

    var el = {};                    // DOM widgetu, vyrobí sa raz
    var st = null;                  // stav práve otvoreného orezu
    var opts = {};

    // ── DOM ──────────────────────────────────────────────────────────────────────

    function build() {
        if (el.root) { return; }

        var root = document.createElement('div');
        root.className = 'aic';
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-modal', 'true');
        root.hidden = true;
        root.innerHTML =
            '<div class="aic__box">' +
              '<div class="aic__head">' +
                '<h2 class="aic__title">Výrez obrázka</h2>' +
                '<button type="button" class="aic__close" data-aic-close aria-label="Zavrieť">&times;</button>' +
              '</div>' +
              '<div class="aic__stage" data-aic-stage>' +
                '<img class="aic__img" alt="" data-aic-img>' +
                '<div class="aic__guide" data-aic-guide hidden></div>' +
                '<div class="aic__band" data-aic-band hidden><span>tu obrázok prekrýva text karty</span></div>' +
                '<div class="aic__spinner" data-aic-spinner hidden>Načítavam…</div>' +
              '</div>' +
              '<p class="aic__hint">Ťahajte obrázok myšou a priblížte ho posuvníkom alebo kolieskom. Rámček ukazuje presne to, čo bude na webe.</p>' +
              '<div class="aic__controls">' +
                '<input type="range" class="aic__zoom" min="1" max="4" step="0.01" value="1" data-aic-zoom aria-label="Priblíženie">' +
                '<button type="button" class="aic__btn" data-aic-fit>Celý obrázok</button>' +
                '<button type="button" class="aic__btn" data-aic-center>Vycentrovať</button>' +
              '</div>' +
              '<div class="aic__meta">' +
                '<span class="aic__quality" data-aic-quality></span>' +
                '<label class="aic__guide-toggle" data-aic-guide-wrap hidden>' +
                  '<input type="checkbox" checked data-aic-guide-toggle> Vodiace čiary' +
                '</label>' +
              '</div>' +
              '<p class="aic__error" data-aic-error hidden></p>' +
              '<div class="aic__foot">' +
                '<label class="aic__upload">' +
                  '<input type="file" accept="image/jpeg,image/png,image/webp" hidden data-aic-file>' +
                  '<span>Nahrať iný obrázok</span>' +
                '</label>' +
                '<span class="aic__foot-gap"></span>' +
                '<button type="button" class="aic__btn" data-aic-close>Zrušiť</button>' +
                '<button type="button" class="aic__btn aic__btn--primary" data-aic-ok>Použiť výrez</button>' +
              '</div>' +
            '</div>';

        document.body.appendChild(root);

        el.root    = root;
        el.stage   = root.querySelector('[data-aic-stage]');
        el.img     = root.querySelector('[data-aic-img]');
        el.guide   = root.querySelector('[data-aic-guide]');
        el.band    = root.querySelector('[data-aic-band]');
        el.spinner = root.querySelector('[data-aic-spinner]');
        el.zoom    = root.querySelector('[data-aic-zoom]');
        el.quality = root.querySelector('[data-aic-quality]');
        el.error   = root.querySelector('[data-aic-error]');
        el.file    = root.querySelector('[data-aic-file]');
        el.ok      = root.querySelector('[data-aic-ok]');
        el.guideWrap   = root.querySelector('[data-aic-guide-wrap]');
        el.guideToggle = root.querySelector('[data-aic-guide-toggle]');

        bind();
    }

    function bind() {
        el.root.addEventListener('click', function (e) {
            if (e.target === el.root || e.target.hasAttribute('data-aic-close')) { close(); }
        });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && el.root && !el.root.hidden) { close(); }
        });

        el.stage.addEventListener('pointerdown', function (e) {
            if (!st) { return; }
            st.drag = { x: e.clientX, y: e.clientY, ox: st.ox, oy: st.oy };
            el.stage.classList.add('is-dragging');
            try { el.stage.setPointerCapture(e.pointerId); } catch (err) { /* staršie prehliadače */ }
        });

        el.stage.addEventListener('pointermove', function (e) {
            if (!st || !st.drag) { return; }
            st.ox = st.drag.ox + (e.clientX - st.drag.x);
            st.oy = st.drag.oy + (e.clientY - st.drag.y);
            clamp();
            apply();
        });

        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
            el.stage.addEventListener(ev, function () {
                if (st) { st.drag = null; }
                el.stage.classList.remove('is-dragging');
            });
        });

        el.stage.addEventListener('wheel', function (e) {
            if (!st) { return; }
            e.preventDefault();
            setZoom(st.z * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
        }, { passive: false });

        el.zoom.addEventListener('input', function () {
            setZoom(parseFloat(this.value) || 1);
        });

        el.root.querySelector('[data-aic-center]').addEventListener('click', center);
        el.root.querySelector('[data-aic-fit]').addEventListener('click', function () {
            setZoom(1);
            center();
        });

        el.guideToggle.addEventListener('change', function () {
            el.stage.classList.toggle('is-guides-off', !this.checked);
        });

        el.file.addEventListener('change', onFilePicked);
        el.ok.addEventListener('click', submitCrop);
    }

    // ── Matematika výrezu ────────────────────────────────────────────────────────
    // `base` je mierka, pri ktorej obrázok práve pokryje rámček (cover).
    // `ox`/`oy` je posun v pixeloch rámčeka, `z` priblíženie nad rámec `base`.

    function ratioValue(ratio) {
        var m = /^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/.exec(String(ratio || ''));
        return m && parseFloat(m[2]) > 0 ? parseFloat(m[1]) / parseFloat(m[2]) : 4 / 3;
    }

    function clamp() {
        var dw = st.natW * st.base * st.z;
        var dh = st.natH * st.base * st.z;
        if (st.ox > 0) { st.ox = 0; }
        if (st.oy > 0) { st.oy = 0; }
        if (st.ox < st.sw - dw) { st.ox = st.sw - dw; }
        if (st.oy < st.sh - dh) { st.oy = st.sh - dh; }
    }

    function apply() {
        el.img.style.width  = (st.natW * st.base * st.z) + 'px';
        el.img.style.height = (st.natH * st.base * st.z) + 'px';
        el.img.style.transform = 'translate(' + st.ox + 'px,' + st.oy + 'px)';
        renderQuality();
    }

    function setZoom(next) {
        var max = maxZoom();
        next = Math.min(Math.max(next, 1), max);

        // Priblíženie okolo stredu rámčeka, nie okolo ľavého horného rohu.
        var k = next / st.z;
        st.ox = st.sw / 2 - (st.sw / 2 - st.ox) * k;
        st.oy = st.sh / 2 - (st.sh / 2 - st.oy) * k;
        st.z  = next;

        el.zoom.max   = max.toFixed(2);
        el.zoom.value = next;
        clamp();
        apply();
    }

    function maxZoom() {
        // Zoom capneme tak, aby výrez nikdy neklesol pod MIN_CROP_PX zdrojových pixelov —
        // pod tým už z obrázka nič nezískame, len ho rozmažeme.
        var limit = st.sw / (st.base * Math.min(MIN_CROP_PX, st.natW));
        return Math.max(1, Math.min(MAX_ZOOM, limit));
    }

    function center() {
        if (!st) { return; }
        st.ox = (st.sw - st.natW * st.base * st.z) / 2;
        st.oy = (st.sh - st.natH * st.base * st.z) / 2;
        clamp();
        apply();
    }

    /** Obdĺžnik výrezu v zlomkoch rozmerov zdroja. */
    function rect() {
        var scale = st.base * st.z;
        var w = Math.min(1, (st.sw / scale) / st.natW);
        var h = Math.min(1, (st.sh / scale) / st.natH);
        var x = Math.min(Math.max((-st.ox / scale) / st.natW, 0), 1 - w);
        var y = Math.min(Math.max((-st.oy / scale) / st.natH, 0), 1 - h);
        return { x: x, y: y, w: w, h: h };
    }

    function renderQuality() {
        var px = Math.round(rect().w * st.natW);
        var cls, text;

        if (px >= (opts.qualityGood || 1400)) {
            cls = 'is-ok';
            text = 'Kvalita výrezu: ' + px + ' px — ostré aj na veľkých displejoch.';
        } else if (px >= (opts.qualityFair || 700)) {
            cls = 'is-fair';
            text = 'Kvalita výrezu: ' + px + ' px — na veľkú kartu tak-tak.';
        } else {
            cls = 'is-bad';
            text = 'Kvalita výrezu: ' + px + ' px — na webe bude rozmazaný. Skúste nahrať vlastný obrázok.';
        }

        el.quality.className = 'aic__quality ' + cls;
        el.quality.textContent = text;
    }

    function renderGuide() {
        // Pás, ktorý na karte prekrýva text — nie je to orez, len sa doň neoplatí
        // dávať to podstatné.
        var band = Math.min(60, Math.max(0, parseFloat(opts.textBand) || 0));
        el.band.hidden = band <= 0;
        el.band.style.setProperty('--aic-band', band + '%');

        var gr = opts.guideRatio ? ratioValue(opts.guideRatio) : 0;
        var cr = ratioValue(opts.ratio);

        if (!gr || Math.abs(gr - cr) < 0.001) {
            el.guide.hidden = true;
            el.guideWrap.hidden = band <= 0;
            el.stage.classList.toggle('is-guides-off', !el.guideToggle.checked);
            return;
        }

        // Ktorá časť rámčeka prežije orez na druhý pomer.
        var h = gr < cr ? (1 - gr / cr) / 2 : 0;   // pás vľavo aj vpravo
        var v = gr > cr ? (1 - cr / gr) / 2 : 0;   // pás hore aj dole

        el.guide.style.setProperty('--aic-guide-h', (h * 100).toFixed(2) + '%');
        el.guide.style.setProperty('--aic-guide-v', (v * 100).toFixed(2) + '%');
        el.guide.hidden = false;
        el.guideWrap.hidden = false;
        el.stage.classList.toggle('is-guides-off', !el.guideToggle.checked);
    }

    // ── Otvorenie / zatvorenie ───────────────────────────────────────────────────

    function open(options) {
        build();
        opts = options || {};

        el.root.hidden = false;
        el.root.classList.add('is-open');
        el.stage.style.setProperty('--aic-ratio', ratioValue(opts.ratio).toFixed(6));
        el.guide.hidden = true;
        el.band.hidden = true;
        el.guideWrap.hidden = true;
        el.quality.textContent = '';
        setError('');
        st = null;

        // Bez obrázka (alebo keď si ho používateľ chce rovno vybrať) preskočíme
        // prípravu zdroja a otvoríme rovno výber súboru.
        if (opts.pickFile || (!opts.picture && !opts.source)) {
            busy(false);
            el.img.removeAttribute('src');
            el.file.click();
            return;
        }

        busy(true);

        // Editor musí pracovať nad lokálnym originálom: vzdialená URL by canvas
        // taintovala a orez by sa nedal počítať z pôvodných rozmerov.
        post(opts.sourceUrl, {
            feed: opts.feed,
            source: opts.source || '',
            picture: opts.picture || '',
            label: opts.label || '',
            date: opts.date || ''
        })
            .then(function (d) {
                opts.source = d.path;
                loadSource(d.path);
            })
            .catch(function (err) {
                busy(false);
                setError(err.message || 'Obrázok sa nepodarilo pripraviť.');
            });
    }

    function loadSource(path) {
        busy(true);
        el.img.onload = function () {
            st = {
                src: path,
                natW: el.img.naturalWidth,
                natH: el.img.naturalHeight,
                sw: 0, sh: 0, base: 1, z: 1, ox: 0, oy: 0, drag: null
            };

            st.sw = el.stage.clientWidth;
            st.sh = st.sw / ratioValue(opts.ratio);
            st.base = Math.max(st.sw / st.natW, st.sh / st.natH);

            restoreFocus();
            renderGuide();
            busy(false);
        };
        el.img.onerror = function () {
            busy(false);
            setError('Obrázok sa nepodarilo načítať.');
        };
        // Zdroj sa nikdy neprepisuje, ale po nahradení mohol prehliadač držať starý.
        el.img.src = path + (path.indexOf('?') === -1 ? '?t=' : '&t=') + Date.now();
    }

    /** Otvorí editor tam, kde ho používateľ naposledy nechal. */
    function restoreFocus() {
        var f = String(opts.focus || '').split(',').map(parseFloat);

        if (f.length === 4 && f.every(function (n) { return isFinite(n); }) && f[2] > 0) {
            var scale = st.sw / (f[2] * st.natW);
            st.z  = Math.min(Math.max(scale / st.base, 1), maxZoom());
            scale = st.base * st.z;
            st.ox = -f[0] * st.natW * scale;
            st.oy = -f[1] * st.natH * scale;
            el.zoom.max   = maxZoom().toFixed(2);
            el.zoom.value = st.z;
            clamp();
            apply();
            return;
        }

        st.z = 1;
        el.zoom.max   = maxZoom().toFixed(2);
        el.zoom.value = 1;
        center();
    }

    function close() {
        if (!el.root) { return; }
        el.root.classList.remove('is-open');
        el.root.hidden = true;
        el.img.removeAttribute('src');
        st = null;
    }

    // ── Akcie ────────────────────────────────────────────────────────────────────

    function onFilePicked() {
        var file = this.files && this.files[0];
        this.value = '';
        if (!file) { return; }

        setError('');
        busy(true);

        downscale(file)
            .then(function (blob) {
                var fd = new FormData();
                fd.append('feed', opts.feed);
                fd.append('label', opts.label || '');
                fd.append('date', opts.date || '');
                fd.append('file', new File([blob], 'obrazok.jpg', { type: 'image/jpeg' }));
                return post(opts.uploadUrl, fd);
            })
            .then(function (d) {
                opts.focus = '';           // nový obrázok, starý výrez naň nesedí
                opts.source = d.path;
                loadSource(d.path);
            })
            .catch(function (err) {
                busy(false);
                setError(err.message || 'Nahrávanie zlyhalo.');
            });
    }

    function submitCrop() {
        if (!st) { return; }

        var r = rect();
        busy(true);
        setError('');

        post(opts.cropUrl, {
            feed: opts.feed,
            src: st.src,
            x: r.x, y: r.y, w: r.w, h: r.h,
            ratio: opts.ratio
        })
            .then(function (d) {
                busy(false);
                if (typeof opts.onDone === 'function') {
                    opts.onDone({
                        picture: d.path,
                        source: st.src,
                        focus: d.focus,
                        width: d.width,
                        height: d.height
                    });
                }
                close();
            })
            .catch(function (err) {
                busy(false);
                setError(err.message || 'Orez zlyhal.');
            });
    }

    /**
     * Zmenší obrázok pred odoslaním. Re-enkódujeme vždy, aj malé súbory: prehliadač
     * pri kreslení aplikuje EXIF orientáciu, takže fotka z mobilu príde na server
     * správne otočená (PHP tu exif rozšírenie nemá a samo by to nezistilo).
     */
    function downscale(file) {
        return new Promise(function (resolve, reject) {
            var url = URL.createObjectURL(file);
            var img = new Image();

            img.onload = function () {
                var scale = Math.min(1, MAX_UPLOAD_DIM / Math.max(img.naturalWidth, img.naturalHeight));
                var cv = document.createElement('canvas');
                cv.width  = Math.max(1, Math.round(img.naturalWidth * scale));
                cv.height = Math.max(1, Math.round(img.naturalHeight * scale));

                var ctx = cv.getContext('2d');
                // Priehľadné PNG by na JPEG-u skončilo na čiernom pozadí.
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, cv.width, cv.height);
                ctx.drawImage(img, 0, 0, cv.width, cv.height);
                URL.revokeObjectURL(url);

                cv.toBlob(function (blob) {
                    blob ? resolve(blob) : reject(new Error('Obrázok sa nepodarilo spracovať.'));
                }, 'image/jpeg', UPLOAD_QUALITY);
            };

            img.onerror = function () {
                URL.revokeObjectURL(url);
                reject(new Error('Súbor sa nedá načítať ako obrázok.'));
            };

            img.src = url;
        });
    }

    // ── Pomocné ──────────────────────────────────────────────────────────────────

    function post(url, data) {
        var fd = data instanceof FormData ? data : new FormData();
        if (!(data instanceof FormData)) {
            Object.keys(data).forEach(function (k) { fd.append(k, data[k]); });
        }

        return fetch(url, { method: 'POST', body: fd })
            .then(function (r) { return r.json(); })
            .then(function (d) {
                if (!d || !d.success) { throw new Error((d && d.error) || 'Požiadavka zlyhala.'); }
                return d;
            });
    }

    function busy(on) {
        el.spinner.hidden = !on;
        el.ok.disabled = on;
        el.stage.classList.toggle('is-busy', !!on);
    }

    function setError(msg) {
        el.error.hidden = !msg;
        el.error.textContent = msg || '';
    }

    window.AdminImageCrop = { open: open, close: close, ratioValue: ratioValue };
})();
