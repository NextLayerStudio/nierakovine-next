/**
 * AdminRte — zdieľaný malý HTML (rich-text) editor pre admin formuláre.
 *
 * Progresívne vylepší ľubovoľný <textarea class="js-rte"> na WYSIWYG editor:
 *   - toolbar (tučné, kurzíva, podčiarknuté, zoznamy, odkaz, zdrojový kód)
 *   - contenteditable telo; pôvodný <textarea> ostáva ako úložisko + zdrojový režim
 *   - obsah sa priebežne synchronizuje späť do <textarea>, takže formulár odošle HTML
 *
 * Pôvod: vytiahnuté z modulu skola-onkologie (so-rte) do _shared, aby ho mohli
 * používať všetky moduly. Auto-init na DOMContentLoaded; pre dynamicky vložené
 * formuláre zavolaj AdminRte.init(container).
 */
window.AdminRte = (function () {
    'use strict';

    var tools = [
        { cmd: 'bold',                label: '<b>B</b>',  title: 'Tučné (Ctrl+B)' },
        { cmd: 'italic',              label: '<i>I</i>',  title: 'Kurzíva (Ctrl+I)' },
        { cmd: 'underline',           label: '<u>U</u>',  title: 'Podčiarknuté (Ctrl+U)' },
        { cmd: 'insertUnorderedList', label: '&bull;=',   title: 'Odrážkový zoznam' },
        { cmd: 'insertOrderedList',   label: '1=',        title: 'Číslovaný zoznam' },
        { cmd: 'removeFormat',        label: '&#x2715;',  title: 'Odstrániť formátovanie' },
    ];

    var svgLink   = '<svg viewBox="0 0 16 16" fill="none" width="13" height="13"><path d="M6.5 9.5a3.5 3.5 0 0 0 4.95 0l2-2a3.5 3.5 0 0 0-4.95-4.95l-1 1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M9.5 6.5a3.5 3.5 0 0 0-4.95 0l-2 2a3.5 3.5 0 0 0 4.95 4.95l1-1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
    var svgUnlink = '<svg viewBox="0 0 16 16" fill="none" width="13" height="13"><path d="M6.5 9.5a3.5 3.5 0 0 0 4.95 0l2-2a3.5 3.5 0 0 0-4.95-4.95l-1 1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="3 2"/><path d="M9.5 6.5a3.5 3.5 0 0 0-4.95 0l-2 2a3.5 3.5 0 0 0 4.95 4.95l1-1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="3 2"/><line x1="3" y1="3" x2="13" y2="13" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';

    function enhance(textarea) {
        if (!textarea || textarea.dataset.rteReady) return;
        textarea.dataset.rteReady = '1';

        var wrap = document.createElement('div');
        wrap.className = 'rte';

        var btns = tools.map(function (t) {
            return '<button type="button" class="rte__btn" data-cmd="' + t.cmd + '" title="' + t.title + '">' + t.label + '</button>';
        }).join('');

        wrap.innerHTML =
            '<div class="rte__toolbar">' + btns +
                '<span class="rte__sep"></span>' +
                '<button type="button" class="rte__btn rte__btn--link" title="Vložiť / upraviť odkaz">' + svgLink + '</button>' +
                '<button type="button" class="rte__btn rte__btn--unlink" title="Odstrániť odkaz">' + svgUnlink + '</button>' +
                '<span class="rte__sep"></span>' +
                '<button type="button" class="rte__btn rte__btn--source" title="Zdrojový kód HTML">&lt;/&gt;</button>' +
            '</div>' +
            '<div class="rte__link-bar" hidden>' +
                '<input type="text" class="rte__link-input" placeholder="https://">' +
                '<button type="button" class="rte__btn rte__link-confirm">OK</button>' +
                '<button type="button" class="rte__btn rte__link-cancel">✕</button>' +
            '</div>' +
            '<div class="rte__body" contenteditable="true"></div>';

        // Vlož wrapper pred textarea a presuň textarea dovnútra ako zdroj/úložisko.
        textarea.parentNode.insertBefore(wrap, textarea);
        wrap.appendChild(textarea);
        textarea.classList.add('rte__source');
        textarea.classList.remove('js-rte');

        var body      = wrap.querySelector('.rte__body');
        var linkBar   = wrap.querySelector('.rte__link-bar');
        var linkInput = wrap.querySelector('.rte__link-input');
        var savedRange = null;

        // Prehliadač v contenteditable oddeľuje odstavce `<div>`-mi, kým obsah webu je
        // všade `<p>` (štýly odsekov platia len pre ne). Nastavenie je na dokument, nie
        // na inštanciu; volá sa pri každom widgete, lebo lacnejšie je to zopakovať než
        // strážiť, ktorý beží prvý. Staršie prehliadače vlastnosť nepoznajú — ticho ju
        // odmietnu a obsah opraví serverová normalizácia.
        try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}

        body.innerHTML = textarea.value || '';

        function syncToTextarea() {
            if (!wrap.classList.contains('rte--source')) {
                textarea.value = body.innerHTML;
            }
        }

        // ── Formátovacie tlačidlá ─────────────────────────────────────────────
        wrap.querySelectorAll('.rte__btn[data-cmd]').forEach(function (btn) {
            btn.addEventListener('mousedown', function (e) {
                e.preventDefault();
                document.execCommand(btn.dataset.cmd, false, null);
                body.focus();
                syncToTextarea();
            });
        });

        // ── Odkazy ────────────────────────────────────────────────────────────
        function saveSelection() {
            var sel = window.getSelection();
            if (sel && sel.rangeCount > 0) savedRange = sel.getRangeAt(0).cloneRange();
        }
        function restoreSelection() {
            if (!savedRange) return;
            var sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(savedRange);
        }
        function getSelectedAnchor() {
            var sel = window.getSelection();
            if (!sel || !sel.rangeCount) return null;
            var node = sel.getRangeAt(0).commonAncestorContainer;
            if (node.nodeType === 3) node = node.parentNode;
            return node ? node.closest('a') : null;
        }

        wrap.querySelector('.rte__btn--link').addEventListener('mousedown', function (e) {
            e.preventDefault();
            saveSelection();
            var anchor = getSelectedAnchor();
            linkInput.value = anchor ? anchor.href : '';
            linkBar.removeAttribute('hidden');
            linkInput.focus();
            linkInput.select();
        });

        wrap.querySelector('.rte__btn--unlink').addEventListener('mousedown', function (e) {
            e.preventDefault();
            document.execCommand('unlink');
            body.focus();
            syncToTextarea();
        });

        wrap.querySelector('.rte__link-confirm').addEventListener('click', function () {
            var url = linkInput.value.trim();
            if (url) {
                if (!/^https?:\/\//i.test(url) && !url.startsWith('mailto:')) url = 'https://' + url;
                restoreSelection();
                document.execCommand('createLink', false, url);
                body.querySelectorAll('a[href]').forEach(function (a) {
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                });
            }
            linkBar.setAttribute('hidden', '');
            body.focus();
            syncToTextarea();
        });

        wrap.querySelector('.rte__link-cancel').addEventListener('click', function () {
            linkBar.setAttribute('hidden', '');
            body.focus();
        });

        linkInput.addEventListener('keydown', function (e) {
            if (e.key === 'Enter')  { e.preventDefault(); wrap.querySelector('.rte__link-confirm').click(); }
            if (e.key === 'Escape') { e.preventDefault(); wrap.querySelector('.rte__link-cancel').click(); }
        });

        // ── Prepínač zdrojového kódu ──────────────────────────────────────────
        var sourceBtn = wrap.querySelector('.rte__btn--source');
        sourceBtn.addEventListener('click', function () {
            var isSource = wrap.classList.contains('rte--source');
            if (isSource) {
                body.innerHTML = textarea.value;
                wrap.classList.remove('rte--source');
                sourceBtn.classList.remove('rte__btn--active');
                body.focus();
            } else {
                textarea.value = body.innerHTML;
                wrap.classList.add('rte--source');
                sourceBtn.classList.add('rte__btn--active');
                textarea.focus();
            }
        });

        // ── Sync ──────────────────────────────────────────────────────────────
        body.addEventListener('input', syncToTextarea);
        body.addEventListener('keyup', syncToTextarea);
        // V zdrojovom režime píše používateľ priamo do textarea (value sa updatuje natívne).
    }

    function init(root) {
        (root || document).querySelectorAll('textarea.js-rte').forEach(enhance);
    }

    document.addEventListener('DOMContentLoaded', function () { init(document); });

    return { init: init, enhance: enhance };
})();
