/**
 * Prehliadač obrázkov pre obsah DB stránok (diplomy, fotogaléria).
 *
 * Redaktor vkladá obrázok ako `<a href="original.jpg"><img …></a>`, takže klik dovtedy
 * odchádzal na holý súbor v novej karte a návštevník sa musel vracať späť. Skript tie
 * odkazy pozbiera a otvorí ich v modálnom okne s prechodom na ďalší/predošlý.
 *
 * Bez závislostí (žiadne jQuery) a bez zásahu do obsahu — keď na stránke nie sú odkazy
 * na obrázky, neurobí nič. Štýly sú v téme pod `.lightbox`.
 */
(function () {
    'use strict';

    var IMAGE = /\.(jpe?g|png|webp|gif|avif)(\?.*)?$/i;
    // .frmGallery = obrázky v príspevkoch fóra.
    var SCOPE = '#main-content, .pageContent, .siteMainInner, .frmGallery';

    var links = [];
    document.querySelectorAll(SCOPE).forEach(function (root) {
        root.querySelectorAll('a[href]').forEach(function (a) {
            if (IMAGE.test(a.getAttribute('href') || '') && a.querySelector('img') && links.indexOf(a) === -1) {
                links.push(a);
            }
        });
    });

    if (!links.length) {
        return;
    }

    var index = 0;
    var lastFocused = null;
    var box, imgEl, capEl, counterEl, prevBtn, nextBtn;

    function build() {
        box = document.createElement('div');
        box.className = 'lightbox';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        // Texty z `window.scI18n` (vypíše ho renderModuleJs), slovenský originál ako fallback —
        // lightbox si prvky vyrába sám, takže ich nemá odkiaľ preložiť.
        var i18n = window.scI18n || {};
        var esc = function (s) { return String(s).replace(/"/g, '&quot;'); };

        box.setAttribute('aria-label', i18n.lightbox || 'Prehliadač obrázkov');
        box.innerHTML =
            '<button type="button" class="lightbox__close" aria-label="' + esc(i18n.lightboxClose || 'Zavrieť') + '">&times;</button>' +
            '<button type="button" class="lightbox__nav lightbox__nav--prev" aria-label="' + esc(i18n.lightboxPrev || 'Predošlý obrázok') + '">&#8249;</button>' +
            '<figure class="lightbox__stage">' +
            '<img class="lightbox__img" alt="" />' +
            '<figcaption class="lightbox__caption"></figcaption>' +
            '</figure>' +
            '<button type="button" class="lightbox__nav lightbox__nav--next" aria-label="' + esc(i18n.lightboxNext || 'Ďalší obrázok') + '">&#8250;</button>' +
            '<div class="lightbox__counter" aria-hidden="true"></div>';
        document.body.appendChild(box);

        imgEl = box.querySelector('.lightbox__img');
        imgEl.addEventListener('load', function () { box.classList.remove('is-loading'); });
        imgEl.addEventListener('error', function () { box.classList.remove('is-loading'); });
        capEl = box.querySelector('.lightbox__caption');
        counterEl = box.querySelector('.lightbox__counter');
        prevBtn = box.querySelector('.lightbox__nav--prev');
        nextBtn = box.querySelector('.lightbox__nav--next');

        box.querySelector('.lightbox__close').addEventListener('click', close);
        prevBtn.addEventListener('click', function (e) { e.stopPropagation(); step(-1); });
        nextBtn.addEventListener('click', function (e) { e.stopPropagation(); step(1); });
        box.addEventListener('click', function (e) {
            // Klik na plochu okolo obrázka zatvára; na samotný obrázok nie.
            if (e.target === box || e.target.classList.contains('lightbox__stage')) {
                close();
            }
        });

        var startX = null;
        box.addEventListener('touchstart', function (e) { startX = e.changedTouches[0].clientX; }, { passive: true });
        box.addEventListener('touchend', function (e) {
            if (startX === null) { return; }
            var dx = e.changedTouches[0].clientX - startX;
            startX = null;
            if (Math.abs(dx) > 45) { step(dx < 0 ? 1 : -1); }
        }, { passive: true });
    }

    /**
     * Zdroj pre veľké zobrazenie. Náhľad má od ContentImageFilter `srcset` s odvodeninami,
     * takže najširšia z nich je rádovo menšia než originál v `href` (diplomy majú aj 1,5 MB)
     * a na obrazovku aj tak stačí. Bez `srcset` padáme späť na originál.
     */
    function bestSource(a, img) {
        var set = img && img.getAttribute('srcset');
        if (!set) {
            return a.getAttribute('href');
        }

        var best = null;
        var bestW = 0;
        set.split(',').forEach(function (part) {
            var bits = part.trim().split(/\s+/);
            var w = parseInt(bits[1] || '0', 10);
            if (bits[0] && w >= bestW) { bestW = w; best = bits[0]; }
        });

        return best || a.getAttribute('href');
    }

    function show(i) {
        index = (i + links.length) % links.length;
        var a = links[index];
        var img = a.querySelector('img');

        box.classList.add('is-loading');
        imgEl.src = bestSource(a, img);
        imgEl.alt = (img && img.getAttribute('alt')) || '';

        var caption = (img && (img.getAttribute('alt') || img.getAttribute('title'))) || a.getAttribute('title') || '';
        capEl.textContent = caption;
        capEl.hidden = caption === '';

        counterEl.textContent = (index + 1) + ' / ' + links.length;
        var single = links.length < 2;
        counterEl.hidden = single;
        prevBtn.hidden = single;
        nextBtn.hidden = single;
    }

    function step(dir) {
        show(index + dir);
    }

    function open(i) {
        if (!box) { build(); }
        lastFocused = document.activeElement;
        show(i);
        box.classList.add('is-open');
        document.body.classList.add('lightbox-open');
        box.querySelector('.lightbox__close').focus();
        document.addEventListener('keydown', onKey);
    }

    function close() {
        box.classList.remove('is-open');
        document.body.classList.remove('lightbox-open');
        document.removeEventListener('keydown', onKey);
        imgEl.removeAttribute('src');
        if (lastFocused && lastFocused.focus) { lastFocused.focus(); }
    }

    function onKey(e) {
        if (e.key === 'Escape') { close(); }
        else if (e.key === 'ArrowLeft') { step(-1); }
        else if (e.key === 'ArrowRight') { step(1); }
    }

    links.forEach(function (a, i) {
        a.addEventListener('click', function (e) {
            // Ctrl/cmd/stredný klik nechávame prehliadaču — používateľ chce novú kartu.
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) { return; }
            e.preventDefault();
            open(i);
        });
    });
})();
