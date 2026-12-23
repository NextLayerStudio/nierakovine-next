/**
 * Vodorovný pás poradcov („Komu píšete").
 *
 * Pás je scrollovateľný sám o sebe — bez tohto skriptu sa dá posúvať prstom, kolieskom
 * aj klávesnicou, lebo `.opTeam__track` má `overflow-x: auto` a `tabindex="0"`. Skript
 * dokladá to, čo bez neho nemá zmysel: šípky, bodky a filtračné čipy.
 *
 * Ovládanie sa vytvára TU a nie v šablóne: bez JS by v HTML ostali mŕtve tlačidlá.
 * Šablóna len pripravuje miesto — `[data-poradna-nav]`, `[data-poradna-dots]` — a čipy
 * necháva `hidden`, kým ich neodkryjeme. Až vtedy si smie CSS zhasnúť natívny scrollbar
 * (trieda `opTeam__carousel--ready`); bez JS by pás inak stratil aj poslednú stopu po tom,
 * že sa dá posúvať.
 *
 * Na krajoch sa šípky nezhasínajú, len zošednú (`disabled`). Miznúce ovládanie poskakuje
 * a človek nevie, či je na konci alebo sa niečo pokazilo.
 */
(function () {
    'use strict';

    // Zlomkové šírky spôsobia, že scrollLeft sa nikdy netrafí presne na maximum.
    var EPS = 2;

    // Nad toľkoto strán už bodky nikto nespočíta — na mobile pripadá jedna karta na
    // obrazovku, takže pätnásť poradcov znamená pätnásť bodiek v dvoch radoch.
    // Vtedy ich vystrieda prúžok postupu.
    var MAX_DOTS = 8;

    function build(track) {
        var carousel = track.closest('.opTeam__carousel');
        var slot = carousel ? carousel.querySelector('[data-poradna-nav]') : null;

        if (!carousel || !slot || slot.querySelector('.opTeam__nav')) {
            return;
        }

        var dotsBox = carousel.querySelector('[data-poradna-dots]');
        var chipsBox = document.querySelector('[data-poradna-chips]');
        var prev = navButton('prev', 'Posunúť späť');
        var next = navButton('next', 'Posunúť ďalej');
        var dots = [];
        var bar = null;
        var pending = false;

        slot.appendChild(prev);
        slot.appendChild(next);
        slot.hidden = false;

        carousel.classList.add('opTeam__carousel--ready');

        if (chipsBox) {
            chipsBox.hidden = false;
        }

        /** O koľko posunie jedna šípka: celý počet kariet, ktoré sa práve zmestia. */
        function step() {
            var stride = cardStride();

            if (stride <= 0) {
                return Math.max(track.clientWidth - 64, 160);
            }

            // Krok po celých kartách — inak zastane pás uprostred karty a snap ho
            // dodatočne doťahuje, čo vyzerá ako cuknutie.
            return Math.max(1, Math.floor(track.clientWidth / stride)) * stride;
        }

        /** Rozostup dvoch susedných kariet vrátane medzery. */
        function cardStride() {
            var cards = visibleCards();

            if (cards.length === 0) {
                return 0;
            }

            if (cards.length > 1) {
                return cards[1].offsetLeft - cards[0].offsetLeft;
            }

            return cards[0].offsetWidth;
        }

        function visibleCards() {
            var out = [];
            var children = track.children;

            for (var i = 0; i < children.length; i++) {
                if (!children[i].hidden) {
                    out.push(children[i]);
                }
            }

            return out;
        }

        prev.addEventListener('click', function () {
            track.scrollBy({ left: -step(), behavior: 'smooth' });
        });

        next.addEventListener('click', function () {
            track.scrollBy({ left: step(), behavior: 'smooth' });
        });

        function pageCount() {
            return Math.max(1, Math.ceil(track.scrollWidth / track.clientWidth));
        }

        function buildDots() {
            if (!dotsBox) {
                return;
            }

            var wanted = pageCount();

            if (wanted > MAX_DOTS) {
                buildProgress();

                return;
            }

            if (bar) {
                bar = null;
                dotsBox.textContent = '';
                dotsBox.classList.remove('opTeam__dots--bar');
            }

            if (dots.length === wanted) {
                return;
            }

            dotsBox.textContent = '';
            dots = [];

            if (wanted < 2) {
                return;
            }

            for (var i = 0; i < wanted; i++) {
                dotsBox.appendChild(dot(i));
            }
        }

        function buildProgress() {
            if (bar) {
                return;
            }

            dots = [];
            dotsBox.textContent = '';
            dotsBox.classList.add('opTeam__dots--bar');

            bar = document.createElement('span');
            bar.className = 'opTeam__progress';
            dotsBox.appendChild(bar);
        }

        function dot(index) {
            var el = document.createElement('button');

            el.type = 'button';
            el.className = 'opTeam__dot';
            el.setAttribute('aria-label', 'Strana ' + (index + 1));
            el.addEventListener('click', function () {
                track.scrollTo({ left: index * track.clientWidth, behavior: 'smooth' });
            });

            dots.push(el);

            return el;
        }

        function sync() {
            var max = track.scrollWidth - track.clientWidth;
            var scrollable = max > EPS;

            // Všetko sa zmestí — ovládanie nemá čo robiť.
            slot.hidden = !scrollable;

            prev.disabled = track.scrollLeft <= EPS;
            next.disabled = track.scrollLeft >= max - EPS;

            // Fade na kraji zhasne, inak je prvá či posledná karta zbytočne vyblednutá.
            toggle(carousel, 'data-at-start', prev.disabled);
            toggle(carousel, 'data-at-end', next.disabled);

            buildDots();

            if (dotsBox) {
                dotsBox.hidden = !scrollable || (dots.length < 2 && !bar);
            }

            if (bar) {
                // Šírka prúžku = koľko z pásu je vidieť, posun = kde v ňom stojíme.
                bar.style.width = (track.clientWidth / track.scrollWidth * 100) + '%';
                bar.style.marginLeft = (track.scrollLeft / track.scrollWidth * 100) + '%';
            }

            var active = Math.round(track.scrollLeft / track.clientWidth);

            for (var i = 0; i < dots.length; i++) {
                if (i === active) {
                    dots[i].setAttribute('aria-current', 'true');
                } else {
                    dots[i].removeAttribute('aria-current');
                }
            }
        }

        function requestSync() {
            if (pending) {
                return;
            }

            pending = true;
            window.requestAnimationFrame(function () {
                pending = false;
                sync();
            });
        }

        if (chipsBox) {
            bindChips(chipsBox, track, requestSync);
        }

        track.addEventListener('scroll', requestSync, { passive: true });
        window.addEventListener('resize', requestSync);

        if (window.ResizeObserver) {
            new window.ResizeObserver(requestSync).observe(track);
        }

        // Fotky sa dopočítavajú lazy; kým nemajú rozmer, scrollWidth klame.
        window.addEventListener('load', requestSync);

        sync();
    }

    /**
     * Čipy prepínajú skupiny v jednom páse. Karty sa skrývajú cez `hidden`, nie cez
     * CSS triedu — skrytá karta tak vypadne aj z poradia pre čítačku obrazovky.
     * Karta „Neviem, komu" má `data-group="*"` a ostáva pri každom filtri.
     */
    function bindChips(box, track, onChange) {
        var chips = box.querySelectorAll('[data-group-filter]');

        for (var i = 0; i < chips.length; i++) {
            chips[i].addEventListener('click', function (event) {
                var chip = event.currentTarget;
                var group = chip.getAttribute('data-group-filter');

                for (var j = 0; j < chips.length; j++) {
                    chips[j].setAttribute('aria-pressed', chips[j] === chip ? 'true' : 'false');
                }

                var cards = track.children;

                for (var k = 0; k < cards.length; k++) {
                    var own = cards[k].getAttribute('data-group');

                    cards[k].hidden = group !== '' && own !== group && own !== '*';
                }

                // Bez skoku na začiatok by po zúžení výberu ostal pás odscrollovaný
                // v prázdne a vyzeral by ako prázdny.
                track.scrollTo({ left: 0, behavior: 'smooth' });
                onChange();
            });
        }
    }

    function toggle(el, attr, on) {
        if (on) {
            el.setAttribute(attr, '');
        } else {
            el.removeAttribute(attr);
        }
    }

    function navButton(dir, label) {
        var el = document.createElement('button');

        el.type = 'button';
        el.className = 'opTeam__nav opTeam__nav--' + dir;
        el.setAttribute('aria-label', label);

        return el;
    }

    function init() {
        var tracks = document.querySelectorAll('[data-poradna-carousel]');

        for (var i = 0; i < tracks.length; i++) {
            build(tracks[i]);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
