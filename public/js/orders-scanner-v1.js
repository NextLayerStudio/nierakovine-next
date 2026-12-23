/**
 * Skenovanie zásielok (podmodul orders.scanner) — /admin/orders/skenovanie.
 *
 * Čítačka kódov sa správa ako klávesnica: vpíše číslo a stlačí Enter, takže stačí
 * obyčajný formulár s fokusom v poli. Kamera ide cez natívny BarcodeDetector
 * (Chrome/Edge na Androide a desktope); kde ho prehliadač nemá, tlačidlo sa neukáže.
 *
 * Dáta: GET /api/v1/us-admin/order-by-shipment?tracking_number= s JWT z /admin/api-token.
 */
(function () {
    'use strict';

    var root = document.getElementById('order-scanner');
    if (!root) {
        return;
    }

    var form = root.querySelector('[data-scan-form]');
    var input = root.querySelector('[data-scan-input]');
    var statusEl = root.querySelector('[data-scan-status]');
    var resultEl = root.querySelector('[data-scan-result]');
    var historyEl = root.querySelector('[data-scan-history]');
    var cameraBtn = root.querySelector('[data-scan-camera]');
    var cameraStop = root.querySelector('[data-scan-camera-stop]');
    var videoWrap = root.querySelector('[data-scan-video-wrap]');
    var video = root.querySelector('[data-scan-video]');

    var STATUS = {
        new: ['Nová', 'info'],
        awaiting_payment: ['Čaká na platbu', 'warning'],
        awaiting_processing: ['Čaká na spracovanie', 'warning'],
        preparing: ['Pripravuje sa', 'warning'],
        ready_for_shipping: ['Pripravená na odoslanie', 'success'],
        shipped_to_carrier: ['U dopravcu', 'success'],
        ready_in_store: ['Na vyzdvihnutie', 'info'],
        delivered: ['Doručená', 'success'],
        cancelled: ['Zrušená', 'error']
    };
    var PAID = { paid: 'Zaplatená', unpaid: 'Nezaplatená', partially_paid: 'Čiastočne zaplatená', refunded: 'Vrátená' };
    var PAYMENT = { card: 'Karta', cash: 'Hotovosť', cod: 'Dobierka', transfer: 'Prevod', invoice: 'Faktúra' };
    var DELIVERY = { courier: 'Kuriér', parcel: 'Balíkomat', pickup: 'Osobný odber' };

    var token = null;
    var busy = false;

    function esc(s) {
        return String(s === null || s === undefined ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function getToken() {
        if (token) {
            return Promise.resolve(token);
        }
        return fetch(root.dataset.tokenUrl, { credentials: 'same-origin' })
            .then(function (r) { return r.ok ? r.json() : {}; })
            .then(function (j) { token = j.token || null; return token; });
    }

    function statusBadge(code) {
        var s = STATUS[code] || [code || '—', 'neutral'];
        return '<span class="ai-badge-' + s[1] + '">' + esc(s[0]) + '</span>';
    }

    function money(value, currency) {
        var n = Number(value);
        return isFinite(n) ? n.toFixed(2).replace('.', ',') + ' ' + esc(currency || '') : '—';
    }

    function setStatus(html) {
        statusEl.innerHTML = html;
    }

    function renderOrder(o) {
        var inv = o.invoice_details || {};
        var ship = o.shipment || {};
        var items = (o.items && o.items.data) || [];
        var name = [inv.firstName, inv.lastName].filter(Boolean).join(' ');
        var delivery = [inv.deliveryName, inv.deliveryStreet, [inv.deliveryZip, inv.deliveryCity].filter(Boolean).join(' '), inv.deliveryCountry]
            .filter(Boolean).join(', ');
        var link = root.dataset.ordersUrl + '?order=' + encodeURIComponent(o.id);

        var rows = items.map(function (it) {
            var variation = (it.variation || []).map(function (v) { return esc(v.title) + ': ' + esc(v.value); }).join(', ');
            return '<tr>'
                + '<td data-label="Produkt">' + esc(it.title) + (variation ? '<br><span class="ai-muted">' + variation + '</span>' : '') + '</td>'
                + '<td data-label="Množstvo">' + esc(it.quantity) + ' ' + esc(it.unit || 'ks') + '</td>'
                + '</tr>';
        }).join('');

        resultEl.innerHTML =
            '<div class="ai-listHead"><h2>Objednávka ' + esc(o.order_number) + '</h2>'
            + '<div class="ai-listHead__actions"><a class="button blue" href="' + esc(link) + '">Otvoriť objednávku</a></div></div>'
            + '<ul class="ai-metrics">'
            + '<li><strong>' + statusBadge(o.status) + '</strong><span>stav</span></li>'
            + '<li><strong>' + esc(PAID[o.paid] || o.paid || '—') + '</strong><span>platba ' + esc(PAYMENT[o.payment] || o.payment || '') + '</span></li>'
            + '<li><strong>' + money(o.price_sum, o.currency_abbreviation) + '</strong><span>suma</span></li>'
            + '<li><strong>' + esc(ship.carrier || '—') + '</strong><span>' + esc(ship.tracking_number || '') + '</span></li>'
            + '</ul>'
            + '<div class="ai-cols">'
            + '<fieldset><legend>Zákazník</legend><p>' + esc(name || '—') + '<br>'
            + esc(inv.email || '') + '<br>' + esc(inv.phone || '') + '</p></fieldset>'
            + '<fieldset><legend>Doručenie — ' + esc(DELIVERY[o.delivery] || o.delivery || '') + '</legend><p>' + esc(delivery || '—') + '</p>'
            + '<p class="ai-muted">Objednané ' + esc(o.order_date || '') + '</p></fieldset>'
            + '</div>'
            + '<div class="ai-table-wrap"><table class="tableList"><thead><tr><th>Produkt</th><th>Množstvo</th></tr></thead><tbody>'
            + (rows || '<tr><td colspan="2" class="ai-muted">Bez položiek.</td></tr>')
            + '</tbody></table></div>';
    }

    function addHistory(tracking, order, resultText, ok) {
        var empty = historyEl.querySelector('[data-scan-empty]');
        if (empty) {
            empty.remove();
        }
        var tr = document.createElement('tr');
        var time = new Date().toLocaleTimeString('sk-SK');
        var orderCell = order
            ? '<a href="' + esc(root.dataset.ordersUrl + '?order=' + encodeURIComponent(order.id)) + '">' + esc(order.order_number) + '</a>'
            : '—';
        tr.innerHTML = '<td data-label="Čas">' + esc(time) + '</td>'
            + '<td data-label="Zásielka"><span class="ai-mono">' + esc(tracking) + '</span></td>'
            + '<td data-label="Objednávka">' + orderCell + '</td>'
            + '<td data-label="Stav">' + (order ? statusBadge(order.status) : '—') + '</td>'
            + '<td data-label="Výsledok"><span class="ai-badge-' + (ok ? 'success' : 'error') + '">' + esc(resultText) + '</span></td>';
        historyEl.insertBefore(tr, historyEl.firstChild);
        while (historyEl.children.length > 20) {
            historyEl.removeChild(historyEl.lastChild);
        }
    }

    function lookup(raw) {
        var tracking = String(raw || '').trim();
        if (tracking === '' || busy) {
            return;
        }
        busy = true;
        setStatus('<p class="ai-muted"><span class="ai-spinner"></span> Hľadám zásielku ' + esc(tracking) + '…</p>');
        resultEl.innerHTML = '';

        getToken()
            .then(function (t) {
                var url = root.dataset.apiUrl + '?tracking_number=' + encodeURIComponent(tracking);
                return fetch(url, { headers: { Accept: 'application/json', Authorization: 'Bearer ' + (t || '') } });
            })
            .then(function (r) {
                return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, body: j }; });
            })
            .then(function (res) {
                if (res.status === 200 && res.body && res.body.id) {
                    setStatus('');
                    renderOrder(res.body);
                    addHistory(tracking, res.body, 'nájdená', true);
                    return;
                }
                if (res.status === 401) {
                    token = null; // vypršaný token — pri ďalšom skene si vypýtame nový
                }
                var msg = (res.body && res.body.error) || ('Chyba ' + res.status);
                setStatus('<div class="ai-notice ai-notice--' + (res.status === 404 ? 'warn' : 'err') + '">' + esc(msg) + '</div>');
                addHistory(tracking, null, res.body && res.body.code === 'SHIPMENT_NOT_UNIQUE' ? 'viac objednávok' : 'nenájdená', false);
            })
            .catch(function (e) {
                setStatus('<div class="ai-notice ai-notice--err">' + esc(e.message) + '</div>');
            })
            .then(function () {
                busy = false;
                // Pripravené na ďalší sken: čítačka prepíše označený text.
                input.focus();
                input.select();
            });
    }

    form.addEventListener('submit', function (e) {
        e.preventDefault();
        lookup(input.value);
    });

    // ── Kamera (BarcodeDetector) ────────────────────────────────────────────
    var stream = null;
    var timer = null;

    function stopCamera() {
        if (timer) {
            clearInterval(timer);
            timer = null;
        }
        if (stream) {
            stream.getTracks().forEach(function (t) { t.stop(); });
            stream = null;
        }
        videoWrap.hidden = true;
    }

    function startCamera() {
        var detector = new window.BarcodeDetector();
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
            .then(function (s) {
                stream = s;
                video.srcObject = s;
                videoWrap.hidden = false;
                return video.play();
            })
            .then(function () {
                timer = setInterval(function () {
                    detector.detect(video).then(function (codes) {
                        if (codes.length && codes[0].rawValue) {
                            stopCamera();
                            input.value = codes[0].rawValue.trim();
                            lookup(input.value);
                        }
                    }).catch(function () {});
                }, 300);
            })
            .catch(function (e) {
                stopCamera();
                setStatus('<div class="ai-notice ai-notice--err">Kameru sa nepodarilo spustiť: ' + esc(e.message) + '</div>');
            });
    }

    if ('BarcodeDetector' in window && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        cameraBtn.hidden = false;
        cameraBtn.addEventListener('click', startCamera);
        cameraStop.addEventListener('click', stopCamera);
    }

    // Číslo v URL (?tracking_number=…) — napr. odkaz z mobilnej čítačky.
    var preset = new URLSearchParams(window.location.search).get('tracking_number');
    if (preset) {
        input.value = preset;
        lookup(preset);
    }
})();
