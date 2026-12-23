/**
 * Mapa pomoci — mapa nad zoznamom miest.
 *
 * Zoznam je vykreslený serverom a funguje aj bez tohto skriptu: kto nemá JS, uvidí
 * všetky miesta v sekciách podľa typu, s kontaktmi aj odkazom do navigácie. Skript
 * dokladá to, čo bez neho nemá zmysel — mapu, filtračné čipy a hľadanie.
 *
 * Zoznam sleduje mapu: po posune alebo priblížení zostanú v ňom len miesta, ktoré sú
 * práve vo výseku. Pri 851 bodoch je to jediný spôsob, ako sa dá zoznam čítať —
 * a človek hľadá pomoc vo svojom okolí, nie na druhom konci republiky.
 */
(function () {
    'use strict';

    var SLOVAKIA = [48.7164, 19.699];
    var ZOOM = 8;
    var PLACE_ZOOM = 15;
    var SEARCH_DEBOUNCE = 200;

    function init() {
        var mapEl = document.querySelector('[data-mp-map]');
        var pointsEl = document.querySelector('[data-mp-points]');

        // Bez Leafletu (výpadok CDN, blokovaný skript) zostane zoznam, nie rozbitá stránka.
        if (!mapEl || !pointsEl || typeof window.L === 'undefined') {
            return;
        }

        var points = parsePoints(pointsEl);

        if (points.length === 0) {
            return;
        }

        var cards = collectCards();
        var filters = document.querySelector('[data-mp-filters]');
        var countEl = document.querySelector('[data-mp-count]');
        var totalEl = document.querySelector('[data-mp-total]');
        var ofEl = document.querySelector('[data-mp-of]');
        var hintEl = document.querySelector('[data-mp-hint]');
        var emptyEl = document.querySelector('[data-mp-empty]');
        var resetEl = document.querySelector('[data-mp-reset]');

        mapEl.hidden = false;

        if (filters) {
            filters.hidden = false;
        }

        var map = L.map(mapEl, { scrollWheelZoom: false }).setView(SLOVAKIA, ZOOM);

        // Priamo OSM, bez posredníka: CartoDB už na svoje dlaždice vyžaduje API kľúč
        // a bez neho vracia obrázky s vodoznačkou „API KEY REQUIRED“ cez celú mapu.
        // Farebné piny nad pestrou mapou drží stlmenie podkladu v CSS (`.mpMap`).
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">Prispievatelia OpenStreetMap</a>',
            maxZoom: 19,
        }).addTo(map);

        // Koliesko myši zväčšuje mapu až po kliknutí — inak by scrollovanie stránky
        // uviazlo v mape, cez ktorú človek len prechádza.
        map.on('click focus', function () {
            map.scrollWheelZoom.enable();
        });
        map.on('blur mouseout', function () {
            map.scrollWheelZoom.disable();
        });

        var clusters = L.markerClusterGroup({
            maxClusterRadius: 45,
            disableClusteringAtZoom: 16,
            showCoverageOnHover: false,
            chunkedLoading: true,
        });

        var markersById = {};

        points.forEach(function (point) {
            var marker = L.marker([point.lat, point.lng], { icon: pinFor(point) });

            marker.bindPopup(popupHtml(point));
            marker.on('click', function () {
                highlightCard(point.id);
            });

            markersById[point.id] = marker;
        });

        map.addLayer(clusters);

        var state = { type: '', query: '' };

        function visiblePoints() {
            return points.filter(function (point) {
                return matches(point, state);
            });
        }

        /** Do mapy idú len body, ktoré prejdú filtrom — zvyšok sa z nej odoberie. */
        function renderMarkers() {
            clusters.clearLayers();

            var layers = visiblePoints().map(function (point) {
                return markersById[point.id];
            });

            clusters.addLayers(layers);
        }

        /**
         * Zoznam = prienik filtra a výseku mapy. Karta mimo výseku sa skryje cez
         * `hidden`, nie cez CSS triedu — vypadne tak aj z poradia pre čítačku obrazovky.
         */
        function renderList() {
            var bounds = map.getBounds();
            var shown = 0;
            var total = 0; // koľko miest prejde filtrom bez ohľadu na výsek mapy

            cards.forEach(function (card) {
                var point = card.point;
                var ok = matches(point, state);

                if (ok) {
                    total++;
                }

                // Miesto bez pinu sa nedá porovnať s výsekom — riadi ho len filter.
                if (ok && card.hasPin) {
                    ok = bounds.contains([point.lat, point.lng]);
                }

                card.el.hidden = !ok;

                if (ok) {
                    shown++;
                }
            });

            updateGroups();

            if (countEl) {
                countEl.textContent = String(shown);
            }

            // Mimo výseku niečo zostalo — bez tejto informácie človek nevie, že
            // zoznam nie je celý, a márne hľadá miesto, ktoré len nie je na obrazovke.
            var truncated = shown < total;

            if (totalEl) {
                totalEl.textContent = String(total);
            }

            if (ofEl) {
                ofEl.hidden = !truncated;
            }

            if (hintEl) {
                hintEl.hidden = !truncated || shown === 0;
            }

            if (emptyEl) {
                emptyEl.hidden = shown !== 0;
            }

            if (resetEl) {
                resetEl.hidden = state.type === '' && state.query === '';
            }
        }

        /** Prázdna sekcia sa skryje celá — inak by v zozname ostali nadpisy bez obsahu. */
        function updateGroups() {
            var groups = document.querySelectorAll('[data-mp-group]');

            for (var i = 0; i < groups.length; i++) {
                var visible = groups[i].querySelectorAll('.mpCard:not([hidden])').length;
                var counter = groups[i].querySelector('[data-mp-group-count]');

                groups[i].hidden = visible === 0;

                if (counter) {
                    counter.textContent = String(visible);
                }
            }
        }

        function refresh() {
            renderMarkers();
            renderList();
        }

        map.on('moveend zoomend', renderList);

        bindChips(function (type) {
            state.type = type;
            refresh();
            fitToVisible(map, visiblePoints());
        });

        bindSearch(function (query) {
            state.query = query;
            refresh();
            fitToVisible(map, visiblePoints());
        });

        if (resetEl) {
            resetEl.addEventListener('click', function () {
                state.type = '';
                state.query = '';
                resetControls();
                refresh();
                map.setView(SLOVAKIA, ZOOM);
            });
        }

        bindShowButtons(cards, function (point) {
            map.setView([point.lat, point.lng], PLACE_ZOOM);

            var marker = markersById[point.id];

            if (marker) {
                // Bod môže byť schovaný v zhluku — `zoomToShowLayer` ho najprv odkryje.
                clusters.zoomToShowLayer(marker, function () {
                    marker.openPopup();
                });
            }

            document.querySelector('[data-mp-map]').scrollIntoView({ behavior: 'smooth', block: 'center' });
        });

        refresh();
    }

    function parsePoints(el) {
        try {
            var data = JSON.parse(el.textContent || '[]');

            return Array.isArray(data) ? data : [];
        } catch (e) {
            return [];
        }
    }

    /** Karty spárované s bodmi — hľadá sa v nich pri každom pohybe mapy. */
    function collectCards() {
        var out = [];
        var els = document.querySelectorAll('.mpCard');

        for (var i = 0; i < els.length; i++) {
            var el = els[i];
            var lat = parseFloat(el.getAttribute('data-mp-lat'));
            var lng = parseFloat(el.getAttribute('data-mp-lng'));
            var hasPin = !isNaN(lat) && !isNaN(lng);

            out.push({
                el: el,
                hasPin: hasPin,
                point: {
                    id: parseInt(el.getAttribute('data-mp-id'), 10),
                    lat: lat,
                    lng: lng,
                    type: el.getAttribute('data-mp-type') || '',
                    search: el.getAttribute('data-mp-text') || '',
                },
            });
        }

        return out;
    }

    function matches(point, state) {
        if (state.type !== '' && point.type !== state.type) {
            return false;
        }

        if (state.query === '') {
            return true;
        }

        var haystack = point.search !== undefined
            ? point.search
            : normalize((point.title || '') + ' ' + (point.address || ''));

        return haystack.indexOf(state.query) !== -1;
    }

    /** Rovnaká normalizácia ako v PHP (PlaceSearchTextBuilder) — inak by sa nestretli. */
    function normalize(value) {
        return String(value)
            .toLowerCase()
            .normalize('NFD')
            .replace(/[̀-ͯ]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function pinFor(point) {
        var color = point.color || '#702083';

        return L.divIcon({
            className: 'mpPin',
            html: '<span class="mpPin__dot" style="background:' + escapeAttr(color) + '"></span>',
            iconSize: [18, 18],
            iconAnchor: [9, 9],
            popupAnchor: [0, -10],
        });
    }

    function popupHtml(point) {
        var html = '<strong class="mpPopup__title">' + escapeHtml(point.title) + '</strong>';

        if (point.subtitle) {
            html += '<span class="mpPopup__subtitle">' + escapeHtml(point.subtitle) + '</span>';
        }

        if (point.typeLabel) {
            html += '<span class="mpPopup__type">' + escapeHtml(point.typeLabel) + '</span>';
        }

        if (point.address) {
            html += '<span class="mpPopup__address">' + escapeHtml(point.address) + '</span>';
        }

        return '<div class="mpPopup">' + html + '</div>';
    }

    function bindChips(onChange) {
        var chips = document.querySelectorAll('[data-mp-type]');
        var buttons = [];

        for (var i = 0; i < chips.length; i++) {
            if (chips[i].tagName === 'BUTTON') {
                buttons.push(chips[i]);
            }
        }

        buttons.forEach(function (chip) {
            chip.addEventListener('click', function () {
                buttons.forEach(function (other) {
                    other.setAttribute('aria-pressed', other === chip ? 'true' : 'false');
                });

                onChange(chip.getAttribute('data-mp-type') || '');
            });
        });
    }

    function bindSearch(onChange) {
        var input = document.querySelector('.mpSearch__input[data-mp-search]');

        if (!input) {
            return;
        }

        var timer = null;

        input.addEventListener('input', function () {
            window.clearTimeout(timer);
            timer = window.setTimeout(function () {
                onChange(normalize(input.value));
            }, SEARCH_DEBOUNCE);
        });
    }

    function bindShowButtons(cards, onShow) {
        cards.forEach(function (card) {
            var button = card.el.querySelector('[data-mp-show]');

            if (!button || !card.hasPin) {
                return;
            }

            button.hidden = false;
            button.addEventListener('click', function () {
                onShow(card.point);
            });
        });
    }

    /**
     * Po zmene filtra sa mapa posunie tak, aby bolo vidieť to, čo zostalo — inak by
     * človek zúžil výber na tri ambulancie a díval sa na prázdny výsek.
     */
    function fitToVisible(map, points) {
        if (points.length === 0) {
            return;
        }

        var bounds = L.latLngBounds(points.map(function (point) {
            return [point.lat, point.lng];
        }));

        map.fitBounds(bounds, { padding: [40, 40], maxZoom: PLACE_ZOOM });
    }

    function highlightCard(id) {
        var card = document.querySelector('.mpCard[data-mp-id="' + id + '"]');

        if (!card || card.hidden) {
            return;
        }

        var group = card.closest('[data-mp-group]');

        if (group && !group.open) {
            group.open = true;
        }

        var previous = document.querySelector('.mpCard--active');

        if (previous) {
            previous.classList.remove('mpCard--active');
        }

        // Zámerne bez `scrollIntoView`: kliknutie na pin má otvoriť popup na mape, nie
        // odskočiť zo zobrazenej mapy dolu do zoznamu. Zvýraznenie nájde človek až
        // keď sa do zoznamu sám posunie.
        card.classList.add('mpCard--active');
    }

    function resetControls() {
        var input = document.querySelector(".mpSearch__input[data-mp-search]");

        if (input) {
            input.value = '';
        }

        var chips = document.querySelectorAll('button[data-mp-type]');

        for (var i = 0; i < chips.length; i++) {
            chips[i].setAttribute('aria-pressed', chips[i].getAttribute('data-mp-type') === '' ? 'true' : 'false');
        }
    }

    function escapeHtml(value) {
        var div = document.createElement('div');

        div.textContent = value === null || value === undefined ? '' : String(value);

        return div.innerHTML;
    }

    function escapeAttr(value) {
        return String(value).replace(/["'<>]/g, '');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
