/**
 * Stužka nádeje — správanie stránok kampane (/stuzka…).
 *
 * Na starom webe boli tieto skripty inline v šablónach mikrostránky. Tu sú v jednom
 * súbore, ktorý sa načíta cez register_module_js('stuzka') len na stránkach kampane.
 * Každý blok sa sám vzdá, keď na stránke nenájde svoje prvky.
 *
 *  - odhalenie prvkov pri scrolle ([data-reveal]) a napočítanie čísel ([data-count-to])
 *  - lišta kampane: zvýraznenie aktuálnej sekcie + dorolovanie pod lepkavé lišty
 *  - karusel príbehov, video rozhovory (ukážka → celé video so zvukom)
 *  - produkt: galéria + zoom, objednávkový formulár (cena, firma, Packeta widget)
 *  - filter mamografických pracovísk, kopírovanie odkazu, auto-odoslanie na Darujme
 */
(function () {
    'use strict';

    if (window.__stuzkaBound) {
        return;
    }
    window.__stuzkaBound = true;

    var root = document.querySelector('.sn');
    if (!root) {
        return;
    }

    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- jemné odhalenie prvkov pri scrolle ---------- */
    (function () {
        var items = [].slice.call(root.querySelectorAll('[data-reveal]'));
        if (!items.length) return;
        root.classList.add('reveal-on');

        function check() {
            var vh = window.innerHeight || document.documentElement.clientHeight;
            items.forEach(function (el) {
                if (el.getBoundingClientRect().top < vh - 60) { el.classList.add('is-in'); }
            });
        }
        var ticking = false;
        function onScroll() {
            if (ticking) return;
            ticking = true;
            window.requestAnimationFrame(function () { check(); ticking = false; });
        }
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll, { passive: true });
        window.addEventListener('load', check);
        check();
        // poistka — čokoľvek neodhalené po 2,5 s zobraz
        setTimeout(function () { items.forEach(function (el) { el.classList.add('is-in'); }); }, 2500);
    })();

    /* ---------- číslo, ktoré sa „napočíta“ pri zobrazení ---------- */
    (function () {
        var els = [].slice.call(root.querySelectorAll('[data-count-to]'));
        if (!els.length) return;
        var seen = [];

        function animate(el) {
            var target = parseFloat(el.getAttribute('data-count-to'));
            if (isNaN(target)) return;
            var dur = 1100, start = null;
            function step(ts) {
                if (!start) start = ts;
                var p = Math.min((ts - start) / dur, 1);
                var eased = 1 - Math.pow(1 - p, 3);
                el.textContent = Math.round(target * eased).toLocaleString('sk-SK');
                if (p < 1) window.requestAnimationFrame(step);
            }
            window.requestAnimationFrame(step);
        }
        function check() {
            var vh = window.innerHeight || document.documentElement.clientHeight;
            els.forEach(function (el) {
                if (seen.indexOf(el) !== -1) return;
                if (el.getBoundingClientRect().top < vh - 40) { seen.push(el); animate(el); }
            });
        }
        window.addEventListener('scroll', check, { passive: true });
        window.addEventListener('load', check);
        if (!reducedMotion) { check(); }
    })();

    /* ---------- lišta kampane: aktívna sekcia + dorolovanie na #kotvu ----------
       Lišta je lepkavá pod hlavičkou webu. Natívny scroll na kotvu by cieľ schoval pod ňu,
       preto sa výška líšt odpočíta. Opakuje sa, kým sa pozícia neustáli — obrázky pod
       cieľom môžu ešte meniť výšku stránky. */
    (function () {
        var bar = root.querySelector('[data-sn-bar]');
        if (!bar) return;

        var links = [].slice.call(bar.querySelectorAll('.sn-bar-links a')).filter(function (a) {
            var href = a.getAttribute('href') || '';
            var i = href.indexOf('#');
            return i !== -1 && (i === 0 || href.slice(0, i) === location.pathname);
        });
        var targets = links.map(function (a) {
            var hash = a.getAttribute('href').slice(a.getAttribute('href').indexOf('#'));
            try { return document.querySelector(hash); } catch (e) { return null; }
        });

        function offset() {
            var h = bar.getBoundingClientRect().height;
            var header = document.querySelector('.menuArea, header');
            if (header && getComputedStyle(header).position === 'sticky') {
                h += header.getBoundingClientRect().height;
            }
            return h + 16;
        }

        if (targets.some(Boolean)) {
            window.addEventListener('scroll', function () {
                var y = window.scrollY + offset() + 40, cur = -1;
                targets.forEach(function (t, i) {
                    if (t && t.getBoundingClientRect().top + window.scrollY <= y) cur = i;
                });
                links.forEach(function (a, i) { a.classList.toggle('is-active', i === cur); });
            }, { passive: true });
        }

        function scrollToTarget(target) {
            document.documentElement.style.scrollBehavior = 'auto';
            var lastY = null, attempts = 0;
            (function correct() {
                var y = Math.round(target.getBoundingClientRect().top + window.scrollY - offset());
                window.scrollTo(0, y);
                attempts++;
                if (y !== lastY && attempts < 8) {
                    lastY = y;
                    setTimeout(correct, 200);
                } else {
                    document.documentElement.style.scrollBehavior = '';
                }
            })();
        }

        function fixAnchorOnLoad() {
            if (!location.hash) return;
            var target;
            try { target = document.querySelector(location.hash); } catch (e) { return; }
            if (target && root.contains(target)) scrollToTarget(target);
        }
        if (document.readyState === 'complete') { fixAnchorOnLoad(); } else { window.addEventListener('load', fixAnchorOnLoad); }

        root.addEventListener('click', function (e) {
            var a = e.target.closest && e.target.closest('a[href*="#"]');
            if (!a) return;
            var href = a.getAttribute('href');
            var i = href.indexOf('#');
            if (i > 0 && href.slice(0, i) !== location.pathname) return;
            var hash = href.slice(i);
            if (hash.length < 2) return;
            var target;
            try { target = document.querySelector(hash); } catch (err) { return; }
            if (!target) return;
            e.preventDefault();
            if (history.pushState) history.pushState(null, '', hash);
            scrollToTarget(target);
        });
    })();

    /* ---------- karusel príbehov — šípky posúvajú o dlaždicu ---------- */
    (function () {
        var track = root.querySelector('[data-story-carousel-track]');
        var prevBtn = root.querySelector('[data-story-carousel-prev]');
        var nextBtn = root.querySelector('[data-story-carousel-next]');
        if (!track) return;

        function step() {
            var tile = track.querySelector('.story-tile');
            var gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 16;
            return (tile ? tile.getBoundingClientRect().width : 260) + gap;
        }
        // vlastný plynulý scroll cez rAF — scrollBy({behavior:'smooth'}) sa so scroll-snap
        // nespúšťal spoľahlivo
        function smoothScrollBy(delta) {
            var start = track.scrollLeft;
            var target = Math.max(0, Math.min(track.scrollWidth - track.clientWidth, start + delta));
            if (reducedMotion) { track.scrollLeft = target; return; }
            var startTime = null, duration = 420;
            function frame(now) {
                if (startTime === null) startTime = now;
                var t = Math.min(1, (now - startTime) / duration);
                track.scrollLeft = start + (target - start) * (1 - Math.pow(1 - t, 3));
                if (t < 1) requestAnimationFrame(frame);
            }
            requestAnimationFrame(frame);
        }
        if (prevBtn) prevBtn.addEventListener('click', function () { smoothScrollBy(-step()); });
        if (nextBtn) nextBtn.addEventListener('click', function () { smoothScrollBy(step()); });
    })();

    /* ---------- video: ukážka → celé video so zvukom; pri chybe späť na ukážku ---------- */
    function startFullVideo(v, source, playBtn, onStart) {
        if (v.controls) return;
        var fullSrc = v.getAttribute('data-full-src');
        var loopSrc = source.getAttribute('src');
        v.pause();
        if (fullSrc) {
            source.setAttribute('src', fullSrc);
            v.load();
            // Ak sa celé video nenačíta (napr. ešte chýba na serveri), prehrá sa aspoň
            // ukážka so zvukom. Niektoré prehliadače pri 404 nevyhodia 'error' hneď,
            // preto aj časový limit.
            var fellBack = false;
            var fallback = function () {
                if (fellBack) return;
                fellBack = true;
                source.setAttribute('src', loopSrc);
                v.loop = true;
                v.load();
                v.muted = false;
                var p2 = v.play();
                if (p2) { p2.catch(function () {}); }
            };
            v.addEventListener('error', fallback, { once: true });
            setTimeout(function () { if (v.readyState === 0) fallback(); }, 4000);
        }
        v.muted = false;
        v.loop = false;
        v.controls = true;
        playBtn.hidden = true;
        if (onStart) onStart();
        var p = v.play();
        if (p) { p.catch(function () {}); }
    }

    [].slice.call(root.querySelectorAll('[data-video-row]')).forEach(function (row) {
        var v = row.querySelector('video');
        var source = v && v.querySelector('source');
        var playBtn = row.querySelector('[data-gallery-play]');
        if (!v || !source || !playBtn) return;
        var start = function () { startFullVideo(v, source, playBtn, function () { row.classList.add('is-playing'); }); };
        playBtn.addEventListener('click', start);
        v.addEventListener('click', start);
    });

    (function () {
        var wrap = root.querySelector('[data-story-video]');
        if (!wrap) return;
        var v = wrap.querySelector('video');
        var source = v.querySelector('source');
        var playBtn = wrap.querySelector('[data-story-video-play]');
        var loopSrc = source.getAttribute('src');
        // Ukážka hrá potichu v slučke — pri reduced-motion sa nespúšťa sama.
        if (!reducedMotion) {
            v.preload = 'auto';
            var p0 = v.play();
            if (p0) { p0.catch(function () {}); }
        }
        var start = function () { startFullVideo(v, source, playBtn); };
        playBtn.addEventListener('click', start);
        v.addEventListener('click', start);
        v.addEventListener('ended', function () {
            source.setAttribute('src', loopSrc);
            v.load();
            v.muted = true;
            v.loop = true;
            v.controls = false;
            playBtn.hidden = false;
            if (!reducedMotion) { v.play(); }
        });
    })();

    /* ---------- produkt: galéria fotiek + zoom ---------- */
    (function () {
        var main = root.querySelector('[data-product-gallery-main]');
        var lightbox = root.querySelector('[data-product-gallery-lightbox]');
        var lightboxImg = root.querySelector('[data-product-gallery-lightbox-img]');
        var openBtn = root.querySelector('[data-product-gallery-zoom-open]');
        var closeBtn = root.querySelector('[data-product-gallery-zoom-close]');
        var thumbs = [].slice.call(root.querySelectorAll('[data-product-gallery-thumb]'));
        var zoomSrc = thumbs.length ? thumbs[0].getAttribute('data-zoom') : null;

        thumbs.forEach(function (btn) {
            btn.addEventListener('click', function () {
                if (main) {
                    main.setAttribute('src', btn.getAttribute('data-src'));
                    if (btn.getAttribute('data-srcset')) main.setAttribute('srcset', btn.getAttribute('data-srcset'));
                }
                zoomSrc = btn.getAttribute('data-zoom');
                thumbs.forEach(function (b) { b.classList.remove('is-active'); });
                btn.classList.add('is-active');
            });
        });

        if (!openBtn || !lightbox || !closeBtn) return;
        var lastFocus = null;
        function open() {
            if (lightboxImg && zoomSrc) lightboxImg.setAttribute('src', zoomSrc);
            lastFocus = document.activeElement;
            lightbox.hidden = false;
            document.body.classList.add('sn-no-scroll');
            closeBtn.focus();
        }
        function close() {
            lightbox.hidden = true;
            document.body.classList.remove('sn-no-scroll');
            if (lastFocus) lastFocus.focus();
        }
        openBtn.addEventListener('click', open);
        closeBtn.addEventListener('click', close);
        lightbox.addEventListener('click', function (e) { if (e.target === lightbox) close(); });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !lightbox.hidden) close(); });
    })();

    /* ---------- produkt: objednávkový formulár ---------- */
    (function () {
        var form = root.querySelector('[data-product-form]');
        if (!form) return;

        function toggleGroup(group, onPick) {
            var btns = [].slice.call(group.querySelectorAll('.shop-variant-btn'));
            btns.forEach(function (btn) {
                btn.setAttribute('aria-pressed', btn.classList.contains('is-active') ? 'true' : 'false');
                btn.addEventListener('click', function () {
                    btns.forEach(function (b) { b.classList.remove('is-active'); b.setAttribute('aria-pressed', 'false'); });
                    btn.classList.add('is-active');
                    btn.setAttribute('aria-pressed', 'true');
                    onPick(btn.getAttribute('data-mode'));
                });
            });
        }

        // ---------- kupujem ako: súkromná osoba / firma ----------
        var billing = form.querySelector('[data-billing]');
        if (billing) {
            var companyBox = billing.querySelector('[data-billing-company]');
            var isCompanyInput = billing.querySelector('[data-is-company-input]');
            toggleGroup(billing.querySelector('[data-billing-mode]'), function (mode) {
                var isCompany = mode === 'company';
                companyBox.hidden = !isCompany;
                isCompanyInput.value = isCompany ? '1' : '';
            });
        }

        // ---------- doručenie: výdajné miesto (Packeta widget) / adresa ----------
        var shipping = form.querySelector('[data-shipping]');
        if (shipping) {
            var pointBox = shipping.querySelector('[data-shipping-point]');
            var addressBox = shipping.querySelector('[data-shipping-address]');
            var packetaBtn = shipping.querySelector('[data-packeta-open]');
            var chosenEl = shipping.querySelector('[data-packeta-chosen]');
            var idInput = shipping.querySelector('[data-packeta-id]');
            var nameInput = shipping.querySelector('[data-packeta-name]');
            var packetaApiKey = form.getAttribute('data-packeta-key') || '';

            toggleGroup(shipping.querySelector('[data-shipping-mode]'), function (mode) {
                var isAddress = mode === 'address';
                pointBox.hidden = isAddress;
                addressBox.hidden = !isAddress;
                // vyčistiť polia opačného režimu, aby sa na server neposlalo staré
                // výdajné miesto spolu s adresou (alebo naopak)
                if (isAddress) {
                    idInput.value = '';
                    nameInput.value = '';
                    chosenEl.hidden = true;
                } else {
                    [].slice.call(addressBox.querySelectorAll('input')).forEach(function (i) { i.value = ''; });
                }
            });

            if (packetaBtn) {
                packetaBtn.addEventListener('click', function () {
                    if (!packetaApiKey || typeof Packeta === 'undefined') {
                        chosenEl.hidden = false;
                        chosenEl.textContent = 'Výber výdajného miesta sa nepodarilo načítať. Skúste to prosím znova, alebo zvoľte doručenie na adresu.';
                        return;
                    }
                    Packeta.Widget.pick(packetaApiKey, function (point) {
                        if (!point) return;
                        idInput.value = point.id;
                        nameInput.value = point.name + ', ' + point.city;
                        chosenEl.hidden = false;
                        chosenEl.textContent = '';
                        chosenEl.appendChild(document.createTextNode('Vybrané výdajné miesto: '));
                        var strong = document.createElement('strong');
                        strong.textContent = point.name + ', ' + point.city;
                        chosenEl.appendChild(strong);
                    }, { language: 'sk', country: 'sk' });
                });
            }
        }

        // ---------- cena: počet × jednotková cena + príspevok navyše + poštovné ----------
        var qtyInput = form.querySelector('[data-shop-qty]');
        var qtyMinus = form.querySelector('[data-qty-minus]');
        var qtyPlus = form.querySelector('[data-qty-plus]');
        var priceEl = form.querySelector('[data-shop-price]');
        var extraGroup = form.querySelector('[data-extra-donation]');
        var extraInput = form.querySelector('[data-extra-donation-input]');
        var extraCustomToggle = form.querySelector('[data-extra-custom-toggle]');
        var extraCustomRow = form.querySelector('[data-extra-custom-row]');
        var extraCustomInput = form.querySelector('[data-extra-custom-input]');
        if (!priceEl) return;

        function unitPrice() { return parseFloat(priceEl.getAttribute('data-base-price')) || 0; }
        function qtyMin() { return qtyInput ? parseInt(qtyInput.min, 10) || 1 : 1; }
        function qtyMax() { return qtyInput && qtyInput.max ? parseInt(qtyInput.max, 10) : Infinity; }
        function qty() {
            if (!qtyInput) return 1;
            var v = parseInt(qtyInput.value, 10);
            if (isNaN(v) || v < qtyMin()) return qtyMin();
            return Math.min(v, qtyMax());
        }
        function extra() { return extraInput ? parseFloat(extraInput.value) || 0 : 0; }
        function shippingFee() { return parseFloat(priceEl.getAttribute('data-shipping-fee')) || 0; }
        function update() {
            priceEl.textContent = (unitPrice() * qty() + extra() + shippingFee()).toFixed(0) + ' €';
        }

        function clearExtraActive() {
            if (extraGroup) extraGroup.querySelectorAll('.shop-extra-btn').forEach(function (b) { b.classList.remove('is-active'); });
        }
        function hideExtraCustom() {
            if (extraCustomRow) extraCustomRow.hidden = true;
            if (extraCustomInput) extraCustomInput.value = '';
        }

        if (extraGroup && extraInput) {
            extraGroup.querySelectorAll('[data-extra]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var alreadyActive = btn.classList.contains('is-active');
                    clearExtraActive();
                    hideExtraCustom();
                    if (alreadyActive) {
                        extraInput.value = 0;
                    } else {
                        btn.classList.add('is-active');
                        extraInput.value = btn.getAttribute('data-extra');
                    }
                    update();
                });
            });
        }
        if (extraCustomToggle && extraCustomRow && extraCustomInput) {
            extraCustomToggle.addEventListener('click', function () {
                var alreadyActive = extraCustomToggle.classList.contains('is-active');
                clearExtraActive();
                if (alreadyActive) {
                    hideExtraCustom();
                    extraInput.value = 0;
                } else {
                    extraCustomToggle.classList.add('is-active');
                    extraCustomRow.hidden = false;
                    extraCustomInput.focus();
                }
                update();
            });
            extraCustomInput.addEventListener('input', function () {
                var v = parseFloat(extraCustomInput.value);
                extraInput.value = isNaN(v) || v < 0 ? 0 : v;
                update();
            });
        }
        if (qtyInput) {
            qtyInput.addEventListener('input', update);
            qtyInput.addEventListener('blur', function () { qtyInput.value = qty(); update(); });
        }
        if (qtyMinus) qtyMinus.addEventListener('click', function () { qtyInput.value = Math.max(qtyMin(), qty() - 1); update(); });
        if (qtyPlus) qtyPlus.addEventListener('click', function () { qtyInput.value = Math.min(qtyMax(), qty() + 1); update(); });
        update();
    })();

    /* ---------- mamografické pracoviská: hľadanie + filter podľa kraja ---------- */
    (function () {
        var list = root.querySelector('[data-facility-list]');
        if (!list) return;
        var cards = [].slice.call(list.querySelectorAll('.facility-card'));
        var search = root.querySelector('[data-facility-search]');
        var pills = [].slice.call(root.querySelectorAll('[data-kraj-pill]'));
        var emptyMsg = root.querySelector('[data-facility-empty]');
        var countEl = root.querySelector('[data-facility-count]');
        var activeKraj = '';

        function applyFilter() {
            var q = (search ? search.value : '').toLowerCase().trim();
            var shown = 0;
            cards.forEach(function (card) {
                var matchesKraj = !activeKraj || card.getAttribute('data-kraj') === activeKraj;
                var matchesSearch = !q || (card.getAttribute('data-search') || '').indexOf(q) !== -1;
                var show = matchesKraj && matchesSearch;
                card.hidden = !show;
                if (show) shown++;
            });
            if (emptyMsg) emptyMsg.hidden = shown !== 0;
            if (countEl) {
                countEl.textContent = shown === cards.length
                    ? 'Zobrazených všetkých ' + cards.length + ' pracovísk.'
                    : 'Zobrazených ' + shown + ' z ' + cards.length + ' pracovísk.';
            }
        }
        if (search) search.addEventListener('input', applyFilter);
        pills.forEach(function (pill) {
            pill.setAttribute('aria-pressed', pill.classList.contains('is-active') ? 'true' : 'false');
            pill.addEventListener('click', function () {
                pills.forEach(function (p) { p.classList.remove('is-active'); p.setAttribute('aria-pressed', 'false'); });
                pill.classList.add('is-active');
                pill.setAttribute('aria-pressed', 'true');
                activeKraj = pill.getAttribute('data-kraj-pill') || '';
                applyFilter();
            });
        });
        applyFilter();
    })();

    /* ---------- kopírovanie odkazu (zdieľanie) ---------- */
    [].slice.call(root.querySelectorAll('.share-btn[data-copy]')).forEach(function (b) {
        b.addEventListener('click', function () {
            if (!navigator.clipboard) return;
            navigator.clipboard.writeText(b.getAttribute('data-copy')).then(function () {
                var l = b.querySelector('.copy-label');
                if (l) { var t = l.textContent; l.textContent = 'Skopírované ✓'; setTimeout(function () { l.textContent = t; }, 1800); }
            });
        });
    });

    /* ---------- medzikrok pred platbou: odoslanie skrytého formulára na Darujme ---------- */
    (function () {
        var f = root.querySelector('form[data-sn-autosubmit]');
        if (f) f.submit();
    })();
})();
