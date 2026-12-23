/**
 * Promo banner — Embla carousel inicializácia.
 * Načítava sa on-demand cez register_module_js('promo-banner') (viď module.json).
 * Konfigurácia voliteľne cez data-* atribúty na .promo-banner__embla:
 *   data-autoplay, data-fade, data-loop (true/false), data-delay, data-duration (čísla).
 */
(function () {
    function bool(value, fallback) {
        if (value === undefined || value === null || value === '') return fallback;
        return value === 'true' || value === '1';
    }

    function num(value, fallback) {
        var n = parseInt(value, 10);
        return isNaN(n) ? fallback : n;
    }

    function addPrevNextHandlers(emblaApi, prevBtn, nextBtn) {
        function toggleState() {
            if (prevBtn) prevBtn.classList.toggle('promo-banner__btn--disabled', !emblaApi.canScrollPrev());
            if (nextBtn) nextBtn.classList.toggle('promo-banner__btn--disabled', !emblaApi.canScrollNext());
        }
        toggleState();
        emblaApi.on('select', toggleState).on('reinit', toggleState);
        if (prevBtn) prevBtn.addEventListener('click', function () { emblaApi.scrollPrev(); }, false);
        if (nextBtn) nextBtn.addEventListener('click', function () { emblaApi.scrollNext(); }, false);
    }

    function addDotHandlers(emblaApi, dotsNode) {
        var dotNodes = [];
        // Bodka je prazdne tlacidlo — bez `aria-label` by ju citacka ohlasila len ako
        // „tlacidlo". Popis pisany v sablone, aby sa dal prelozit.
        var dotLabel = dotsNode.getAttribute('data-dot-label') || 'Banner';
        function addDots() {
            dotsNode.innerHTML = emblaApi.scrollSnapList()
                .map(function (_, i) {
                    return '<button class="promo-banner__dot" type="button" aria-label="'
                        + dotLabel + ' ' + (i + 1) + '"></button>';
                })
                .join('');
            dotNodes = Array.from(dotsNode.querySelectorAll('.promo-banner__dot'));
            dotNodes.forEach(function (dotNode, index) {
                dotNode.addEventListener('click', function () { emblaApi.scrollTo(index); }, false);
            });
        }
        function toggleDots() {
            var prev = emblaApi.previousScrollSnap();
            var sel  = emblaApi.selectedScrollSnap();
            if (dotNodes[prev]) dotNodes[prev].classList.remove('promo-banner__dot--selected');
            if (dotNodes[sel])  dotNodes[sel].classList.add('promo-banner__dot--selected');
        }
        addDots();
        toggleDots();
        emblaApi.on('reinit', addDots).on('reinit', toggleDots).on('select', toggleDots);
    }

    function init() {
        var emblaNode = document.querySelector('.promo-banner__embla');
        if (!window.EmblaCarousel || !emblaNode) return;

        var _autoplay = bool(emblaNode.dataset.autoplay, true);
        var _fade     = bool(emblaNode.dataset.fade, false);
        var _loop     = bool(emblaNode.dataset.loop, false);
        var _delay    = num(emblaNode.dataset.delay, 5000);
        var _duration = num(emblaNode.dataset.duration, 20);

        var viewportNode   = emblaNode.querySelector('.promo-banner__viewport');
        var slideNodes     = emblaNode.querySelectorAll('.promo-banner__slide');
        var controlsNode   = emblaNode.querySelector('.promo-banner__controls');
        var prevBtn        = emblaNode.querySelector('.promo-banner__btn.prev');
        var nextBtn        = emblaNode.querySelector('.promo-banner__btn.next');
        var dotsNode       = emblaNode.querySelector('.promo-banner__dots');

        var plugins = [];
        if (_autoplay) plugins.push(EmblaCarouselAutoplay({ delay: _delay, duration: _duration, defaultInteraction: true }));
        if (_fade && window.EmblaCarouselFade) plugins.push(EmblaCarouselFade());

        var emblaApi = EmblaCarousel(viewportNode, { loop: _loop }, plugins);

        addPrevNextHandlers(emblaApi, prevBtn, nextBtn);
        if (dotsNode) addDotHandlers(emblaApi, dotsNode);

        emblaNode.querySelectorAll('[data-color],[data-font-family]').forEach(function (el) {
            if (el.dataset.color)      el.style.color      = el.dataset.color;
            if (el.dataset.fontFamily) el.style.fontFamily = el.dataset.fontFamily;
        });

        var mobile = window.matchMedia('(max-width: 767px)');

        /* Slidy 2+ prichadzaju zo sablony BEZ `src` — obrazok dostanu az tesne predtym,
           nez sa na ne pride. Vdaka tomu si prvy (LCP) banner nemusi delit linku s
           bannermi, ktore este nikto nevidel; na mobile to je rozdiel 274 kB oproti 67 kB.
           Nacitava sa vzdy aktualny slide a jeden dopredu, aby prelistovanie nebolo prazdne. */
        function applySources(slide, isMobile) {
            var img = slide && slide.querySelector('.promo-banner__img');
            if (!img) return;
            /* Sirkove rezy pre desktop drzi `<source>` v `data-srcset`, aby ich prehliadac
               nezacal stahovat skor, nez na slide pride rad. */
            var source = slide.querySelector('source[data-srcset]');
            if (source) {
                source.setAttribute('srcset', source.getAttribute('data-srcset'));
                source.removeAttribute('data-srcset');
            }
            /* Prepisat uz nastavene `src` tou istou hodnotou nie je zadarmo — prehliadac
               obrazok znovu vyhodnoti (a pri odobrani `srcset` aj znovu vyzda z cache). */
            var want = isMobile ? (img.dataset.setMobile || img.dataset.setDesktop) : img.dataset.setDesktop;
            if (img.getAttribute('src') === want) return;
            if (isMobile) {
                img.src = want;
                img.removeAttribute('srcset');
            } else {
                img.src = img.dataset.setDesktop;
                /* `data-set-all` je samostatny obrazok pre uzke displeje z admina a ma
                   prednost; inak sa pouziju sirkove rezy desktopoveho pasu. */
                if (img.dataset.setAll) img.srcset = img.dataset.setAll;
                else if (img.dataset.setDesktopSrcset) img.srcset = img.dataset.setDesktopSrcset;
            }
        }

        function loadAround(index, isMobile) {
            var nodes = emblaApi.slideNodes();
            [index, index + 1].forEach(function (i) {
                applySources(nodes[i % nodes.length], isMobile);
            });
        }

        function update(e) {
            /* Slide, ktory uz obrazok ma (prvy, alebo dotiahnuty skorej), treba pri zmene
               media query prepnut na spravnu verziu. Nedotknute slidy sa nechavaju tak —
               ich rad este nepresiel. */
            emblaApi.slideNodes().forEach(function (slide) {
                var img = slide.querySelector('.promo-banner__img');
                if (img && img.getAttribute('src')) applySources(slide, e.matches);
            });
            loadAround(emblaApi.selectedScrollSnap(), e.matches);
            emblaApi.reInit();
        }
        update(mobile);
        mobile.addEventListener('change', update);
        emblaApi.on('select', function () {
            loadAround(emblaApi.selectedScrollSnap(), mobile.matches);
        });

        if (slideNodes.length > 1) {
            var ap = emblaApi.plugins().autoplay;
            if (_autoplay && ap) ap.play();
        } else if (controlsNode) {
            controlsNode.style.display = 'none';
        }
    }

    if (document.readyState === 'complete') {
        init();
    } else {
        window.addEventListener('load', init, { once: true });
    }
})();
