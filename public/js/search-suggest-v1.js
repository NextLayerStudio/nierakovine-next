/**
 * Živé našepkávanie pri vyhľadávacej ikonke v hlavičke (content režim, modul Search).
 *
 * Progressive enhancement: bez JS ostáva ikonka odkaz na /hladat a pole je klasický
 * GET formulár. S JS sa klik na ikonku rozbalí panel s poľom, ktoré počas písania
 * (debounced) volá /api/hladat a zobrazuje zoskupené návrhy. Enter/submit → /hladat?q=.
 *
 * Aktivuje sa len ak je na stránke #headerSearchArea.hdrSearch (t.j. HEADER_SEARCH_TARGET=content).
 */
(function () {
    'use strict';

    var API_FALLBACK = '/api/hladat';
    var MIN_CHARS = 2;
    var DEBOUNCE_MS = 180;

    function init() {
        var root = document.querySelector('#headerSearchArea.hdrSearch');
        if (!root) {
            return;
        }

        // Lokalizovanou cestou stojí a padá jazyk výsledkov — controller filtruje index
        // podľa `$request->getLocale()`, ktorý sa berie práve z cesty.
        var API = root.getAttribute('data-suggest-url') || API_FALLBACK;

        var toggle = root.querySelector('.hdrSearch__toggle');
        var panel = root.querySelector('.hdrSearch__panel');
        var form = root.querySelector('.hdrSearch__form');
        var input = root.querySelector('.hdrSearch__input');
        var results = root.querySelector('.hdrSearch__results');
        if (!toggle || !panel || !form || !input || !results) {
            return;
        }

        var debounceTimer = null;
        var abortCtrl = null;
        var activeIndex = -1;
        var reqSeq = 0;

        function setLoading(on) {
            root.classList.toggle('is-loading', on);
        }

        // Zruší prebiehajúci request a znevalidní jeho odpoveď (aby neprepísala novšiu).
        function cancel() {
            if (abortCtrl) {
                abortCtrl.abort();
                abortCtrl = null;
            }
            reqSeq++;
            setLoading(false);
        }

        function isOpen() {
            return !panel.hidden;
        }

        function open() {
            panel.hidden = false;
            root.classList.add('is-open');
            toggle.setAttribute('aria-expanded', 'true');
            input.focus();
            if (input.value.trim().length >= MIN_CHARS) {
                query(input.value.trim());
            }
        }

        function close() {
            cancel();
            panel.hidden = true;
            root.classList.remove('is-open');
            toggle.setAttribute('aria-expanded', 'false');
            results.hidden = true;
            activeIndex = -1;
        }

        toggle.addEventListener('click', function (e) {
            e.preventDefault();
            if (isOpen()) {
                close();
            } else {
                open();
            }
        });

        var closeBtn = root.querySelector('.hdrSearch__close');
        if (closeBtn) {
            closeBtn.addEventListener('click', function () {
                close();
                toggle.focus();
            });
        }

        document.addEventListener('click', function (e) {
            if (isOpen() && !root.contains(e.target)) {
                close();
            }
        });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && isOpen()) {
                close();
                toggle.focus();
            }
        });

        input.addEventListener('input', function () {
            var q = input.value.trim();
            if (debounceTimer) {
                clearTimeout(debounceTimer);
            }
            if (q.length < MIN_CHARS) {
                cancel();
                renderHint();
                return;
            }
            debounceTimer = setTimeout(function () {
                query(q);
            }, DEBOUNCE_MS);
        });

        input.addEventListener('keydown', function (e) {
            var items = results.hidden ? [] : results.querySelectorAll('.hdrSearch__item, .hdrSearch__all');
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                if (!items.length) {
                    return;
                }
                e.preventDefault();
                activeIndex += (e.key === 'ArrowDown' ? 1 : -1);
                if (activeIndex < 0) {
                    activeIndex = items.length - 1;
                }
                if (activeIndex >= items.length) {
                    activeIndex = 0;
                }
                for (var i = 0; i < items.length; i++) {
                    items[i].classList.toggle('is-active', i === activeIndex);
                }
                items[activeIndex].scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter') {
                if (activeIndex >= 0 && items[activeIndex]) {
                    e.preventDefault();
                    window.location.href = items[activeIndex].getAttribute('href');
                }
                // inak necháme formulár submitnúť → /hladat?q=
            }
        });

        function query(q) {
            if (abortCtrl) {
                abortCtrl.abort();
            }
            var myId = ++reqSeq;
            abortCtrl = ('AbortController' in window) ? new AbortController() : null;
            setLoading(true);
            // Prvé hľadanie (panel ešte prázdny) → hláška; ďalšie držia predošlé výsledky
            // (stlmené cez .is-loading) nech to neblika pri každom údere klávesy.
            if (results.hidden || !results.innerHTML) {
                results.innerHTML = '<p class="hdrSearch__msg">' + t('Hľadám…') + '</p>';
                results.hidden = false;
            }
            fetch(API + '?q=' + encodeURIComponent(q), {
                headers: { 'X-Requested-With': 'XMLHttpRequest' },
                signal: abortCtrl ? abortCtrl.signal : undefined
            })
                .then(function (r) { return r.ok ? r.json() : null; })
                .then(function (data) {
                    if (myId !== reqSeq) { return; } // dorazila zastaraná odpoveď — zahoď
                    setLoading(false);
                    render(data, q);
                })
                .catch(function () {
                    if (myId !== reqSeq) { return; } // abort / sieť pri neaktuálnom requeste
                    setLoading(false);
                });
        }

        function renderHint() {
            results.innerHTML = '<p class="hdrSearch__msg">' + t('Zadajte aspoň 2 znaky.') + '</p>';
            results.hidden = false;
            activeIndex = -1;
        }

        function render(data, q) {
            activeIndex = -1;
            var groups = (data && data.groups) || [];
            if (!groups.length) {
                results.innerHTML = '<p class="hdrSearch__msg">' + t('Nenašli sa žiadne výsledky.') + '</p>';
                results.hidden = false;
                return;
            }
            var html = '';
            for (var g = 0; g < groups.length; g++) {
                var grp = groups[g];
                html += '<div class="hdrSearch__group"><div class="hdrSearch__groupTitle">' + esc(grp.label) + '</div>';
                var items = grp.items || [];
                for (var i = 0; i < items.length; i++) {
                    var it = items[i];
                    html += '<a class="hdrSearch__item" href="' + esc(it.url) + '">' +
                        '<span class="hdrSearch__itemTitle">' + esc(it.title) + '</span>' +
                        (it.snippet ? '<span class="hdrSearch__itemSnippet">' + esc(it.snippet) + '</span>' : '') +
                        '</a>';
                }
                html += '</div>';
            }
            var allUrl = (data && data.resultsUrl) || (form.getAttribute('action') + '?q=' + encodeURIComponent(q));
            html += '<a class="hdrSearch__all" href="' + esc(allUrl) + '">' + t('Zobraziť všetky výsledky') + '</a>';
            results.innerHTML = html;
            results.hidden = false;
        }

        // Hlášky panela píše šablóna do `data-msg-*` (prehnané cez `trans` v doméne `pages`),
        // lebo tento obsah kreslí JS a inak by sa nikdy nepreložil. Fallback = SK originál.
        var MSG = {
            'Hľadám…': root.getAttribute('data-msg-searching'),
            'Zadajte aspoň 2 znaky.': root.getAttribute('data-msg-minchars'),
            'Nenašli sa žiadne výsledky.': root.getAttribute('data-msg-empty'),
            'Zobraziť všetky výsledky': root.getAttribute('data-msg-all')
        };

        function t(sk) {
            return MSG[sk] || sk;
        }

        function esc(s) {
            return String(s == null ? '' : s)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
