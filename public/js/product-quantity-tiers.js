/**
 * Množstevná zľava na detaile produktu (blok #qtyTiers z detailInfo.twig).
 *
 * - cena za kus v každej dlaždici sa prepočíta po výbere variantu (udalosť product:selection),
 * - zvýrazní sa stupeň podľa zadaného počtu kusov,
 * - klik na dlaždicu nastaví počet kusov na jej „od N ks“,
 * - hlavná cena a zoznam „od N ks: …“ pod ňou ukážu cenu za kus zvoleného stupňa — zákazník
 *   hneď vidí, koľko ho kus stojí pri danom množstve.
 *
 * Výpočet je rovnaký ako v košíku (QuantityDiscountService::apply): bežná cena mínus %,
 * ale nikdy viac než akciová cena — zľavy sa nesčítavajú.
 */
(function () {
    'use strict';

    var root = document.getElementById('qtyTiers');
    if (!root) {
        return;
    }

    var prices = {};
    try {
        prices = JSON.parse(root.getAttribute('data-prices') || '{}');
    } catch (e) {
        prices = {};
    }
    var currency = root.getAttribute('data-currency') || '';
    var tiles = Array.prototype.slice.call(root.querySelectorAll('.qtyTiers__tile'));
    var listItems = Array.prototype.slice.call(document.querySelectorAll('#qtyTierPrices li'));
    var unitByMin = {}; // min_qty => cena za kus s DPH (číslo)
    var input = document.querySelector('.actionPanel .quantity .number');

    function format(value) {
        return value.toFixed(2).replace('.', ',') + (currency ? ' ' + currency : '');
    }

    function renderPrices(variantId) {
        var p = prices[String(variantId || 0)] || prices['0'];
        if (!p || p.list === null || p.list === undefined) {
            unitByMin = {}; // variant bez ceny — hlavnú cenu („Cena sa neuvádza“) neprepisovať
            return;
        }
        var list = Number(p.list);
        var sale = p.sale !== null && p.sale !== undefined && Number(p.sale) > 0 ? Number(p.sale) : null;
        var base = sale !== null ? Math.min(sale, list) : list;
        var vat = Number(p.vat || 0);

        tiles.forEach(function (tile) {
            var percent = Number(tile.getAttribute('data-percent') || 0);
            var unit = percent > 0 ? Math.min(base, list * (1 - percent / 100)) : base;
            var gross = Math.round(unit * (1 + vat / 100) * 100) / 100;
            unitByMin[tile.getAttribute('data-min')] = gross;
            var priceEl = tile.querySelector('.qtyTiers__price');
            if (priceEl) {
                priceEl.textContent = format(gross);
            }
        });
        listItems.forEach(function (li) {
            var strong = li.querySelector('strong');
            if (strong && unitByMin[li.getAttribute('data-min')] !== undefined) {
                strong.textContent = format(unitByMin[li.getAttribute('data-min')]);
            }
        });
        highlight();
    }

    // Hlavná cena = cena za kus zvoleného stupňa. Pri akcii sa mení nová (akciová) cena.
    function showMainPrice(min) {
        var price = unitByMin[min];
        // Nie #displayedPrice: applyPriceDisplay() v detailInfo.twig blok ceny pri štarte aj pri
        // zmene variantu prekreslí bez toho id — cena je potom len `.number` / `.saleBadge__new`.
        var area = document.getElementById('priceDisplayArea');
        // Rýchly náhľad vymení obsah okna — starý blok už nesmie písať do ceny nového produktu.
        if (!root.isConnected) {
            return;
        }
        var target = area ? (area.querySelector('.saleBadge__new') || area.querySelector('.number')) : null;
        if (price === undefined || !target) {
            return;
        }
        target.textContent = format(price);
    }

    function highlight() {
        var qty = input ? Math.max(1, parseInt(input.value, 10) || 1) : 1;
        var active = tiles[0];
        tiles.forEach(function (tile) {
            if (qty >= Number(tile.getAttribute('data-min'))) {
                active = tile;
            }
        });
        tiles.forEach(function (tile) {
            tile.classList.toggle('is-active', tile === active);
            tile.setAttribute('aria-pressed', tile === active ? 'true' : 'false');
        });
        var min = active ? active.getAttribute('data-min') : '1';
        listItems.forEach(function (li) {
            li.classList.toggle('is-active', li.getAttribute('data-min') === min);
        });
        showMainPrice(min);
    }

    tiles.forEach(function (tile) {
        tile.addEventListener('click', function () {
            if (!input) {
                return;
            }
            input.value = tile.getAttribute('data-min');
            // Blok počtu kusov na detaile počúva `input` a stráži maximum skladu.
            input.dispatchEvent(new Event('input', { bubbles: true }));
            highlight();
        });
    });

    if (input) {
        input.addEventListener('input', highlight);
        input.addEventListener('change', highlight);
        // +/- menia hodnotu priamo (bez udalosti) — po kliknutí stačí stav prečítať znova.
        var quantityRoot = input.closest('.quantity');
        if (quantityRoot) {
            quantityRoot.addEventListener('click', function () {
                window.setTimeout(highlight, 0);
            });
        }
    }

    // Rýchly náhľad (_js-products.twig) spúšťa tento skript pri každom otvorení okna, ale listener
    // na document po zatvorení ostáva. Bez tejto kontroly by prepočítal ceny starého produktu
    // a prepísal nimi hlavnú cenu práve otvoreného.
    document.addEventListener('product:selection', function onSelection(event) {
        if (!root.isConnected) {
            document.removeEventListener('product:selection', onSelection);
            return;
        }
        var d = event.detail || {};
        // Nedovybraná kombinácia variantu: detail ukazuje „—“, ceny stupňov nemajú z čoho byť.
        if (d.hasVariants && !d.variationId) {
            unitByMin = {};
            return;
        }
        renderPrices(d.variationId);
    });

    // Ceny prvého vykreslenia (server) — kým nepríde product:selection.
    tiles.forEach(function (tile) {
        var priceEl = tile.querySelector('.qtyTiers__price');
        var n = priceEl ? parseFloat(priceEl.textContent.replace(/[^\d,.-]/g, '').replace(/\s/g, '').replace(',', '.')) : NaN;
        if (!isNaN(n)) {
            unitByMin[tile.getAttribute('data-min')] = n;
        }
    });

    var sel = window.productSelection;
    if (sel && !(sel.hasVariants && !sel.variationId)) {
        renderPrices(sel.variationId);
    }
    highlight();
})();
