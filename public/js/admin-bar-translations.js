/**
 * Karta „Preklady" v paneli administrátora na verejnej stránke.
 *
 * Zoznam reťazcov prichádza zo servera — sú to presne tie, ktoré pri renderi tejto
 * stránky chýbali v katalógu. Stránka ich má často desiatky, takže ich karta zámerne
 * NEVYPISUJE: vypísaný zoznam je neprehľadný a od textu na stránke odtrhnutý. Karta
 * ukáže len súhrn a prepínač zvýraznenia; samotný preklad sa rieši kliknutím na
 * zvýraznený text priamo v stránke, kde je vidno kontext.
 */
(function () {
    'use strict';

    if (!window.scAdminBar) { return; }

    var MARK_CLASS = 'sc-admin-bar-mark';    // spoločná trieda všetkých značiek
    var MISS_CLASS = 'sc-admin-bar-miss';    // bez prekladu
    var LIVE_CLASS = 'sc-admin-bar-live';    // preložené a publikované
    var DONE_CLASS = 'sc-admin-bar-done';    // uložené, čaká na publikovanie
    var BLOCK_CLASS = 'sc-admin-bar-block';  // značka okolo celého bloku obsahu
    var HILITE_STYLE_ID = 'sc-admin-bar-hilite';

    /** Prvky, pri ktorých musí byť značka blokom, inak by sa rozsypalo rozloženie. */
    var BLOCK_TAGS = /^(P|DIV|UL|OL|LI|DL|TABLE|BLOCKQUOTE|FIGURE|SECTION|H[1-6])$/;

    var highlighting = false;
    var includeTranslated = false;   // zvýrazňovať aj to, čo preklad už má
    var needles = [];       // texty zdrojov bez značiek; index zodpovedá `items`
    var items = [];
    var urls = {};
    var locale = '';
    var observer = null;
    var bar = null;
    var onCountChange = null;
    var sectionData = null;

    window.scAdminBar.register('translations', function (box, section, api) {
        var data = section.data || {};

        bar = api;
        sectionData = data;
        items = data.items || [];
        urls = data.urls || {};

        // Uložené, ale nepublikované preklady hlási server (`pending`) — oranžové sú tak aj
        // po obnovení stránky. Renderer beží pri každom prekreslení panela nad tými istými
        // objektmi, preto sa `saved` len dopĺňa a stav z tohto sedenia sa neprepíše.
        items.forEach(function (item) {
            if (item.pending) { item.saved = true; }
        });
        locale = data.locale || '';

        var el = api.el;

        var summary = el('p', { style: 'margin:0 0 0.625rem; font-size:0.8125rem;' }, '');
        box.appendChild(summary);

        var actions = el('div', { style: 'display:flex; gap:0.375rem; flex-wrap:wrap; align-items:center;' });
        box.appendChild(actions);

        var status = el('div', { class: 'msg', style: 'padding:0.5rem 0 0;' }, '');
        box.appendChild(status);

        // Legenda farieb značiek — napevno, rovnaké farby ako značky v stránke (injectStyle).
        var legend = el('div', { style: 'display:flex; flex-direction:column; gap:0.25rem; margin-top:0.625rem; font-size:0.75rem; color:#374151;' });
        [
            ['#fef08a', '#ca8a04', 'nemá preklad'],
            ['#dbeafe', '#2563eb', 'preložené a publikované'],
            ['#fed7aa', '#ea580c', 'uložené, čaká na publikovanie']
        ].forEach(function (row) {
            var line = el('div', { style: 'display:flex; align-items:center; gap:0.5rem;' });
            line.appendChild(el('span', {
                'aria-hidden': 'true',
                style: 'flex:none; width:1.5rem; height:0.875rem; border-radius:0.1875rem; background:' + row[0] + '; outline:0.125rem dashed ' + row[1] + '; outline-offset:-0.125rem;'
            }));
            line.appendChild(el('span', {}, row[2]));
            legend.appendChild(line);
        });
        box.appendChild(legend);

        // Zvýraznenie sú dve oká v hlavičke sekcie, farebne ako značky v stránke:
        // žlté = len nepreložené, modré = všetko preložiteľné (žlté bez prekladu, modré
        // s prekladom). Naraz svieti najviac jedno — „všetko“ nepreložené už obsahuje.
        // Predvolené je žlté: preložených reťazcov je na hotovej stránke drvivá väčšina
        // a zapnuté natrvalo by z nej spravili farebnú plachtu, v ktorej sa chýbajúce stratia.
        var setMode = function (withTranslated) {
            var same = highlighting && includeTranslated === withTranslated;

            if (highlighting) { clearHighlight(); }

            if (same) {
                highlighting = false;
                say('');
                return;
            }

            highlighting = true;
            includeTranslated = withTranslated;
            applyHighlight();
            say('');
        };

        api.eye(box, {
            tone: 'miss',
            isOn: function () { return highlighting && !includeTranslated; },
            toggle: function () { setMode(false); },
            onTitle: 'Zvýrazniť nepreložené texty',
            offTitle: 'Zrušiť zvýraznenie nepreložených'
        });

        api.eye(box, {
            tone: 'all',
            isOn: function () { return highlighting && includeTranslated; },
            toggle: function () { setMode(true); },
            onTitle: 'Zvýrazniť všetky texty — aj preložené (modré)',
            offTitle: 'Zrušiť zvýraznenie všetkých textov'
        });

        var publish = el('button', { type: 'button', class: 'act' }, 'Publikovať a obnoviť');
        publish.addEventListener('click', function () {
            publish.disabled = true;
            say('Publikujem katalógy…');
            api.post(urls.publish, {}).then(function () {
                location.reload();
            }).catch(function (e) {
                publish.disabled = false;
                say(e.message, true);
            });
        });
        actions.appendChild(publish);

        actions.appendChild(el('a', {
            href: urls.list,
            target: '_blank',
            rel: 'noopener',
            style: 'font-size:0.75rem;'
        }, 'Všetky preklady'));

        onCountChange = updateSummary;
        updateSummary();

        function updateSummary() {
            // Chýbajúci je ten, čo nemá preklad ani v katalógu, ani uložený v tomto sedení.
            // Zmazaný preklad (čaká na publikovanie) sa počíta tiež — po publikovaní chýba.
            var left = items.filter(function (i) { return (i.missing !== false || i.saved) && !i.target; }).length;
            var waiting = items.filter(function (i) { return i.saved; }).length;

            // Číslo na tlačidle panela hlási, koľko vecí na stránke ešte čaká.
            sectionData.badge = left;
            api.refreshBadge();

            var text = left === 0
                ? 'Všetkých ' + items.length + ' reťazcov na tejto stránke má preklad.'
                : left + ' z ' + items.length + ' reťazcov na tejto stránke nemá preklad.';

            if (waiting > 0) {
                text += ' ' + waiting + ' čaká na publikovanie.';
            }

            summary.textContent = text;
        }

        function say(text, isError) {
            status.textContent = text || '';
            status.className = 'msg' + (isError ? ' err' : '');
            status.style.padding = '0.5rem 0 0';
        }
    });

    // ---------------------------------------------------------------- zvýraznenie

    /**
     * Zvýraznenie beží výhradne na klientovi.
     *
     * Obaliť výstup translatora na serveri nejde: tie isté reťazce idú aj do `title`,
     * `alt` a `<meta>`, kde by značka rozbila stránku. Prechádzajú sa preto textové uzly
     * a porovnávajú sa s nepreloženými reťazcami.
     *
     * Jeden zdrojový reťazec často NIE JE jeden textový uzol. Perex článku je v databáze
     * uložený ako celé HTML (`<p>…</p> <p>…</p>`) a prekladá sa naraz, takže jednému
     * zdroju zodpovedá viacero odstavcov; odkaz alebo `<strong>` uprostred vety zase
     * rozdelí jeden odstavec na viac uzlov. Preto sa okrem presnej zhody uznáva aj to,
     * že text uzla je ČASŤOU zdroja — inak by sa z dvojodstavcového perexu zvýraznil
     * len prvý odstavec.
     */
    function applyHighlight() {
        injectStyle();

        // Hľadá sa to, čo je na stránke vidno: pri chýbajúcom preklade originál,
        // pri hotovom jeho preklad. Porovnávať so `source` by pri preložených
        // reťazcoch nenašlo nič.
        needles = items.map(function (item) {
            return highlightable(item) ? plainText(String(shownOnPage(item))) : '';
        });

        markAll(document.body);
        showSavedTargets();
        watchForNewContent();
    }

    /**
     * Text, ktorý je v stránke práve teraz. Po uložení prekladu ho panel v stránke
     * prepíše (`displayed`), takže opakované zapnutie zvýraznenia musí hľadať už nový text.
     */
    function shownOnPage(item) {
        return item.displayed ? pageText(item) : (item.onPage || item.source || '');
    }

    /**
     * Text, ktorý má byť v stránke po uložení: preklad, a keď bol zmazaný, pôvodný
     * text v zdrojovom jazyku (po publikovaní sa totiž ukáže práve ten).
     */
    function pageText(item) {
        return item.target ? item.target : plainText(String(item.source || ''));
    }

    /**
     * Uložený, ešte nepublikovaný preklad ukáže rovno v stránke.
     *
     * Len pri obyčajnom texte: značka bez vnorených prvkov, ktorej text je CELÝ reťazec,
     * a zdroj ani preklad bez HTML. Blok obsahu (doména `pages`) je HTML, ktoré na webe
     * ešte prechádza filtrami (obrázky, odkazy) — vložený surový preklad by stránku
     * rozbil, takže ten ostane len zafarbený a zmena sa ukáže po publikovaní.
     */
    function canShowInPage(item) {
        return pageText(item) !== '' && !/[<>]/.test((item.target || '') + (item.onPage || '') + (item.source || ''));
    }

    /**
     * Prepíše v značke starý text na uložený preklad. Vráti, či sa to podarilo.
     *
     * Značka okolo celého prvku býva aj s ikonou — položka menu „Pomoc pacientom ⌄"
     * má šípku ako samostatný prvok. Prepisuje sa preto len textový uzol a všetko
     * ostatné v značke ostane. Keď je textových uzlov viac (odkaz alebo `<strong>`
     * uprostred vety), nevie sa, ktorý kus čomu patrí — vtedy sa text nemení.
     */
    function putTarget(mark, item, was) {
        if (!canShowInPage(item)) { return false; }
        if (normalize(mark.textContent) !== normalize(plainText(String(was)))) { return false; }

        var texts = [];
        var walker = document.createTreeWalker(mark, NodeFilter.SHOW_TEXT);
        var node;
        while ((node = walker.nextNode())) {
            if (node.nodeValue.trim()) { texts.push(node); }
        }
        if (texts.length !== 1) { return false; }

        // Medzery okolo textu drží rozloženie (medzera pred šípkou), tie ostávajú.
        var value = texts[0].nodeValue;
        var lead = value.match(/^\s*/)[0];
        var trail = value.match(/\s*$/)[0];
        texts[0].nodeValue = lead + pageText(item) + trail;
        item.displayed = true;

        return true;
    }

    /** Všetky značky uložených prekladov prepne na nový text (po zapnutí zvýraznenia). */
    function showSavedTargets() {
        var marks = document.querySelectorAll('mark.' + MARK_CLASS);
        var shown = {};

        Array.prototype.forEach.call(marks, function (mark) {
            var index = parseInt(mark.dataset.scIndex, 10);
            var item = items[index];
            if (!item || !item.saved) { return; }

            // `displayed` sa nastaví pri prvej značke — ďalšie výskyty toho istého reťazca
            // (menu v hlavičke aj v pätičke) sa porovnávajú ešte so starým textom.
            if (!(index in shown)) { shown[index] = shownOnPage(item); }
            putTarget(mark, item, shown[index]);
        });
    }

    /** Preložené reťazce sa zvýrazňujú len na požiadanie — inak by svietila celá stránka. */
    function highlightable(item) {
        // Uložené-nepublikované (oranžové) svietia aj pri „len nepreložených" — inak by sa
        // hotová práca stratila medzi modrými a musela by sa rozklikávať.
        return item.missing !== false || item.saved || includeTranslated;
    }

    /**
     * Text zdroja bez značiek a s dekódovanými entitami.
     *
     * Cez DOMParser, nie regulárnym výrazom: zdroj je HTML z editora a obsahuje entity
     * (`&nbsp;`, `&amp;`), ktoré prehliadač v DOM ukazuje ako znaky — po obyčajnom
     * zahodení značiek by „1&nbsp;307" nikdy nesadlo na „1 307" v texte stránky.
     * Rozparsovaný dokument je inertný: nespúšťa skripty ani nesťahuje obrázky.
     */
    function plainText(html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');

        return normalize(doc.body ? doc.body.textContent : html);
    }

    function normalize(text) {
        // `\s` v JS pokrýva aj nezlomiteľnú medzeru, takže sa zjednotí s bežnou.
        return String(text || '').replace(/\s+/g, ' ').trim();
    }

    /**
     * Najprv celé prvky, až potom zvyšné textové uzly.
     *
     * Poradie je podstatné: keby sa išlo najprv po textových uzloch, odsek s odkazom
     * uprostred by už bol označený na kusy a celok by sa nemal ako poskladať.
     */
    function markAll(root) {
        markWholeElements(root);
        markWithin(root);
    }

    /**
     * Zdroj, ktorý presne zodpovedá obsahu jedného prvku, sa označí vcelku.
     *
     * Prekladá sa celé `<li>` aj s odkazmi a tučným textom, ale v DOM je to niekoľko
     * textových uzlov popretkávaných značkami `<a>` a `<strong>`. Označovanie po uzloch
     * z toho spraví reťaz útržkov s dierami — krátke kusy („795") sa nezvýraznia vôbec,
     * lebo podreťazec sa uznáva až od ôsmich znakov — hoci ide o JEDEN reťazec.
     *
     * Preto sa najprv hľadá prvok, ktorého celý text je presne zdrojom, a značka sa
     * vloží dovnútra neho. Prvok samotný ostáva na svojom mieste, takže odrážky zoznamu
     * ani rozloženie stránky sa nemenia.
     *
     * Z vnorených kandidátov vyhráva najvnútornejší: pri `<li><p>text</p></li>` sedí
     * text na oba, označiť ale treba `<p>` — inak by sa pri stránke s jedinou sekciou
     * označil aj `<div>` a `<section>` okolo nej.
     */
    function markWholeElements(root) {
        if (!needles.length || !root || root.nodeType !== 1) { return; }

        var candidates = [];
        var all = [root].concat(Array.prototype.slice.call(root.querySelectorAll('*')));

        all.forEach(function (el) {
            var tag = el.nodeName;
            if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA' || tag === 'OPTION') { return; }
            if (el.classList.contains(MARK_CLASS) || el.closest('.' + MARK_CLASS)) { return; }

            var index = exactIndex(normalize(el.textContent));
            if (index !== -1) { candidates.push([el, index]); }
        });

        candidates.filter(function (pair) {
            return !candidates.some(function (other) {
                return other[0] !== pair[0] && pair[0].contains(other[0]);
            });
        }).forEach(function (pair) {
            wrapChildren(pair[0], pair[1]);
        });
    }

    /** Obsah prvku presunie do značky — prvok ostáva, mení sa len jeho vnútro. */
    function wrapChildren(el, index) {
        var hasBlocks = Array.prototype.some.call(el.children, function (child) {
            return BLOCK_TAGS.test(child.nodeName);
        });

        var mark = createMark(index);
        if (hasBlocks) { mark.classList.add(BLOCK_CLASS); }

        while (el.firstChild) { mark.appendChild(el.firstChild); }
        el.appendChild(mark);
    }

    /** Obalí značkou textové uzly v podstrome, ktoré patria nepreloženému zdroju. */
    function markWithin(root) {
        if (!needles.length || !root) { return; }

        var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode: function (node) {
                var parent = node.parentNode;
                if (!parent) { return NodeFilter.FILTER_REJECT; }

                var tag = parent.nodeName;
                if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA' || tag === 'OPTION') {
                    return NodeFilter.FILTER_REJECT;
                }
                // Uzly, ktoré sme už obalili, sa nesmú obaliť druhýkrát — vrátane tých,
                // čo sú hlboko vnútri značky okolo celého prvku.
                if (parent.nodeType === 1 && parent.closest('.' + MARK_CLASS)) {
                    return NodeFilter.FILTER_REJECT;
                }
                if (!node.nodeValue || !node.nodeValue.trim()) { return NodeFilter.FILTER_REJECT; }

                return NodeFilter.FILTER_ACCEPT;
            }
        });

        var targets = [];
        var node;
        while ((node = walker.nextNode())) {
            var index = matchIndex(normalize(node.nodeValue));
            if (index !== -1) { targets.push([node, index]); }
        }

        // Uzly sa zbierajú dopredu a menia až potom — TreeWalker by inak narazil na
        // uzly, ktoré počas chôdze sám vytvoril.
        targets.forEach(function (pair) { wrapNode(pair[0], pair[1]); });
    }

    function wrapNode(textNode, index) {
        var mark = createMark(index);

        textNode.parentNode.replaceChild(mark, textNode);
        mark.appendChild(textNode);
    }

    /** Prázdna značka jedného reťazca aj s obsluhou kliknutia. */
    function createMark(index) {
        var mark = document.createElement('mark');
        mark.className = MARK_CLASS + ' ' + stateClass(index);
        mark.dataset.scIndex = String(index);
        mark.title = markTitle(index);
        mark.setAttribute('role', 'button');
        mark.setAttribute('tabindex', '0');

        mark.addEventListener('click', onMarkActivate);
        mark.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') { onMarkActivate(e); }
        });

        return mark;
    }

    /**
     * Tri stavy, tri farby: žltá = bez prekladu, modrá = preložené a publikované,
     * oranžová = preklad uložený (zmenený), ale ešte nepublikovaný — návštevník vidí starý.
     */
    function stateClass(index) {
        var item = items[index];
        if (item.saved) { return DONE_CLASS; }

        return item.missing === false ? LIVE_CLASS : MISS_CLASS;
    }

    function markTitle(index) {
        var item = items[index];
        if (item.saved && !item.target) { return 'Preklad zmazaný, čaká na publikovanie — kliknite pre úpravu'; }
        if (item.saved) { return 'Uložené, čaká na publikovanie — kliknite pre úpravu'; }

        return item.missing === false
            ? 'Preložené — kliknite a upravte preklad'
            : 'Nepreložené — kliknite a doplňte preklad';
    }

    /**
     * Zvýraznený text býva vnútri odkazu (titulky článkov, položky menu), takže klik
     * musí zastaviť navigáciu — inak by administrátor namiesto prekladu odišiel na
     * detail článku. `stopPropagation` drží klik mimo dosahu skriptov stránky
     * (rozbaľovacie menu, galérie), ktoré počúvajú na dokumente.
     */
    function onMarkActivate(event) {
        event.preventDefault();
        event.stopPropagation();

        var mark = event.currentTarget;
        openEditor(mark, parseInt(mark.dataset.scIndex, 10));
    }

    /**
     * Patrí text uzla niektorému nepreloženému zdroju? Vracia jeho index, inak -1.
     *
     * Podreťazec sa uznáva až od ôsmich znakov. Kratšie útržky („a", „Viac", číslo)
     * sa nájdu skoro v každom dlhšom zdroji a zvýraznili by pol stránky; tie musia
     * sedieť presne.
     *
     * Poradie hľadania rozhoduje: meno v nadpise („Patrik Herman") je aj kusom odseku,
     * ktorý to meno spomína. Pri hľadaní v jednom prechode by vyhral ten zdroj, čo je
     * v zozname skôr, a klik na nadpis by otvoril cudzí odsek. Preto sa najprv hľadá
     * presná zhoda naprieč celým zoznamom a až potom podreťazec — a z viacerých
     * kandidátov vyhrá NAJKRATŠÍ zdroj, teda ten, ktorého je text uzla väčšou časťou.
     */
    function matchIndex(value) {
        var exact = exactIndex(value);
        if (exact !== -1) { return exact; }

        if (!value || value.length < 8) { return -1; }

        var best = -1;
        for (var j = 0; j < needles.length; j++) {
            if (!needles[j]) { continue; }
            if (needles[j].indexOf(value) === -1) { continue; }
            if (best === -1 || needles[j].length < needles[best].length) { best = j; }
        }

        return best;
    }

    /** Presná zhoda so zdrojom, alebo -1. Prázdny text nesedí na nič. */
    function exactIndex(value) {
        if (!value) { return -1; }

        for (var i = 0; i < needles.length; i++) {
            if (!needles[i]) { continue; }   // reťazec mimo zapnutého rozsahu
            if (value === needles[i]) { return i; }
        }

        return -1;
    }

    /**
     * Obsah dočítaný po zapnutí zvýraznenia (ďalšie články, lazy bloky) sa označí tiež.
     *
     * Bez toho vyzerá stránka nekonzistentne: to, čo bolo pri zapnutí na obrazovke, je
     * zvýraznené, dočítané články nie — hoci sú v zozname rovnako nepreložené. Observer
     * sa počas vlastných zmien odpája, inak by ho spustili značky, ktoré práve pridal.
     */
    function watchForNewContent() {
        if (observer || typeof MutationObserver === 'undefined') { return; }

        observer = new MutationObserver(function (mutations) {
            var roots = [];
            mutations.forEach(function (mutation) {
                Array.prototype.forEach.call(mutation.addedNodes, function (node) {
                    if (node.nodeType === 1 && !(node.classList && node.classList.contains(MARK_CLASS))) {
                        roots.push(node);
                    }
                });
            });
            if (!roots.length) { return; }

            observer.disconnect();
            roots.forEach(markAll);
            observer.observe(document.body, { childList: true, subtree: true });
        });

        observer.observe(document.body, { childList: true, subtree: true });
    }

    /** Vráti stránku do pôvodného stavu — po vypnutí nesmie zostať ani jedna značka. */
    function clearHighlight() {
        if (observer) {
            observer.disconnect();
            observer = null;
        }

        bar.closePopover();

        var marks = document.querySelectorAll('mark.' + MARK_CLASS);
        Array.prototype.forEach.call(marks, function (mark) {
            var parent = mark.parentNode;
            while (mark.firstChild) { parent.insertBefore(mark.firstChild, mark); }
            parent.removeChild(mark);
            // Susedné textové uzly vzniknuté rozpadom značky sa spoja späť, nech
            // opakované zapnutie zvýraznenia porovnáva ten istý text ako prvýkrát.
            parent.normalize();
        });

        needles = [];

        var style = document.getElementById(HILITE_STYLE_ID);
        if (style) { style.remove(); }
    }

    /**
     * Štýl značiek musí ísť do hlavného dokumentu, nie do shadow rootu panela —
     * zvýraznené sú prvky samotnej stránky.
     */
    function injectStyle() {
        if (document.getElementById(HILITE_STYLE_ID)) { return; }

        var style = document.createElement('style');
        style.id = HILITE_STYLE_ID;
        style.textContent = [
            'mark.' + MARK_CLASS + ' { outline: 0.125rem dashed; outline-offset: 0.0625rem; color: inherit; cursor: pointer; background: transparent; }',
            'mark.' + BLOCK_CLASS + ' { display: block; }',
            'mark.' + MARK_CLASS + ':focus-visible { outline: 0.1875rem solid #1d4ed8; }',
            'mark.' + MISS_CLASS + ' { background: #fef08a; outline-color: #ca8a04; }',
            'mark.' + MISS_CLASS + ':hover { background: #fde047; }',
            'mark.' + LIVE_CLASS + ' { background: #dbeafe; outline-color: #2563eb; }',
            'mark.' + LIVE_CLASS + ':hover { background: #bfdbfe; }',
            'mark.' + DONE_CLASS + ' { background: #fed7aa; outline-color: #ea580c; }',
            'mark.' + DONE_CLASS + ':hover { background: #fdba74; }'
        ].join('\n');
        document.head.appendChild(style);
    }

    /**
     * Ľudský názov domény. Neznáma doména (vlastná, napr. z nového formulára) sa ukáže
     * pod technickým menom — nič sa nestratí, len nemá preklad názvu.
     */
    var DOMAIN_LABELS = {
        pages: 'obsah stránok',
        messages: 'všeobecné texty',
        menu: 'menu',
        forms: 'formuláre',
        carousel: 'karusel',
        eshop: 'e-shop',
        security: 'prihlásenie',
        validators: 'kontrola formulárov'
    };

    function domainLabel(domain, short) {
        var name = String(domain || 'messages');
        var label = DOMAIN_LABELS[name];

        if (!label) { return name; }

        return short ? label : label + ' (' + name + ')';
    }

    // ---------------------------------------------------------- akcie pri jednom texte

    /** Preklad jedného konkrétneho reťazca, otvorený kliknutím naň v stránke. */
    function openEditor(mark, index) {
        var item = items[index];
        if (!item) { return; }

        bar.popover(mark, function (body, pop) {
            var el = bar.el;
            pop.setTitle('Preklad reťazca');

            // Kontext = doména prekladu. Určuje ju šablóna, ktorá text vypisuje, preto sa
            // tu len ukazuje — zmena v bubline by preklad od šablóny odpojila.
            var context = el('div', {
                style: 'font-size:0.75rem; color:#6b7280; margin-bottom:0.25rem;',
                title: 'Kontext (doména) určuje miesto na webe, kde je text použitý. Ten istý text môže mať v každom kontexte iný preklad.'
            }, 'Kontext: ' + domainLabel(item.domain) + ' · jazyk: ' + locale);
            body.appendChild(context);

            // Ten istý text v iných kontextoch — hneď vidno, že slovo má viac prekladov
            // a že sa opravuje len tento jeden.
            if (item.others && item.others.length) {
                var others = el('div', {
                    style: 'font-size:0.75rem; color:#374151; margin-bottom:0.5rem; padding:0.375rem 0.5rem; border-radius:0.375rem; background:#eff6ff;'
                });
                others.appendChild(el('span', { style: 'color:#6b7280;' }, 'Rovnaký text inde: '));
                item.others.forEach(function (other, i) {
                    if (i > 0) { others.appendChild(document.createTextNode(' · ')); }
                    others.appendChild(el('em', {}, domainLabel(other.domain, true)));
                    others.appendChild(document.createTextNode(' → ' + plainText(String(other.target)).slice(0, 80)));
                });
                body.appendChild(others);
            }

            // Zdroj ako text, nikdy ako HTML: pri doméne `pages` sú to celé bloky
            // obsahu aj so značkami a innerHTML by ich vykreslil do bubliny.
            body.appendChild(el('div', {
                style: 'font-size:0.75rem; color:#374151; margin-bottom:0.5rem; max-height:16rem; min-height:3rem; resize:vertical; overflow:auto; white-space:pre-wrap; background:#f9fafb; padding:0.375rem 0.5rem; border-radius:0.375rem;'
            }, item.source));

            var input = el('textarea', { 'aria-label': 'Preklad' });
            input.value = item.target || '';
            body.appendChild(input);

            var row = el('div', { style: 'display:flex; gap:0.375rem; margin-top:0.5rem;' });
            body.appendChild(row);

            var status = el('div', { class: 'msg' }, '');
            body.appendChild(status);

            var save = el('button', { type: 'button', class: 'act' }, 'Uložiť');
            save.addEventListener('click', function () {
                send(urls.save, { target: input.value }, save);
            });
            row.appendChild(save);

            var google = el('button', { type: 'button', class: 'act' }, 'Preložiť cez Google');
            google.addEventListener('click', function () {
                send(urls.machine, {}, google, function (res) { input.value = res.target || ''; });
            });
            row.appendChild(google);

            // Bez posunu stránky: bublina sa dopozicionuje až po naplnení a focus by
            // inak rolovanie ťahal za ňou.
            input.focus({ preventScroll: true });

            function send(url, extra, button, after) {
                var payload = { domain: item.domain, source: item.source, locale: locale };
                Object.keys(extra).forEach(function (k) { payload[k] = extra[k]; });

                button.disabled = true;
                say('Ukladám…');

                bar.post(url, payload).then(function (res) {
                    button.disabled = false;
                    if (after) { after(res); }

                    // Text, ktorý je v stránke PRED zmenou — podľa neho sa značky nájdu.
                    var before = shownOnPage(item);

                    item.target = res.target || '';
                    // `saved` = zmena čaká na publikovanie (oranžová). Patrí sem aj zmazanie
                    // prekladu, ktorý katalóg ešte má — návštevník ho vidí až do publikovania.
                    // Zmazanie prekladu, ktorý nikdy publikovaný nebol, nečaká na nič.
                    item.saved = item.target !== '' || item.missing === false;
                    item.pending = item.saved;
                    var shown = refreshMarks(index, before);
                    if (onCountChange) { onCountChange(); }

                    if (!item.target) {
                        say(!item.saved
                            ? 'Preklad zmazaný.'
                            : (shown
                                ? 'Preklad zmazaný — v stránke je pôvodný text. Návštevníci to uvidia po publikovaní.'
                                : 'Preklad zmazaný. Na stránke sa prejaví po publikovaní.'));
                        return;
                    }

                    say(shown
                        ? 'Uložené a zobrazené v stránke. Návštevníci to uvidia po publikovaní.'
                        : 'Uložené. Na stránke sa prejaví po publikovaní.');
                }).catch(function (e) {
                    button.disabled = false;
                    say(e.message, true);
                });
            }

            function say(text, isError) {
                status.textContent = text;
                status.className = 'msg' + (isError ? ' err' : '');
            }
        });
    }

    /**
     * Zosúladí vzhľad všetkých značiek toho istého reťazca.
     *
     * Jeden zdroj býva na stránke viackrát (položka menu v hlavičke aj v pätičke),
     * takže po uložení musia zoranžovieť všetky — inak to vyzerá, že sa preklad uložil
     * len na jednom mieste.
     */
    function refreshMarks(index, was) {
        var marks = document.querySelectorAll('mark.' + MARK_CLASS + '[data-sc-index="' + index + '"]');
        var item = items[index];
        var shown = false;

        Array.prototype.forEach.call(marks, function (mark) {
            mark.classList.remove(MISS_CLASS, LIVE_CLASS, DONE_CLASS);
            mark.classList.add(stateClass(index));
            mark.title = markTitle(index);

            // Uložený text rovno do stránky — všetky výskyty sa porovnávajú s textom,
            // ktorý tam bol pred uložením, nie s tým, čo prvá značka práve prepísala.
            // Aj bez `saved`: zmazaný nepublikovaný preklad treba vrátiť na originál.
            if (item && putTarget(mark, item, was)) { shown = true; }
        });

        // Needle sa musí posunúť na nový text, inak by ho dočítaný obsah (observer)
        // alebo ďalšie zapnutie zvýraznenia v stránke nenašli.
        if (item && needles[index]) { needles[index] = plainText(String(shownOnPage(item))); }

        return shown;
    }
})();
