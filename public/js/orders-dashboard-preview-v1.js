/**
 * Dashboard objednávok v admine (/admin/orders/dashboard-api).
 *
 * Volá všetkých 7 endpointov /api/v1/us-admin/dashboard/* naraz a vykreslí ich
 * ako karty, tabuľky a grafy (HTML/CSS, bez knižnice). Token z /admin/api-token
 * ide v hlavičke, nikdy nie v URL. Surové odpovede ostávajú v <details> dole.
 */
(function () {
    'use strict';

    var root = document.getElementById('dashboard-preview');
    if (!root) {
        return;
    }
    var form = root.querySelector('[data-dash-form]');
    var out = root.querySelector('[data-dash-out]');
    var raw = root.querySelector('[data-dash-raw]');
    var status = root.querySelector('[data-dash-status]');
    var tip = root.querySelector('[data-dash-tip]');
    var token = null;

    var PANELS = ['revenue', 'carriers', 'payments', 'delivery-times', 'fulfillment-times', 'shipment-problems', 'orders-heatmap', 'orders-pipeline'];

    // Farba patrí entite (dopravcovi / platbe), nie poradiu — filter ju nepreafarbí.
    var CARRIER_SLOT = { PACKETA: 1, SPS: 2, POSTA: 3, UPS: 4, DHL_EXPRESS: 5, DHL_PARCEL: 6, DHL_SERVICEPOINT: 7, ODBER: 8 };
    var PAYMENT_SLOT = { card: 1, cod: 2, transfer: 3, cash: 4, invoice: 5, subscription: 7 };
    var STAGE_SLOT = { order_to_preparing: 1, preparing_to_ready: 2, ready_to_carrier: 3, order_to_ready: 4, order_to_carrier: 7 };

    // ── Pomocníci ──────────────────────────────────────────────────────────

    function h(tag, attrs, kids) {
        var el = document.createElement(tag);
        if (attrs) {
            Object.keys(attrs).forEach(function (k) {
                var v = attrs[k];
                if (v === null || v === undefined || v === false) {
                    return;
                }
                if (k === 'style') {
                    Object.keys(v).forEach(function (s) { el.style.setProperty(s, v[s]); });
                } else if (k === 'text') {
                    el.textContent = v;
                } else {
                    el.setAttribute(k, v);
                }
            });
        }
        (kids || []).forEach(function (c) {
            if (c === null || c === undefined || c === false) {
                return;
            }
            el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
        });
        return el;
    }

    var nf0 = new Intl.NumberFormat('sk-SK', { maximumFractionDigits: 0 });
    var nf1 = new Intl.NumberFormat('sk-SK', { maximumFractionDigits: 1 });

    function num(v) { return v === null || v === undefined ? '—' : nf0.format(v); }
    function pct(v) { return v === null || v === undefined ? '—' : nf1.format(v) + ' %'; }
    function money(v, cur) {
        if (v === null || v === undefined) {
            return '—';
        }
        try {
            return new Intl.NumberFormat('sk-SK', { style: 'currency', currency: cur || 'EUR', maximumFractionDigits: 0 }).format(v);
        } catch (e) {
            return nf0.format(v) + ' ' + (cur || '');
        }
    }
    function hours(v) {
        if (v === null || v === undefined) {
            return '—';
        }
        return v >= 48 ? nf1.format(v / 24) + ' dňa' : nf1.format(v) + ' h';
    }
    // Pracovné hodiny vždy v hodinách — „dni“ by sa plietli s kalendárnymi (pracovný deň = 8 h).
    function workHours(v) {
        return v === null || v === undefined ? '—' : nf1.format(v) + ' h';
    }
    function slotColor(slot) { return slot ? 'var(--od-s' + slot + ')' : 'var(--od-other)'; }

    function periodLabel(p, grouping) {
        if (grouping === 'day') {
            var d = p.split('-');
            return d[2] + '. ' + d[1] + '.';
        }
        if (grouping === 'month') {
            var m = p.split('-');
            return m[1] + '/' + m[0].slice(2);
        }
        if (grouping === 'week') {
            return p.split('-')[1];
        }
        return p;
    }

    // Pekné zaokrúhlenie maxima osi (1, 2, 2.5, 5 × 10^n).
    function niceMax(v) {
        if (!v || v <= 0) {
            return 1;
        }
        var e = Math.pow(10, Math.floor(Math.log10(v)));
        var f = v / e;
        var n = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
        return n * e;
    }

    // ── Tooltip ────────────────────────────────────────────────────────────

    function bindTip(el, rows) {
        el.addEventListener('mouseenter', function () {
            tip.textContent = '';
            rows().forEach(function (r, i) {
                var line = h('div', { class: i === 0 ? 'od-tip__head' : 'od-tip__row' });
                if (r.color) {
                    line.appendChild(h('i', { class: 'od-sw', style: { background: r.color } }));
                }
                line.appendChild(h('span', { text: r.label }));
                if (r.value !== undefined) {
                    line.appendChild(h('b', { text: r.value }));
                }
                tip.appendChild(line);
            });
            tip.hidden = false;
        });
        el.addEventListener('mousemove', function (e) {
            var w = tip.offsetWidth;
            var x = e.clientX + 14;
            if (x + w > window.innerWidth - 8) {
                x = e.clientX - w - 14;
            }
            tip.style.left = x + 'px';
            tip.style.top = (e.clientY + 14) + 'px';
        });
        el.addEventListener('mouseleave', function () { tip.hidden = true; });
    }

    // ── Stavebné bloky ─────────────────────────────────────────────────────

    function card(title, sub, body, wide) {
        return h('article', { class: 'od-card' + (wide ? ' od-card--wide' : '') }, [
            h('header', { class: 'od-card__head' }, [
                h('h3', { text: title }),
                sub ? h('p', { class: 'ai-muted', text: sub }) : null
            ]),
            body
        ]);
    }

    function empty(text) {
        return h('p', { class: 'od-empty', text: text || 'V tomto období nie sú žiadne dáta.' });
    }

    function kpis(items) {
        return h('ul', { class: 'ai-metrics od-kpis' }, items.map(function (k) {
            return h('li', null, [h('strong', { text: k.value }), h('span', { text: k.label }), k.sub ? h('small', { text: k.sub }) : null]);
        }));
    }

    function legend(items) {
        return h('ul', { class: 'od-legend' }, items.map(function (it) {
            return h('li', null, [h('i', { class: 'od-sw', style: { background: it.color } }), it.label]);
        }));
    }

    /**
     * Stĺpcový graf v čase. keys: [{key, label, color}], value(row, key) → číslo.
     * Jedna séria = obyčajné stĺpce, viac sérií = poskladané (stacked).
     */
    function columns(series, keys, value, opts) {
        opts = opts || {};
        if (!series || !series.length) {
            return empty();
        }
        var totals = series.map(function (r) {
            return keys.reduce(function (s, k) { return s + (value(r, k.key) || 0); }, 0);
        });
        var max = niceMax(Math.max.apply(null, totals));
        if (Math.max.apply(null, totals) <= 0) {
            return empty();
        }
        var fmt = opts.format || num;

        var grid = h('div', { class: 'od-cols__grid' }, [1, 0.5, 0].map(function (f) {
            return h('div', { class: 'od-cols__gl' }, [h('span', { text: fmt(max * f) })]);
        }));

        var plot = h('div', { class: 'od-cols__plot' });
        series.forEach(function (r, i) {
            var col = h('div', { class: 'od-cols__col' });
            var stack = h('div', { class: 'od-cols__stack', style: { height: (totals[i] / max * 100) + '%' } });
            keys.forEach(function (k) {
                var v = value(r, k.key) || 0;
                if (v > 0) {
                    stack.appendChild(h('div', { class: 'od-cols__seg', style: { 'flex-grow': String(v), background: k.color } }));
                }
            });
            col.appendChild(stack);
            // Popisok má každý stĺpec — koľko sa ich ukáže, rozhodne thinAxisLabels() podľa šírky.
            col.appendChild(h('span', { class: 'od-cols__x', text: periodLabel(r.period, opts.grouping) }));
            bindTip(col, function () {
                var rows = [{ label: r.from === r.to ? r.from : r.from + ' – ' + r.to }];
                keys.forEach(function (k) {
                    var v = value(r, k.key);
                    if (keys.length === 1 || v) {
                        rows.push({ label: k.label, value: fmt(v || 0), color: k.color });
                    }
                });
                if (keys.length > 1) {
                    rows.push({ label: 'Spolu', value: fmt(totals[i]) });
                }
                return rows;
            });
            plot.appendChild(col);
        });

        return h('div', { class: 'od-chart' }, [
            keys.length > 1 ? legend(keys) : null,
            h('div', { class: 'od-cols' }, [grid, plot])
        ]);
    }

    /**
     * Ukáže len toľko popiskov osi X, koľko sa vojde bez prekrytia (každý n-tý, rovnomerne).
     * Volá sa po vložení do stránky a pri zmene šírky okna — na mobile ich je menej než na PC.
     */
    function thinAxisLabels(scope) {
        scope.querySelectorAll('.od-cols__plot').forEach(function (plot) {
            var labels = Array.prototype.slice.call(plot.querySelectorAll('.od-cols__x'));
            if (!labels.length) {
                return;
            }
            labels.forEach(function (l) { l.classList.remove('is-hidden'); });
            var widest = Math.max.apply(null, labels.map(function (l) { return l.offsetWidth; }));
            var colWidth = plot.clientWidth / labels.length;
            var step = colWidth > 0 ? Math.max(1, Math.ceil((widest + 8) / colWidth)) : 1;
            labels.forEach(function (l, i) { l.classList.toggle('is-hidden', i % step !== 0); });
        });
    }

    var resizeTimer = null;
    window.addEventListener('resize', function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () { thinAxisLabels(out); }, 150);
    });

    /** Vodorovné pruhy: rows [{label, value, text, color, sub}]. */
    function bars(rows, max) {
        if (!rows.length) {
            return empty();
        }
        max = max || Math.max.apply(null, rows.map(function (r) { return r.value || 0; })) || 1;
        return h('div', { class: 'od-bars' }, rows.map(function (r) {
            var row = h('div', { class: 'od-bars__row' }, [
                h('span', { class: 'od-bars__label', text: r.label }),
                h('span', { class: 'od-bars__track' }, [
                    h('span', { class: 'od-bars__fill', style: { width: ((r.value || 0) / max * 100) + '%', background: r.color || 'var(--od-s1)' } })
                ]),
                h('span', { class: 'od-bars__val', text: r.text })
            ]);
            if (r.tip) {
                bindTip(row, r.tip);
            }
            return row;
        }));
    }

    function table(head, rows, numericFrom) {
        if (!rows.length) {
            return empty();
        }
        var nf = numericFrom === undefined ? 1 : numericFrom;
        return h('div', { class: 'ai-table-wrap od-table' }, [
            h('table', { class: 'tableList' }, [
                h('thead', null, [h('tr', null, head.map(function (c, i) { return h('th', { class: i >= nf ? 'od-num' : null, text: c }); }))]),
                h('tbody', null, rows.map(function (r) {
                    return h('tr', null, r.map(function (c, i) {
                        var td = h('td', { class: i >= nf ? 'od-num' : null, 'data-label': head[i] });
                        if (c instanceof Node) {
                            td.appendChild(c);
                        } else {
                            td.textContent = c === null || c === undefined ? '—' : String(c);
                        }
                        return td;
                    }));
                }))
            ])
        ]);
    }

    function swatchLabel(color, text) {
        return h('span', { class: 'od-swlabel' }, [h('i', { class: 'od-sw', style: { background: color } }), text]);
    }

    // ── Panely ─────────────────────────────────────────────────────────────

    function renderOverview(d, grouping) {
        var c = d.carriers || {};
        var p = d.payments || {};
        var del = d['delivery-times'] || {};
        var ful = d['fulfillment-times'] || {};
        var pr = d['shipment-problems'] || {};
        var orders = c.total_orders || 0;
        var stage = function (key) { return (ful.stages || []).filter(function (s) { return s.stage === key; })[0] || {}; };
        var o2r = stage('order_to_ready');
        var o2c = stage('order_to_carrier');
        var dest = (del.all && del.all.to_destination) || {};
        var pick = (del.all && del.all.customer_pickup) || {};
        var ret = pr.returned || {};

        return kpis([
            { label: 'Objednávky', value: num(orders) },
            { label: 'Tržby', value: money(c.revenue, d.currency) },
            { label: 'Priemerná objednávka', value: orders && c.revenue !== null && c.revenue !== undefined ? money(c.revenue / orders, d.currency) : '—' },
            { label: 'Zrušené', value: num(c.cancelled_orders) },
            { label: 'Na dobierku', value: pct(p.cod_share) },
            { label: 'Zbalené (pracovný čas)', value: workHours(o2r.work && o2r.work.median_hours), sub: 'objednávka → pripravená · kalendárne ' + hours(o2r.median_hours) },
            { label: 'Odovzdané dopravcovi (pracovný čas)', value: workHours(o2c.work && o2c.work.median_hours), sub: 'objednávka → prevzatie · kalendárne ' + hours(o2c.median_hours) },
            { label: 'Dopravca doručil na miesto', value: hours(dest.median_hours), sub: 'medián · prevzatie → výdajné miesto / adresa' },
            { label: 'Zákazník si vyzdvihol za', value: hours(pick.median_hours), sub: pick.count ? 'medián · z ' + num(pick.count) + (pick.count === 1 ? ' zásielky' : ' zásielok') + ' na výdajnom mieste' : 'medián · od uloženia na výdajnom mieste' },
            { label: 'Vrátené zásielky', value: pct(ret.returned_share), sub: ret.returned ? num(ret.returned) + ' z ' + num(ret.shipments) : null }
        ]);
    }

    function renderRevenue(r, cur, grouping) {
        var m = function (v) { return money(v, cur); };
        var parts = [
            { key: 'goods', label: 'Tovar (po zľavách)', value: (r.goods || 0) + (r.discounts || 0), color: 'var(--od-s1)' },
            { key: 'shipping', label: 'Doprava', value: r.shipping || 0, color: 'var(--od-s2)' },
            { key: 'payment_fees', label: 'Poplatky za platbu', value: r.payment_fees || 0, color: 'var(--od-s4)' },
            { key: 'other', label: 'Iné služby', value: r.other_services || 0, color: 'var(--od-s7)' }
        ].filter(function (p) { return p.value > 0; });
        var total = parts.reduce(function (s, p) { return s + p.value; }, 0);

        var compBar = h('span', { class: 'od-stack100__bar od-stack100__bar--big' });
        parts.forEach(function (p) {
            var seg = h('span', { style: { 'flex-grow': String(p.value), background: p.color } });
            bindTip(seg, function () { return [{ label: p.label }, { label: 'Suma', value: m(p.value) }, { label: 'Podiel', value: pct(total ? p.value / total * 100 : null) }]; });
            compBar.appendChild(seg);
        });

        var fees = (r.payment_fee_breakdown || []).map(function (x) { return x.name + ': ' + m(x.amount) + ' (' + num(x.orders) + '×)'; });
        var notes = ['Zisk = tovar bez DPH − zľavy − nákupná cena v čase objednávky (prepočítaná vtedajším kurzom meny). Doprava a poplatky sa do zisku nerátajú — náklad dopravcu nepoznáme.'];
        if (r.items_at_current_price) {
            notes.push(num(r.items_at_current_price) + ' položiek zo starších objednávok je počítaných aktuálnou nákupnou cenou.');
        }
        if (r.items_without_purchase_price) {
            notes.push(num(r.items_without_purchase_price) + ' položiek nemá nákupnú cenu — zisk je pri nich nadhodnotený.');
        }

        var body = r.orders ? h('div', null, [
            kpis([
                { label: 'Tržby spolu', value: m(r.revenue), sub: num(r.orders) + ' objednávok' },
                { label: 'Tovar', value: m(r.goods), sub: r.discounts ? 'zľavy ' + m(r.discounts) : null },
                { label: 'Za dopravu', value: m(r.shipping) },
                { label: 'Poplatky za platbu', value: m(r.payment_fees), sub: fees.length ? fees.join(' · ') : null },
                { label: 'Iné služby', value: m(r.other_services) },
                { label: 'Nákupná cena tovaru', value: m(r.purchase_cost) },
                { label: 'Hrubý zisk z tovaru', value: m(r.gross_profit), sub: 'marža ' + pct(r.margin_share) },
                { label: 'Zisk na objednávku', value: m(r.profit_per_order) }
            ]),
            h('p', { class: 'od-bars__caption', text: 'Z čoho sú tržby' }),
            legend(parts),
            compBar,
            h('p', { class: 'od-note', text: notes.join(' ') })
        ]) : empty();

        var cards = [card('Tržby a zisk', null, body, true)];
        var series = r.series || [];
        if (series.some(function (s) { return s.goods_net; })) {
            cards.push(card('Zisk v čase', 'Tovar bez DPH rozdelený na nákupnú cenu a hrubý zisk', columns(series, [
                { key: 'purchase_cost', label: 'Nákupná cena', color: 'var(--od-s2)' },
                { key: 'gross_profit', label: 'Hrubý zisk', color: 'var(--od-s3)' }
            ], function (s, k) { return Math.max(0, s[k] || 0); }, { grouping: grouping, format: m }), true));
        }
        return cards;
    }

    function renderCarriers(c, cur, grouping) {
        var list = c.carriers || [];
        var keys = list.map(function (x) { return { key: x.carrier, label: x.name, color: slotColor(CARRIER_SLOT[x.carrier]) }; });

        var timeline = card('Objednávky v čase', 'Počet objednávok podľa dopravcu', columns(c.series || [], keys, function (r, k) {
            return r.carriers ? r.carriers[k] : 0;
        }, { grouping: grouping }), true);

        var shares = card('Dopravcovia', 'Podiel na objednávkach', h('div', null, [
            bars(list.map(function (x) {
                return { label: x.name, value: x.share, text: pct(x.share), color: slotColor(CARRIER_SLOT[x.carrier]) };
            }), 100),
            table(['Dopravca', 'Objednávky', 'Tržby', 'Priem. obj.', 'Dobierka'], list.map(function (x) {
                return [swatchLabel(slotColor(CARRIER_SLOT[x.carrier]), x.name), num(x.orders), money(x.revenue, cur), money(x.avg_order_value, cur), pct(x.cod_share)];
            }))
        ]));

        return [timeline, shares];
    }

    function renderPayments(p, cur) {
        var list = p.payments || [];
        var body = h('div', null, [
            bars(list.map(function (x) {
                return { label: x.name, value: x.share, text: pct(x.share), color: slotColor(PAYMENT_SLOT[x.payment]) };
            }), 100),
            table(['Platba', 'Objednávky', 'Tržby', 'Zrušené'], list.map(function (x) {
                return [swatchLabel(slotColor(PAYMENT_SLOT[x.payment]), x.name), num(x.orders), money(x.revenue, cur), num(x.cancelled_orders) + ' (' + pct(x.cancelled_share) + ')'];
            }))
        ]);

        var cards = [card('Spôsoby platby', 'Podiel na objednávkach a miera zrušenia', body)];

        var matrix = p.matrix || [];
        if (matrix.length) {
            var payKeys = list.map(function (x) { return { key: x.payment, label: x.name, color: slotColor(PAYMENT_SLOT[x.payment]) }; });
            var rows = h('div', { class: 'od-stack100' }, matrix.map(function (m) {
                var bar = h('span', { class: 'od-stack100__bar' });
                payKeys.forEach(function (k) {
                    var v = m.payments ? m.payments[k.key] : 0;
                    if (v) {
                        bar.appendChild(h('span', { style: { 'flex-grow': String(v), background: k.color } }));
                    }
                });
                var row = h('div', { class: 'od-stack100__row' }, [
                    h('span', { class: 'od-bars__label', text: m.name }),
                    bar,
                    h('span', { class: 'od-bars__val', text: num(m.orders) })
                ]);
                bindTip(row, function () {
                    var r = [{ label: m.name }];
                    payKeys.forEach(function (k) {
                        var v = m.payments ? m.payments[k.key] : 0;
                        if (v) {
                            r.push({ label: k.label, value: num(v) + ' (' + pct(v / m.orders * 100) + ')', color: k.color });
                        }
                    });
                    return r;
                });
                return row;
            }));
            cards.push(card('Dopravca × platba', 'Ako platia zákazníci pri jednotlivých dopravcoch', h('div', null, [legend(payKeys), rows])));
        }
        return cards;
    }

    function renderDelivery(del, grouping) {
        var all = del.all || {};
        var dest = all.to_destination || {};
        var pick = all.customer_pickup || {};
        var list = del.carriers || [];
        var withinBars = function (w, color) {
            w = w || {};
            return bars(['24', '48', '72', '120'].map(function (k) {
                return { label: 'do ' + k + ' h', value: w[k], text: pct(w[k]), color: color };
            }), 100);
        };
        var notes = [];
        if (del.delivered_without_data) {
            notes.push(num(del.delivered_without_data) + ' doručených bez údajov od dopravcu');
        }
        if (del.waiting_for_pickup) {
            notes.push(num(del.waiting_for_pickup) + ' práve čaká na vyzdvihnutie');
        }

        var cards = [];

        cards.push(card('Doručenie dopravcom', 'Od prevzatia u nás po uloženie na výdajnom mieste / v boxe, pri kuriérovi po doručenie na adresu (Packeta, Pošta, SPS)',
            dest.count ? h('div', null, [
                kpis([
                    { label: 'Medián', value: hours(dest.median_hours) },
                    { label: '90 % zásielok do', value: hours(dest.p90_hours) },
                    { label: 'Objednávka → v rukách zákazníka', value: hours(all.order_to_delivery && all.order_to_delivery.median_hours) }
                ]),
                withinBars(dest.within_hours, 'var(--od-s3)'),
                table(['Dopravca', 'Zásielky', 'Medián', '90 % do'], list.filter(function (x) { return x.to_destination && x.to_destination.count; }).map(function (x) {
                    return [swatchLabel(slotColor(CARRIER_SLOT[x.carrier]), x.name), num(x.to_destination.count), hours(x.to_destination.median_hours), hours(x.to_destination.p90_hours)];
                }))
            ]) : empty('Zatiaľ žiadne zásielky s údajmi od dopravcu.')));

        cards.push(card('Vyzdvihnutie zákazníkom', 'Od uloženia na výdajnom mieste / v boxe / na pošte po vyzdvihnutie' + (notes.length ? ' · ' + notes.join(' · ') : ''),
            pick.count ? h('div', null, [
                kpis([
                    { label: 'Medián', value: hours(pick.median_hours) },
                    { label: '90 % si vyzdvihne do', value: hours(pick.p90_hours) },
                    { label: 'Najdlhšie', value: hours(pick.max_hours) }
                ]),
                withinBars(pick.within_hours, 'var(--od-s5)'),
                table(['Dopravca', 'Zásielky', 'Medián', '90 % do'], list.filter(function (x) { return x.customer_pickup && x.customer_pickup.count; }).map(function (x) {
                    return [swatchLabel(slotColor(CARRIER_SLOT[x.carrier]), x.name), num(x.customer_pickup.count), hours(x.customer_pickup.median_hours), hours(x.customer_pickup.p90_hours)];
                }))
            ]) : empty('Zatiaľ žiadne zásielky vyzdvihnuté na výdajnom mieste.')));

        var series = del.series || [];
        var sv = function (r, k) { return r[k]; };
        if (series.some(function (r) { return r.to_destination_median_hours; })) {
            cards.push(card('Doručenie dopravcom v čase', 'Medián prevzatie → miesto doručenia', columns(series, [{ key: 'to_destination_median_hours', label: 'Dopravca → miesto', color: 'var(--od-s3)' }], sv, { grouping: grouping, format: hours })));
        }
        if (series.some(function (r) { return r.customer_pickup_median_hours; })) {
            cards.push(card('Vyzdvihnutie v čase', 'Medián uloženie → vyzdvihnutie zákazníkom', columns(series, [{ key: 'customer_pickup_median_hours', label: 'Vyzdvihnutie', color: 'var(--od-s5)' }], sv, { grouping: grouping, format: hours })));
        }
        return cards;
    }

    function renderFulfillment(ful, grouping) {
        var stages = ful.stages || [];
        var wh = ful.work_hours || { weekdays: 'Po–Pi', from: 8, to: 16 };
        var whText = wh.weekdays + ' ' + wh.from + ':00–' + wh.to + ':00';
        var work = function (s) { return s.work || {}; };
        var max = Math.max.apply(null, stages.map(function (s) { return work(s).median_hours || 0; }).concat([1]));

        var body = stages.some(function (s) { return s.count; }) ? h('div', null, [
            bars(stages.map(function (s) {
                return {
                    label: s.name, value: work(s).median_hours, text: workHours(work(s).median_hours), color: slotColor(STAGE_SLOT[s.stage]),
                    tip: function () {
                        return [{ label: s.name },
                            { label: 'Pracovný čas — medián', value: workHours(work(s).median_hours) },
                            { label: 'Pracovný čas — 90 % do', value: workHours(work(s).p90_hours) },
                            { label: 'Kalendárne — medián', value: hours(s.median_hours) },
                            { label: 'Objednávok', value: num(s.count) }];
                    }
                };
            }), max),
            table(['Úsek', 'Objednávky', 'Pracovný čas (medián)', 'Pracovný čas (90 % do)', 'Kalendárne (medián)'], stages.map(function (s) {
                return [swatchLabel(slotColor(STAGE_SLOT[s.stage]), s.name), num(s.count), workHours(work(s).median_hours), workHours(work(s).p90_hours), hours(s.median_hours)];
            }))
        ]) : empty();

        var cards = [card('Spracovanie objednávok', 'Čistý pracovný čas (' + whText + '), medián. Sviatky sa neodpočítavajú.', body)];

        var series = ful.series || [];
        var wm = function (r, k) { return r.work_median_hours ? r.work_median_hours[k] : null; };
        if (series.some(function (r) { return wm(r, 'order_to_ready') || wm(r, 'order_to_carrier'); })) {
            cards.push(card('Zbalenie v čase', 'Objednávka → pripravená na odoslanie, pracovný čas (medián)', columns(series, [{ key: 'order_to_ready', label: 'Objednávka → pripravená', color: slotColor(4) }], wm, { grouping: grouping, format: workHours })));
        }
        return cards;
    }

    /** Heatmapa deň × hodina. heat = {weekdays: [{name, orders, hours[24]}], by_hour[24]}. */
    function heatCard(title, heat, total, noun, emptyText, color) {
        var days = heat.weekdays || [];
        if (!total) {
            return card(title, null, empty(emptyText));
        }
        var max = 1;
        days.forEach(function (d) { d.hours.forEach(function (v) { if (v > max) { max = v; } }); });

        var grid = h('div', { class: 'od-heat' });
        grid.appendChild(h('span'));
        for (var hr = 0; hr < 24; hr++) {
            grid.appendChild(h('span', { class: 'od-heat__x', text: hr % 3 === 0 ? String(hr) : '' }));
        }
        days.forEach(function (d) {
            grid.appendChild(h('span', { class: 'od-heat__y', text: d.name.slice(0, 2) }));
            d.hours.forEach(function (v, hour) {
                var step = v ? Math.min(6, Math.ceil(v / max * 6)) : 0;
                var cell = h('span', { class: 'od-heat__c od-heat__c--' + step });
                bindTip(cell, function () {
                    return [{ label: d.name + ', ' + hour + ':00 – ' + hour + ':59' }, { label: noun, value: num(v) }];
                });
                grid.appendChild(cell);
            });
        });

        var byHour = heat.by_hour || [];
        var peak = byHour.indexOf(Math.max.apply(null, byHour));
        var peakDay = days.slice().sort(function (a, b) { return b.orders - a.orders; })[0];
        var sub = 'Najčastejšie: ' + (peakDay ? peakDay.name.toLowerCase() : '—') + ', okolo ' + peak + ':00 · spolu ' + num(total);

        var dayBars = bars(days.map(function (d) {
            return { label: d.name, value: d.orders, text: num(d.orders), color: color };
        }));

        return card(title, sub, h('div', { class: 'od-heatwrap' }, [grid, h('div', { class: 'od-heat__scale' }, [
            h('span', { text: 'menej' }),
            h('i', { class: 'od-heat__c od-heat__c--1' }), h('i', { class: 'od-heat__c od-heat__c--3' }), h('i', { class: 'od-heat__c od-heat__c--6' }),
            h('span', { text: 'viac' })
        ]), dayBars]), true);
    }

    function renderHeatmap(hm) {
        var pk = hm.pickups || {};
        return [
            heatCard('Kedy sa nakupuje', hm, hm.total_orders, 'Objednávky', null, 'var(--od-s1)'),
            heatCard('Kedy si zákazníci vyzdvihujú', pk, pk.total, 'Vyzdvihnuté', 'Zatiaľ žiadne zásielky vyzdvihnuté na výdajnom mieste / v boxe / na pošte.', 'var(--od-s5)')
        ];
    }

    /**
     * Porovnanie rýchlosti podľa platby / dopravcu. Ukazuje, že platba rýchlosť neurčuje —
     * zbalenie je rovnaké, doručenie závisí od kuriéra.
     */
    function renderSpeedBy(d) {
        var ful = d['fulfillment-times'] || {};
        var del = d['delivery-times'] || {};
        var cards = [];
        var w = function (row, k) { return row && row.work && row.work[k] ? row.work[k] : {}; };
        var find = function (list, key, val) { return (list || []).filter(function (r) { return r[key] === val; })[0] || null; };

        var pays = (ful.by_payment || []).filter(function (r) { return r.order_to_ready.count || r.order_to_carrier.count; });
        if (pays.length) {
            var maxP = Math.max.apply(null, pays.map(function (r) { return w(r, 'order_to_carrier').median_hours || 0; }).concat([1]));
            cards.push(card('Rýchlosť podľa spôsobu platby', 'Zbalenie a odovzdanie v pracovnom čase, doručenie kalendárne (mediány). Platba rýchlosť neurčuje.', h('div', null, [
                h('p', { class: 'od-bars__caption', text: 'Objednávka → odovzdaná dopravcovi (pracovný čas)' }),
                bars(pays.map(function (r) {
                    return { label: r.name, value: w(r, 'order_to_carrier').median_hours, text: workHours(w(r, 'order_to_carrier').median_hours), color: slotColor(PAYMENT_SLOT[r.payment]) };
                }), maxP),
                table(['Platba', 'Objednávky', 'Zbalené', 'Odovzdané dopravcovi', 'Dopravca → miesto', 'Objednávka → v rukách'], pays.map(function (r) {
                    var dr = find(del.by_payment, 'payment', r.payment) || {};
                    return [swatchLabel(slotColor(PAYMENT_SLOT[r.payment]), r.name), num(r.order_to_ready.count || r.order_to_carrier.count),
                        workHours(w(r, 'order_to_ready').median_hours), workHours(w(r, 'order_to_carrier').median_hours),
                        hours(dr.to_destination && dr.to_destination.median_hours), hours(dr.order_to_delivery && dr.order_to_delivery.median_hours)];
                }))
            ]), true));
        }

        var carr = (ful.carriers || []).filter(function (r) { return (r.order_to_ready && r.order_to_ready.count) || r.order_to_carrier.count; });
        if (carr.length) {
            var maxC = Math.max.apply(null, carr.map(function (r) {
                var dr = find(del.carriers, 'carrier', r.carrier);
                return (dr && dr.to_destination && dr.to_destination.median_hours) || 0;
            }).concat([1]));
            cards.push(card('Rýchlosť podľa dopravcu', 'Zbalenie a odovzdanie v pracovnom čase, doručenie a vyzdvihnutie kalendárne (mediány)', h('div', null, [
                h('p', { class: 'od-bars__caption', text: 'Dopravca → miesto doručenia (kalendárne)' }),
                bars(carr.map(function (r) {
                    var dr = find(del.carriers, 'carrier', r.carrier) || {};
                    var v = dr.to_destination && dr.to_destination.median_hours;
                    return { label: r.name, value: v, text: hours(v), color: slotColor(CARRIER_SLOT[r.carrier]) };
                }), maxC),
                table(['Dopravca', 'Objednávky', 'Zbalené', 'Odovzdané dopravcovi', 'Dopravca → miesto', 'Vyzdvihnutie'], carr.map(function (r) {
                    var dr = find(del.carriers, 'carrier', r.carrier) || {};
                    return [swatchLabel(slotColor(CARRIER_SLOT[r.carrier]), r.name), num((r.order_to_ready && r.order_to_ready.count) || r.order_to_carrier.count),
                        workHours(w(r, 'order_to_ready').median_hours), workHours(w(r, 'order_to_carrier').median_hours),
                        hours(dr.to_destination && dr.to_destination.median_hours), hours(dr.customer_pickup && dr.customer_pickup.median_hours)];
                }))
            ]), true));
        }
        return cards;
    }

    function renderPipeline(pl, cur) {
        var st = pl.statuses || [];
        var body = pl.total_orders ? h('div', null, [
            bars(st.map(function (s) {
                return {
                    label: s.name, value: s.orders, text: num(s.orders), color: 'var(--od-s1)',
                    tip: function () {
                        return [{ label: s.name }, { label: 'Objednávky', value: num(s.orders) },
                            { label: 'Najstaršia', value: s.oldest_order_date ? s.oldest_order_date + ' (' + num(s.oldest_days) + ' d)' : '—' }];
                    }
                };
            })),
            table(['Stav', 'Objednávky', 'Najstaršia (dní)'], st.filter(function (s) { return s.orders; }).map(function (s) {
                return [s.name, num(s.orders), num(s.oldest_days)];
            }))
        ]) : empty('Žiadne rozpracované objednávky.');
        return [card('Aktuálny stav', 'Rozpracované objednávky teraz — obdobie sa neuplatňuje', body)];
    }

    function renderProblems(pr, cur) {
        var ret = pr.returned || {};
        var cards = [];

        cards.push(card('Vrátené zásielky', 'Zásielky vrátené odosielateľovi v období', (ret.carriers || []).length ? h('div', null, [
            bars((ret.carriers || []).map(function (x) {
                return { label: x.name, value: x.returned_share, text: pct(x.returned_share) + ' (' + num(x.returned) + ')', color: slotColor(CARRIER_SLOT[x.carrier]) };
            })),
            table(['Dopravca', 'Zásielky', 'Vrátené', 'Dobierky vrátené', 'Hodnota dobierok'], (ret.carriers || []).map(function (x) {
                return [swatchLabel(slotColor(CARRIER_SLOT[x.carrier]), x.name), num(x.shipments), num(x.returned) + ' (' + pct(x.returned_share) + ')',
                    num(x.cod_returned) + ' (' + pct(x.cod_returned_share) + ')', money(x.cod_returned_value, cur)];
            }))
        ]) : empty()));

        var lists = [
            { key: 'stuck_at_carrier', title: 'Zaseknuté u dopravcu' },
            { key: 'not_picked_up', title: 'Čaká na prevzatie dopravcom' },
            { key: 'unpaid', title: 'Nezaplatené' }
        ];
        var counts = kpis(lists.map(function (l) {
            return { label: l.title, value: num(pr[l.key] ? pr[l.key].count : 0) };
        }));
        var tables = lists.filter(function (l) { return pr[l.key] && pr[l.key].count; }).map(function (l) {
            var items = pr[l.key].items || [];
            return h('div', { class: 'od-sublist' }, [
                h('h4', { text: l.title + ' (' + num(pr[l.key].count) + ')' }),
                table(['Objednávka', 'Dátum', 'Dopravca', 'Stav u dopravcu', 'Suma', 'Dní'], items.map(function (it) {
                    return [it.order_number || ('#' + it.order_id), (it.order_date || '').slice(0, 10), it.carrier_name || it.carrier || '—',
                        it.carrier_status || '—', money(it.price_sum, it.currency || cur), num(it.days)];
                }), 4)
            ]);
        });
        cards.push(card('Problémové objednávky', 'Aktuálny stav — obdobie sa neuplatňuje', h('div', null, [counts].concat(tables.length ? tables : [empty('Žiadne problémové objednávky.')])), tables.length > 0));
        return cards;
    }

    function renderDistributor(d, grouping) {
        var mixed = (d.currencies || []).length > 1;
        var sec = h('section', { class: 'od-dist' }, [
            h('h2', { class: 'od-dist__title' }, [d.name || 'Všetci distribútori', d.currency ? h('span', { class: 'ai-muted', text: ' · ' + d.currency }) : null, pdfButton(d)]),
            mixed ? h('p', { class: 'od-note', text: 'Počty, podiely a časy sú spolu za všetkých vybraných. Peniaze sa medzi menami (' + d.currencies.join(', ') + ') sčítať nedajú — tržby a zisk sú nižšie zvlášť pre každú menu.' }) : null,
            renderOverview(d, grouping)
        ]);

        var grid = h('div', { class: 'od-grid' });
        var add = function (cards) { cards.forEach(function (c) { grid.appendChild(c); }); };
        if (d.revenue && !mixed) { add(renderRevenue(d.revenue, d.currency, grouping)); }
        if (d.carriers) { add(renderCarriers(d.carriers, d.currency, grouping)); }
        if (d.payments) { add(renderPayments(d.payments, d.currency)); }
        add(renderPipeline(d['orders-pipeline'] || {}, d.currency));
        if (d['fulfillment-times']) { add(renderFulfillment(d['fulfillment-times'], grouping)); }
        if (d['delivery-times']) { add(renderDelivery(d['delivery-times'], grouping)); }
        add(renderSpeedBy(d));
        if (d['orders-heatmap']) { add(renderHeatmap(d['orders-heatmap'])); }
        if (d['shipment-problems']) { add(renderProblems(d['shipment-problems'], d.currency)); }
        sec.appendChild(grid);

        // Rôzne meny: tržby a zisk zvlášť za každú menu (by_currency z API).
        if (mixed && d.revenue) {
            (d.revenue.by_currency || []).forEach(function (r) {
                var names = (r.distributor_names || []).filter(Boolean).join(' + ');
                var g = h('div', { class: 'od-grid' });
                renderRevenue(r, r.currency, grouping).forEach(function (c) { g.appendChild(c); });
                sec.appendChild(h('h3', { class: 'od-dist__cur', text: 'Tržby a zisk v ' + r.currency + (names ? ' · ' + names : '') }));
                sec.appendChild(g);
            });
        }
        return sec;
    }

    // ── PDF ────────────────────────────────────────────────────────────────

    // PDF so všetkými panelmi za zaškrtnutých distribútorov (GET …/dashboard/report-pdf) — rovnaký filter ako na stránke.
    function pdfButton() {
        var btn = h('button', { type: 'button', class: 'button od-dist__pdf', text: 'Stiahnuť PDF' });
        btn.addEventListener('click', function () {
            var params = new URLSearchParams();
            form.querySelectorAll('input[name="distributor_ids[]"]:checked').forEach(function (c) {
                params.append('distributor_ids[]', c.value);
            });
            ['date_from', 'date_to', 'grouping', 'stuck_days', 'unpaid_days'].forEach(function (n) {
                if (form.elements[n] && form.elements[n].value) {
                    params.append(n, form.elements[n].value);
                }
            });
            btn.disabled = true;
            btn.textContent = 'Pripravujem PDF…';
            var url = root.dataset.apiBase + 'report-pdf?' + params.toString();
            var get = function (retry) {
                return getToken(retry).then(function (t) {
                    return fetch(url, { headers: { Authorization: 'Bearer ' + (t || '') } });
                }).then(function (r) {
                    return r.status === 401 && !retry ? get(true) : r;
                });
            };
            get(false).then(function (r) {
                if (!r.ok) {
                    return r.json().catch(function () { return {}; }).then(function (j) {
                        throw new Error(j.error || ('HTTP ' + r.status));
                    });
                }
                var m = /filename="?([^";]+)"?/.exec(r.headers.get('Content-Disposition') || '');
                return r.blob().then(function (blob) {
                    var a = h('a', { href: URL.createObjectURL(blob), download: m ? m[1] : 'dashboard.pdf' });
                    document.body.appendChild(a);
                    a.click();
                    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
                });
            }).catch(function (e) {
                status.textContent = 'PDF sa nepodarilo vytvoriť: ' + e.message;
            }).then(function () {
                btn.disabled = false;
                btn.textContent = 'Stiahnuť PDF';
            });
        });
        return btn;
    }

    // ── Načítanie ──────────────────────────────────────────────────────────

    function getToken(fresh) {
        if (token && !fresh) {
            return Promise.resolve(token);
        }
        return fetch(root.dataset.tokenUrl, { credentials: 'same-origin' })
            .then(function (r) { return r.ok ? r.json() : {}; })
            .then(function (j) { token = j.token || null; return token; });
    }

    function buildUrl(panel) {
        var params = new URLSearchParams();
        if (panel !== 'orders-pipeline') {
            ['date_from', 'date_to'].forEach(function (n) {
                if (form.elements[n].value) {
                    params.append(n, form.elements[n].value);
                }
            });
            if (panel !== 'orders-heatmap') {
                params.append('grouping', form.elements.grouping.value);
            }
        }
        if (panel === 'shipment-problems') {
            ['stuck_days', 'unpaid_days'].forEach(function (n) {
                if (form.elements[n].value) {
                    params.append(n, form.elements[n].value);
                }
            });
        }
        form.querySelectorAll('input[name="distributor_ids[]"]:checked').forEach(function (c) {
            params.append('distributor_ids[]', c.value);
        });
        params.append('combine', '1'); // zaškrtnutí distribútori spolu (nič = všetci)
        var qs = params.toString();
        return root.dataset.apiBase + panel + (qs ? '?' + qs : '');
    }

    function fetchPanel(panel, retry) {
        var url = buildUrl(panel);
        return getToken(retry).then(function (t) {
            return fetch(url, { headers: { Accept: 'application/json', Authorization: 'Bearer ' + (t || '') } });
        }).then(function (r) {
            if (r.status === 401 && !retry) {
                return fetchPanel(panel, true); // vypršaný token — vypýtame nový a skúsime raz znova
            }
            return r.text().then(function (body) {
                var json = null;
                try { json = JSON.parse(body); } catch (e) { /* nie je JSON */ }
                return { panel: panel, url: url, status: r.status, json: json, body: body };
            });
        });
    }

    function load() {
        saveFilter();
        var grouping = form.elements.grouping.value;
        status.textContent = 'Načítavam…';
        out.classList.add('is-loading');
        var started = Date.now();

        getToken(false).then(function () {
            return Promise.all(PANELS.map(function (p) { return fetchPanel(p, false); }));
        }).then(function (results) {
            var byId = {};
            var order = [];
            var errors = [];
            raw.textContent = results.map(function (res) {
                return 'GET ' + decodeURIComponent(res.url) + '  →  HTTP ' + res.status + '\n' +
                    (res.json ? JSON.stringify(res.json, null, 2) : res.body);
            }).join('\n\n');

            results.forEach(function (res) {
                if (res.status !== 200 || !res.json) {
                    errors.push(res.panel + ': HTTP ' + res.status + (res.json && res.json.error ? ' — ' + res.json.error : ''));
                    return;
                }
                (res.json.distributors || []).forEach(function (d) {
                    if (!byId[d.distributor_id]) {
                        byId[d.distributor_id] = { id: d.distributor_id, name: d.distributor_name, currency: d.currency };
                        order.push(d.distributor_id);
                    }
                    var t = byId[d.distributor_id];
                    t.name = t.name || d.distributor_name;
                    t.currency = t.currency || d.currency;
                    t.currencies = t.currencies || d.currencies;
                    t[res.panel] = d;
                });
            });

            out.textContent = '';
            if (errors.length) {
                out.appendChild(h('div', { class: 'ai-notice ai-notice--err' }, [h('strong', { text: 'Niektoré panely sa nenačítali: ' }), errors.join(' · ')]));
            }
            // Distribútori s objednávkami v období prví.
            order.sort(function (a, b) {
                var oa = byId[a].carriers ? byId[a].carriers.total_orders : 0;
                var ob = byId[b].carriers ? byId[b].carriers.total_orders : 0;
                return (ob > 0) - (oa > 0) || a - b;
            });
            if (!order.length) {
                out.appendChild(empty('V zvolenom období nemá žiadny distribútor objednávky.'));
            }
            // Nič nezaškrtnuté = všetci distribútori spolu.
            if (!form.querySelector('input[name="distributor_ids[]"]:checked')) {
                order.forEach(function (id) { byId[id].name = 'Všetci distribútori'; });
            }
            order.forEach(function (id) { out.appendChild(renderDistributor(byId[id], grouping)); });
            thinAxisLabels(out);
            status.textContent = 'Načítané za ' + (Date.now() - started) + ' ms';
        }).catch(function (e) {
            status.textContent = 'Chyba: ' + e.message;
        }).then(function () {
            out.classList.remove('is-loading');
        });
    }

    // ── Filter ─────────────────────────────────────────────────────────────

    function iso(d) {
        var m = String(d.getMonth() + 1).padStart(2, '0');
        var day = String(d.getDate()).padStart(2, '0');
        return d.getFullYear() + '-' + m + '-' + day;
    }

    function applyPreset(p) {
        var today = new Date();
        var from = new Date(today);
        var grouping = 'day';
        if (p === 'month') {
            from = new Date(today.getFullYear(), today.getMonth(), 1);
        } else if (p === 'year') {
            from = new Date(today.getFullYear(), 0, 1);
            grouping = 'month';
        } else {
            var days = parseInt(p, 10);
            from.setDate(today.getDate() - (days - 1));
            grouping = days > 31 ? 'week' : 'day';
        }
        form.elements.date_from.value = iso(from);
        form.elements.date_to.value = iso(today);
        form.elements.grouping.value = grouping;
    }

    // ── Zapamätanie filtra (len v tomto prehliadači) ──────────────────────
    // Pri rýchlej voľbe („30 dní“) sa ukladá voľba, nie dátumy — obdobie sa tak
    // pri ďalšej návšteve posunie k dnešku. Vlastné dátumy sa ukladajú tak, ako sú.

    var STORE_KEY = 'orders-dashboard-filter';

    function activePreset() {
        var b = form.querySelector('[data-preset].is-active');
        return b ? b.dataset.preset : null;
    }

    function saveFilter() {
        var state = {
            preset: activePreset(),
            date_from: form.elements.date_from.value,
            date_to: form.elements.date_to.value,
            grouping: form.elements.grouping.value,
            distributor_ids: Array.prototype.map.call(form.querySelectorAll('input[name="distributor_ids[]"]:checked'), function (c) { return c.value; }),
            stuck_days: form.elements.stuck_days.value,
            unpaid_days: form.elements.unpaid_days.value
        };
        try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* súkromné okno */ }
    }

    function restoreFilter() {
        var state = null;
        try { state = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { state = null; }
        if (!state) {
            return;
        }
        var presetBtn = state.preset ? form.querySelector('[data-preset="' + state.preset + '"]') : null;
        form.querySelectorAll('[data-preset]').forEach(function (x) { x.classList.toggle('is-active', x === presetBtn); });
        if (presetBtn) {
            applyPreset(state.preset);
        } else if (state.date_from && state.date_to) {
            form.elements.date_from.value = state.date_from;
            form.elements.date_to.value = state.date_to;
        }
        if (state.grouping) {
            form.elements.grouping.value = state.grouping;
        }
        var ids = state.distributor_ids || [];
        form.querySelectorAll('input[name="distributor_ids[]"]').forEach(function (c) { c.checked = ids.indexOf(c.value) !== -1; });
        form.elements.stuck_days.value = state.stuck_days || '';
        form.elements.unpaid_days.value = state.unpaid_days || '';
    }

    form.querySelectorAll('[data-preset]').forEach(function (b) {
        b.addEventListener('click', function () {
            form.querySelectorAll('[data-preset]').forEach(function (x) { x.classList.toggle('is-active', x === b); });
            applyPreset(b.dataset.preset);
            load();
        });
    });
    ['date_from', 'date_to'].forEach(function (n) {
        form.elements[n].addEventListener('change', function () {
            form.querySelectorAll('[data-preset]').forEach(function (x) { x.classList.remove('is-active'); });
        });
    });
    form.querySelectorAll('input[name="distributor_ids[]"], select[name="grouping"]').forEach(function (el) {
        el.addEventListener('change', load);
    });
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        load();
    });

    restoreFilter();
    load();
})();
