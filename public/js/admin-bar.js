/**
 * Panel administrátora na verejnej stránke.
 *
 * Kreslí sa do Shadow DOM: panel je cudzí prvok na cudzej stránke a profily majú
 * navzájom veľmi rozdielne CSS. Shadow root zaručí, že panel vyzerá všade rovnako
 * a že nič na stránke nerozbije — a zároveň odpadá potreba dostať jeho štýly do
 * per-profilového public/style.scss, kde by ho bolo treba zapnúť zvlášť v každom webe.
 *
 * Dáta prichádzajú z /admin/bar/context, teda spod admin firewallu. Táto stránka
 * o prístupe nerozhoduje a ani ho nepozná — keď server odmietne, panel zmizne.
 */
(function () {
    'use strict';

    var host = document.getElementById('scAdminBar');
    if (!host || host.dataset.scReady) { return; }
    host.dataset.scReady = '1';

    var HINT_COOKIE = 'sc_adm';
    var STORE_KEY = 'sc-admin-bar-open';
    var CONTEXT_URL = '/admin/bar/context';

    var BASE_STYLES = [
        ':host { all: initial; }',
        '* { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }',
        'button.act { padding: 0.375rem 0.625rem; border: 0.0625rem solid #d1d5db; border-radius: 0.375rem; background: #fff; color: #111827; cursor: pointer; font-size: 0.8125rem; }',
        'button.act:hover { background: #f3f4f6; }',
        'button.act:disabled { opacity: .5; cursor: default; }',
        'input[type=text], textarea { width: 100%; padding: 0.375rem 0.5rem; border: 0.0625rem solid #d1d5db; border-radius: 0.375rem; font-size: 0.8125rem; font-family: inherit; }',
        'textarea { min-height: 3.5rem; resize: vertical; }',
        '.msg { padding: 0.75rem 0.875rem; color: #6b7280; }',
        '.msg.err { color: #b91c1c; }',
    ].join('\n');

    var STYLES = [
        BASE_STYLES,
        // Wrap obaluje len chip — ten je kotva, ktorá sa pri otvorení a zatvorení
        // panela nepohne. Panel z nej vyrastá absolútne, takže zmena jeho výšky
        // chipom nehýbe.
        '.wrap { position: fixed; right: 1rem; bottom: 5rem; z-index: 2147483000; font-size: 0.875rem; line-height: 1.45; }',
        '.toggle { display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 0.875rem; border: 0; border-radius: 2rem; background: #0f172a; color: #fff; cursor: pointer; box-shadow: 0 0.25rem 1rem rgba(15,23,42,.35); font-size: 0.8125rem; font-weight: 600; }',
        '.toggle:hover { background: #1e293b; }',
        '.toggle { touch-action: none; user-select: none; }',
        '.toggle.dragging { cursor: grabbing; }',
        '.toggle:focus-visible { outline: 0.1875rem solid #fbbf24; outline-offset: 0.125rem; }',
        '.badge { display: inline-flex; align-items: center; justify-content: center; min-width: 1.25rem; height: 1.25rem; padding: 0 0.375rem; border-radius: 0.75rem; background: #dc2626; color: #fff; font-size: 0.6875rem; }',
        // Panel je stlpec: hlavicka drzi navrchu a roluje sa len telo. Vysku mu
        // nedrzi CSS, ale placePanel() — dopocita ju z volneho miesta pri chipe, takze
        // panel siaha az po okraj okna, ked ma co ukazat, a zostane nizky, ked nema.
        '.panel { position: absolute; bottom: calc(100% + 0.625rem); right: 0; display: flex; flex-direction: column; width: 25rem; max-width: calc(100vw - 1.5rem); max-height: calc(100vh - 8rem); overflow: hidden; border-radius: 0.875rem; background: #fff; color: #0f172a; box-shadow: 0 1.5rem 3rem rgba(15,23,42,.22), 0 0.125rem 0.375rem rgba(15,23,42,.1); border: 0.0625rem solid rgba(15,23,42,.1); }',
        // Roluje vylucne telo, tenkym nenapadnym bezcom — a len ked obsah naozaj
        // pretecie (`auto`, nie `scroll`).
        // Zatvorenie panela robí atribút `hidden`, a ten je len UA štýl `display: none`.
        // Odkedy má `.panel` vlastné `display: flex`, prebíja ho (rovnaká špecificita,
        // neskoršie pravidlo) a panel sa nedá zavrieť. Preto výslovné pravidlo so
        // špecificitou triedy + atribútu.
        '.panel[hidden] { display: none; }',
        '.body { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgba(15,23,42,.22) transparent; }',
        '.body::-webkit-scrollbar { width: 0.5rem; }',
        '.body::-webkit-scrollbar-track { background: transparent; }',
        '.body::-webkit-scrollbar-thumb { background: rgba(15,23,42,.2); border-radius: 1rem; border: 0.125rem solid transparent; background-clip: padding-box; }',
        '.body::-webkit-scrollbar-thumb:hover { background: rgba(15,23,42,.38); background-clip: padding-box; }',
        '.head { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.6875rem 0.875rem; border-bottom: 0.0625rem solid #e2e8f0; background: linear-gradient(#ffffff, #f8fafc); }',
        '.head strong { font-size: 0.8125rem; font-weight: 600; letter-spacing: 0.01em; }',
        '.head a, .head button { cursor: pointer; }',
        '.wrap.moved { right: auto; bottom: auto; }',
        // Keď je chip pri hornom okraji, panel sa otvorí pod ním; keď pri ľavom,
        // zarovná sa doľava. Inak by vyšiel mimo obrazovky.
        '.wrap.below .panel { bottom: auto; top: calc(100% + 0.625rem); }',
        '.wrap.alignLeft .panel { right: auto; left: 0; }',
        '.headTools { display: flex; align-items: center; gap: 0.25rem; }',
        '.headTools a { margin-left: 0.25rem; }',
        '.head a { display: inline-flex; align-items: center; padding: 0.3125rem 0.625rem; border-radius: 0.4375rem; background: #eff6ff; color: #1d4ed8; text-decoration: none; font-size: 0.75rem; font-weight: 600; }',
        '.head a:hover { background: #dbeafe; }',
        '.sec { border-bottom: 0.0625rem solid #eef2f7; }',
        '.sec:last-child { border-bottom: 0; }',
        // Hlavička sekcie je tlačidlo cez celú šírku — sekcie sa skladajú, aby panel
        // s troma modulmi nebol nekonečná roleta.
        '.secHead { display: flex; align-items: center; gap: 0.5rem; width: 100%; padding: 0.6875rem 0.875rem; border: 0; background: none; cursor: pointer; text-align: left; color: #334155; transition: background .12s; }',
        // Riadok hlavičky: tlačidlo sekcie + nástroje na konci (oko zvýraznenia). Oko je
        // mimo tlačidla sekcie, lebo button do buttonu vnoriť nejde a klik naň nemá sekciu
        // rozbaľovať.
        '.secRow { display: flex; align-items: center; }',
        '.secRow .secHead { flex: 1; min-width: 0; }',
        '.secRow:hover { background: #f8fafc; }',
        '.secRow:hover .secHead { background: none; }',
        '.secTools { flex: none; display: flex; align-items: center; gap: 0.25rem; padding-right: 0.625rem; }',
        '.secTools:empty { display: none; }',
        '.iconSwitch.eye { color: #94a3b8; }',
        '.iconSwitch.eye[aria-pressed="true"] { color: #1d4ed8; background: #dbeafe; }',
        '.iconSwitch.eye[aria-pressed="true"]:hover { background: #bfdbfe; color: #1e40af; }',
        // Farebné varianty podľa značiek v stránke — aj vypnuté sú jemne zafarbené,
        // aby sa dve oká vedľa seba dali rozlíšiť bez tooltipu.
        '.iconSwitch.eye.tone-miss { color: #d4a63c; }',
        '.iconSwitch.eye.tone-miss[aria-pressed="true"] { color: #a16207; background: #fef08a; }',
        '.iconSwitch.eye.tone-miss[aria-pressed="true"]:hover { background: #fde047; color: #854d0e; }',
        '.iconSwitch.eye.tone-all:not([aria-pressed="true"]) { color: #8fb0e6; }',
        '.secHead:hover { background: #f8fafc; }',
        '.secHead:focus-visible { outline: 0.125rem solid #2563eb; outline-offset: -0.125rem; }',
        '.secHead .caret { flex: none; width: 0.75rem; color: #94a3b8; transition: transform .15s; }',
        '.sec.open .secHead .caret { transform: rotate(90deg); }',
        '.secHead .name { flex: 1; font-size: 0.6875rem; text-transform: uppercase; letter-spacing: 0.06em; font-weight: 700; color: #475569; }',
        '.secHead .count { flex: none; min-width: 1.125rem; height: 1.125rem; padding: 0 0.375rem; border-radius: 0.625rem; background: #fee2e2; color: #b91c1c; font-size: 0.6875rem; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; }',
        '.secBody { padding: 0 0.875rem 0.875rem; }',
        '.sec.open { background: #fcfdfe; }',
        // Zoznam editovateľných polí je JEDEN orámovaný blok s deliacimi čiarami, nie
        // šesť samostatných kariet pod sebou: rámik okolo každého riadku robil z panela
        // kopu boxov, v ktorej sa nedalo nájsť, čo k čomu patrí.
        '.fields { display: flex; flex-direction: column; margin: 0 0 0.625rem; border: 0.0625rem solid #e2e8f0; border-radius: 0.5rem; background: #fff; overflow: hidden; }',
        '.field { display: flex; align-items: baseline; gap: 0.625rem; width: 100%; padding: 0.4375rem 0.625rem; border: 0; border-top: 0.0625rem solid #eef2f7; background: none; cursor: pointer; text-align: left; transition: background .12s; }',
        '.field:first-child { border-top: 0; }',
        '.field:hover { background: #f1f6ff; }',
        '.field:focus-visible { outline: 0.125rem solid #2563eb; outline-offset: -0.125rem; }',
        '.field .lab { flex: none; width: 5.5rem; color: #64748b; font-size: 0.75rem; }',
        '.field .val { flex: 1; font-size: 0.8125rem; color: #111827; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
        '.field .val.empty { color: #94a3b8; font-style: italic; }',
        // Riadok s vlastným ovládaním (select stavu). Nie je to tlačidlo, takže nesmie
        // predstierať, že je klikateľný celý — klikateľné je len ovládanie v ňom.
        '.field--live { cursor: default; }',
        '.field--live:hover { background: none; }',
        // Select má vyzerať ako hodnota v riadku, nie ako formulárové pole: rámik
        // a biele pozadie naskočia až pri hoveri a fokuse, aby bolo vidieť, že sa dá zmeniť.
        '.field select.val { min-width: 0; margin: -0.125rem 0; padding: 0.125rem 0.25rem; border: 0.0625rem solid transparent; border-radius: 0.25rem; background: none; font: inherit; font-size: 0.8125rem; color: #111827; cursor: pointer; }',
        '.field select.val:hover, .field select.val:focus { border-color: #c7d7f5; background: #fff; }',
        '.field select.val:disabled { opacity: .55; cursor: progress; }',
        '.field .liveMsg { flex: none; max-width: 45%; font-size: 0.6875rem; color: #64748b; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
        // Prazdny span by inak drzal medzeru z `gap` aj vtedy, ked sa nic neuklada.
        '.field .liveMsg:empty { display: none; }',
        '.field .liveMsg.err { color: #b91c1c; }',
        // Skladací riadok jedného záznamu karty (banner, produkt) — záznamov je na stránke
        // viac a rozbalené by z panela spravili roletu.
        '.rec > summary { padding: 0.4375rem 0.625rem; border-top: 0.0625rem solid #eef2f7; color: #334155; font-size: 0.8125rem; font-weight: 600; cursor: pointer; }',
        '.rec > summary:hover { background: #f1f6ff; }',
        '.rec > summary:focus-visible { outline: 0.125rem solid #2563eb; outline-offset: -0.125rem; }',
        '.note { margin: 0 0 0.625rem; padding: 0.5rem 0.6875rem; border: 0.0625rem solid #fde68a; border-radius: 0.5rem; background: #fffbeb; color: #92400e; font-size: 0.75rem; line-height: 1.45; }',
        // Všetky akcie sekcie sú v jednom riadku pod poľami. Predtým bol odkaz do adminu
        // nad zoznamom a tlačidlo na úpravu kliknutím pod ním, takže sekcia mala dve
        // nesúvisiace lišty tlačidiel.
        '.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.375rem; }',
        '.actions a { display: inline-flex; align-items: center; padding: 0.375rem 0.625rem; border-radius: 0.375rem; border: 0.0625rem solid #bfdbfe; background: #eff6ff; color: #1d4ed8; text-decoration: none; font-size: 0.8125rem; font-weight: 600; }',
        '.actions a:hover { background: #dbeafe; }',
        // Technické údaje (kľúč záznamu, jazyk, routa) sú pod čiarou drobným písmom:
        // sú to poznávacie znaky, nie ovládacie prvky, a nemajú súťažiť s obsahom.
        '.info { margin: 0.625rem 0 0; padding-top: 0.5rem; border-top: 0.0625rem solid #eef2f7; display: flex; flex-wrap: wrap; gap: 0.125rem 0.875rem; font-size: 0.6875rem; }',
        '.info > div { display: flex; gap: 0.3125rem; min-width: 0; }',
        '.info dt { color: #94a3b8; }',
        '.info dd { margin: 0; color: #475569; word-break: break-word; }',
        '.sec.plain .info { margin: 0; padding-top: 0; border-top: 0; }',
        // Kompaktný režim: tlačidlo si nechá len ikonu. Kreslí sa maskou, nie vloženým
        // <svg>, aby prežila aj to, keď si karta prepíše vlastný popis.
        '.iconSwitch { flex: none; width: 1.75rem; height: 1.75rem; display: inline-flex; align-items: center; justify-content: center; border: 0.0625rem solid transparent; border-radius: 0.4375rem; background: none; color: #64748b; cursor: pointer; }',
        '.iconSwitch:hover { background: #eef2f7; color: #0f172a; }',
        '.iconSwitch[aria-pressed="true"] { background: #e0e7ff; border-color: #c7d2fe; color: #3730a3; }',
        '.act[data-i], .actions a[data-i], .secBody a[data-i], .head a[data-i] { width: 2.125rem; min-width: 2.125rem; height: 2.125rem; padding: 0; display: inline-flex; align-items: center; justify-content: center; }',
        '.head a[data-i] { width: 1.75rem; min-width: 1.75rem; height: 1.75rem; }',
        '.iconSwitch::before, [data-i]::before { content: ""; flex: none; width: 1.125rem; height: 1.125rem; background: currentColor; -webkit-mask: var(--sc-i) center / contain no-repeat; mask: var(--sc-i) center / contain no-repeat; }',
        '.iconSwitch::before, .head a[data-i]::before { width: 1rem; height: 1rem; }',
        '@media (max-width: 30rem) { .wrap { left: 0.75rem; right: 0.75rem; } .panel { width: auto; } }'
    ].join('\n');

    var root = host.attachShadow({ mode: 'open' });
    var style = document.createElement('style');
    style.textContent = STYLES;
    root.appendChild(style);

    var wrap = document.createElement('div');
    wrap.className = 'wrap';
    root.appendChild(wrap);

    var panel = document.createElement('div');
    panel.className = 'panel';
    panel.hidden = true;

    // Telo panela. Sekcie idu sem, nie priamo do panela: roluje sa len tento blok,
    // takze hlavicka s odkazom do adminu ostane vidiet aj pri dlhom obsahu.
    var panelBody = document.createElement('div');
    panelBody.className = 'body';

    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'toggle';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = 'Admin';

    wrap.appendChild(panel);
    wrap.appendChild(toggle);
    host.hidden = false;

    var ctx = null;
    var loading = false;
    var renderers = {};
    var pendingScripts = 0;

    /**
     * Kompaktný režim tlačidiel — namiesto popisov samé ikony.
     *
     * Panel s tromi kartami má v sebe pol tucta tlačidiel s dlhými slovenskými
     * popismi a práve tie mu určujú šírku. Kto panel pozná, potrebuje z nich už len
     * rozlíšenie. Voľba sa pamätá vedľa ostatných preferencií panela (poloha chipu,
     * otvorené sekcie): je to nastavenie jedného administrátora, nie projektu.
     */
    var ICONS_KEY = 'sc-admin-bar-icons';
    var iconMode = false;
    try { iconMode = window.localStorage.getItem(ICONS_KEY) === '1'; } catch (e) { /* súkromné okno */ }

    function svgIcon(paths) {
        return 'url("data:image/svg+xml,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000"'
            + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + paths + '</svg>'
        ) + '")';
    }

    var I = {
        settings: svgIcon('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5 13.1 5a7.6 7.6 0 0 1 2.3 1l2.5-.8 1.4 2.4-1.7 1.9a7.6 7.6 0 0 1 0 2.6l1.7 1.9-1.4 2.4-2.5-.8a7.6 7.6 0 0 1-2.3 1L12 21.5 10.9 19a7.6 7.6 0 0 1-2.3-1l-2.5.8-1.4-2.4 1.7-1.9a7.6 7.6 0 0 1 0-2.6L4.7 10l1.4-2.4 2.5.8a7.6 7.6 0 0 1 2.3-1Z"/>'),
        globe: svgIcon('<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18"/>'),
        pencil: svgIcon('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
        marker: svgIcon('<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>'),
        refresh: svgIcon('<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>'),
        list: svgIcon('<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>'),
        check: svgIcon('<path d="M20 6 9 17l-5-5"/>'),
        translate: svgIcon('<path d="M4 5h9"/><path d="M8.5 3v2"/><path d="M11 5a9 9 0 0 1-6.5 8.5"/><path d="M6 9.5A7 7 0 0 0 11.5 14"/><path d="m13 21 4-9 4 9"/><path d="M14.4 18h5.2"/>'),
        close: svgIcon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
        // Zvýraznenie v stránke: otvorené oko = zapnuté, prečiarknuté = vypnuté.
        eye: svgIcon('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>'),
        eyeOff: svgIcon('<path d="M10.7 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a18 18 0 0 1-2.2 3.1"/><path d="M6.6 6.6A17.6 17.6 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="m2 2 20 20"/>'),
        link: svgIcon('<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'),
        text: svgIcon('<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>'),
        grid: svgIcon('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
        // Vrátenie presunutého panela do rohu — šípka do pravého dolného rohu.
        corner: svgIcon('<path d="M20 20h-6"/><path d="M20 20v-6"/><path d="M20 20 10 10"/><path d="M4 9V4h5"/>')
    };

    /**
     * Ikona sa hľadá podľa popisu tlačidla.
     *
     * Tlačidlá si kreslí každá karta sama a panel od nich nič nevyžaduje — keby mal
     * ikonu dodávať modul, kompaktný režim by fungoval len v tých, ktoré sa prerobia.
     * Čo sa netrafí, ostáva textom: prázdny štvorček je horší než dlhý popis.
     */
    var ICON_RULES = [
        [/zruš|zrus|zavri|zavrie/i, I.close],
        [/zvýrazn|zvyrazn/i, I.marker],
        [/google|prelož|prelozi/i, I.translate],
        [/ulož|uloz/i, I.check],
        [/publik|obnov/i, I.refresh],
        [/uprav|zmeni/i, I.pencil],
        // „Otvoriť v admine" vedie na konkrétny záznam, „Otvoriť admin" v hlavičke
        // na celý admin — dve rôzne cesty si nesmú zobrať tú istú ikonu.
        [/v admine|do adminu/i, I.link],
        [/admin/i, I.settings],
        [/verzi|jazyk/i, I.globe],
        [/všetk|vsetk|zoznam|preklad/i, I.list],
        [/otvor|prejs/i, I.link]
    ];

    function iconFor(label) {
        for (var i = 0; i < ICON_RULES.length; i++) {
            if (ICON_RULES[i][0].test(label)) { return ICON_RULES[i][1]; }
        }

        return null;
    }

    /**
     * Spraví z tlačidla ikonu. Popis nemizne, len sa presúva do `title` a `aria-label` —
     * bez nich by bolo tlačidlo pre čítačku obrazovky bezmenné.
     */
    function toIcon(node, label, icon) {
        node.dataset.i = '1';
        node.style.setProperty('--sc-i', icon);
        node.style.fontSize = '0';
        node.title = label;
        node.setAttribute('aria-label', label);
    }

    /** Stiahne tlačidlá panela na ikony. Pri vypnutom režime netreba nič — panel sa prekreslí. */
    function applyIcons() {
        if (!iconMode) { return; }

        var nodes = panel.querySelectorAll('.act, .actions a, .secBody a, .head a');
        Array.prototype.forEach.call(nodes, function (node) {
            // Odkazy do adminu sú ikonou vždy, nielen v kompaktnom režime — druhý prechod
            // by im len prepísal tú istú hodnotu.
            if (node.dataset.i === '1') { return; }

            var label = (node.textContent || '').trim();
            if (label === '') { return; }

            var icon = iconFor(label);
            if (!icon) { return; }

            toIcon(node, label, icon);
        });
    }

    function setIconMode(on) {
        iconMode = on;
        try { window.localStorage.setItem(ICONS_KEY, on ? '1' : '0'); } catch (e) { /* súkromné okno */ }

        // Vypnutie sa nerobí spätným prepisom prvkov, ale prekreslením z `ctx` —
        // panel tak nemusí pamätať, ako ktoré tlačidlo vyzeralo predtým.
        if (ctx) { render(); } else { applyIcons(); }
        clampIntoView();
    }

    // Karty menia popisy tlačidiel za behu (Zvýrazniť / Zrušiť zvýraznenie) a ďalšie
    // pridávajú až po kliknutí. Pozorovateľ drží ikony aj na nich — inak by sa
    // tlačidlo po prvom kliknutí vrátilo k textu.
    var iconsQueued = false;
    new MutationObserver(function () {
        if (!iconMode || iconsQueued) { return; }
        iconsQueued = true;
        window.requestAnimationFrame(function () {
            iconsQueued = false;
            applyIcons();
        });
    }).observe(panel, { childList: true, subtree: true, characterData: true });

    function el(tag, attrs, text) {
        var node = document.createElement(tag);
        Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
        if (text !== undefined && text !== null) { node.textContent = text; }
        return node;
    }

    /**
     * Presúvanie panela ťahaním za hlavičku.
     *
     * Prečo nie vysúvanie s odsadením stránky: panel by musel odsadiť `body`, čo na
     * weboch s fixnou hlavičkou a prvkami na `100vw` rozhodí layout — a práve tie
     * stránky administrátor prezerá. Ťahanie sa obsahu stránky nedotýka vôbec.
     *
     * Pozícia sa pamätá, aby panel po prechode na ďalšiu stránku nezaskočil naspäť
     * tam, kde prekážal.
     */
    var POS_KEY = 'sc-admin-bar-pos';

    /**
     * Ťahá sa za CHIP, nie za hlavičku panela.
     *
     * Chip je jediný prvok, ktorý je na stránke vždy — a odkedy je kotvou, drží pri
     * otvorení aj zatvorení to isté miesto. Keď sa ťahalo za hlavičku, uložená bola
     * pozícia celého panela, takže po jeho zavretí chip odskočil tam, kde bol
     * predtým vrchol panela.
     */
    var dragMoved = false;

    function enableDrag(handle) {
        var startX = 0;
        var startY = 0;
        var originX = 0;
        var originY = 0;
        var pressed = false;

        handle.addEventListener('pointerdown', function (e) {
            if (e.button !== 0) { return; }

            var rect = wrap.getBoundingClientRect();
            originX = rect.left;
            originY = rect.top;
            startX = e.clientX;
            startY = e.clientY;
            pressed = true;
            dragMoved = false;

            handle.setPointerCapture(e.pointerId);
        });

        handle.addEventListener('pointermove', function (e) {
            if (!pressed) { return; }

            var dx = e.clientX - startX;
            var dy = e.clientY - startY;

            // Kým sa ukazovateľ nepohne o pár bodov, je to stále klik. Bez tejto
            // tolerancie by sa chip nedal spoľahlivo stlačiť — drobný pohyb prstom
            // alebo myšou by z každého kliknutia spravil presun.
            if (!dragMoved && Math.abs(dx) < 4 && Math.abs(dy) < 4) { return; }

            dragMoved = true;
            handle.classList.add('dragging');
            moveTo(originX + dx, originY + dy);
        });

        function stop(e) {
            if (!pressed) { return; }
            pressed = false;
            handle.classList.remove('dragging');
            if (e && e.pointerId !== undefined && handle.hasPointerCapture(e.pointerId)) {
                handle.releasePointerCapture(e.pointerId);
            }
            if (dragMoved) {
                savePosition();
                placePanel();
            }
        }

        handle.addEventListener('pointerup', stop);
        handle.addEventListener('pointercancel', stop);
    }

    /** Drží chip celý v okne — inak by sa dal zavesiť mimo obrazovky a už nedosiahnuť. */
    function moveTo(left, top) {
        var rect = wrap.getBoundingClientRect();
        var maxLeft = window.innerWidth - rect.width - 8;
        var maxTop = window.innerHeight - rect.height - 8;

        wrap.classList.add('moved');
        wrap.style.left = Math.max(8, Math.min(left, Math.max(8, maxLeft))) + 'px';
        wrap.style.top = Math.max(8, Math.min(top, Math.max(8, maxTop))) + 'px';

        placePanel();
    }

    /**
     * Rozhodne, na ktorú stranu chipu sa panel otvorí.
     *
     * Predvolene nad chip a zarovnaný jeho pravým okrajom. Keď chip sedí pri hornom
     * okraji, panel by sa nad neho nezmestil, takže ide pod; keď sedí vľavo, zarovná
     * sa doľava, inak by vyčnieval mimo okna.
     */
    var GAP = 10;   // odstup panela od chipu (0.625rem)
    var EDGE = 12;  // odstup od okraja okna
    var MIN_H = 220;

    function placePanel() {
        var chip = toggle.getBoundingClientRect();
        var width = panel.offsetWidth || 400;

        // Volne miesto nad chipom a pod nim. Panel ide na tu stranu, kde sa toho zmesti
        // viac — a dostane presne tolko vysky, kolko tam je. Kym mu obsah nestaci,
        // ostava nizky (`height: auto`), takze bezec sa neukaze zbytocne.
        var above = chip.top - GAP - EDGE;
        var below = window.innerHeight - chip.bottom - GAP - EDGE;
        var useBelow = above < MIN_H && below > above;

        wrap.classList.toggle('below', useBelow);
        wrap.classList.toggle('alignLeft', chip.right < width + 8);

        panel.style.maxHeight = Math.max(MIN_H, useBelow ? below : above) + 'px';
    }

    function savePosition() {
        try {
            window.localStorage.setItem(POS_KEY, JSON.stringify({
                left: parseFloat(wrap.style.left) || 0,
                top: parseFloat(wrap.style.top) || 0
            }));
        } catch (e) { /* súkromné okno */ }
    }

    function restorePosition() {
        var saved = null;
        try { saved = JSON.parse(window.localStorage.getItem(POS_KEY) || 'null'); } catch (e) { /* ignoruj */ }
        if (!saved) { return false; }

        moveTo(saved.left, saved.top);
        return true;
    }

    function resetPosition() {
        wrap.classList.remove('moved', 'below', 'alignLeft');
        wrap.style.left = '';
        wrap.style.top = '';
        try { window.localStorage.removeItem(POS_KEY); } catch (e) { /* ignoruj */ }
    }

    /**
     * Po rozbalení panel narastie a po zmene veľkosti okna sa môže chip ocitnúť mimo —
     * oboje sa dorovná sem.
     */
    function clampIntoView() {
        if (!wrap.classList.contains('moved')) {
            placePanel();
            return;
        }

        moveTo(parseFloat(wrap.style.left) || 0, parseFloat(wrap.style.top) || 0);
    }

    window.addEventListener('resize', clampIntoView, { passive: true });

    /**
     * Bublina s akciami pri konkrétnom mieste na stránke.
     *
     * Mechaniku drží panel, obsah si naplní karta — klik na nepreložený text má
     * ponúknuť práve ten jeden reťazec, nie zoznam všetkého, čo na stránke chýba.
     *
     * Býva vo vlastnom shadow roote, nie v tom panelovom: panel je prilepený vpravo
     * dole, bublina musí sedieť pri texte, na ktorý sa klikne.
     */
    var popHost = null;
    var popRoot = null;
    var popBox = null;
    var popAnchor = null;

    var POPOVER_STYLES = [
        BASE_STYLES,
        // `all: initial` zo spoločných štýlov prebije aj UA pravidlo pre [hidden] —
        // bez explicitného skrytia by bublina po zavretí zostala visieť na stránke.
        ':host { position: absolute; display: block; z-index: 2147483001; }',
        ':host([hidden]) { display: none !important; }',
        // `resize` potrebuje overflow iný než `visible`; `hidden` stačí a hlavička
        // pritom ostane na mieste — posúva sa len telo. Rozmer si prehliadač zapíše
        // priamo na prvok, takže raz roztiahnutá bublina ostane veľká aj pri ďalšom
        // otvorení (popBox sa recykluje) — pri dlhých blokoch obsahu je to to,
        // čo administrátor chce.
        '.pop { width: 22rem; max-width: calc(100vw - 2rem); max-height: calc(100vh - 3rem); min-width: 18rem; min-height: 8rem; resize: both; overflow: hidden; display: flex; flex-direction: column; border-radius: 0.5rem; background: #fff; color: #111827; border: 0.0625rem solid #d1d5db; box-shadow: 0 0.5rem 1.5rem rgba(0,0,0,.3); font-size: 0.875rem; line-height: 1.45; }',
        '.pop header { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.5rem 0.75rem; border-bottom: 0.0625rem solid #e5e7eb; background: #f9fafb; border-radius: 0.5rem 0.5rem 0 0; }',
        '.pop header strong { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.03em; color: #6b7280; font-weight: 600; }',
        '.pop .body { padding: 0.75rem; flex: 1 1 auto; min-height: 0; overflow: auto; }',
        '.pop .close { border: 0; background: none; cursor: pointer; font-size: 1rem; line-height: 1; color: #6b7280; padding: 0.125rem 0.25rem; }',
        '.pop .close:hover { color: #111827; }',
        '.pop .msg { padding: 0.5rem 0 0; }'
    ].join('\n');

    function openPopover(anchor, build) {
        if (!popHost) {
            popHost = document.createElement('div');
            popRoot = popHost.attachShadow({ mode: 'open' });

            var st = document.createElement('style');
            st.textContent = POPOVER_STYLES;
            popRoot.appendChild(st);

            popBox = document.createElement('div');
            popBox.className = 'pop';
            popRoot.appendChild(popBox);

            document.body.appendChild(popHost);
        }

        popAnchor = anchor;
        popBox.textContent = '';

        // Bublinu postaviť k textu ešte PRED naplnením. Karta v `build` zameriava pole
        // a nová bublina bez súradníc leží na konci <body> — prehliadač by kvôli focusu
        // odroloval na koniec stránky (stávalo sa pri prvom kliknutí, neskôr už bublina
        // mala súradnice z minula).
        var start = anchor.getBoundingClientRect();
        popHost.style.left = (window.scrollX + start.left) + 'px';
        popHost.style.top = (window.scrollY + start.bottom + 6) + 'px';

        var head = el('header');
        head.appendChild(el('strong', {}, 'Akcie'));
        var close = el('button', { type: 'button', class: 'close', 'aria-label': 'Zavrieť' }, '✕');
        close.addEventListener('click', closePopover);
        head.appendChild(close);
        popBox.appendChild(head);

        var body = el('div', { class: 'body' });
        popBox.appendChild(body);

        // Odkryť ešte pred `build`: do skrytej bubliny (pri druhom a ďalšom otvorení)
        // by focus poľa ticho nezabral.
        popHost.hidden = false;

        // Titulok bubliny si prepíše karta, keď chce.
        build(body, {
            setTitle: function (text) { head.firstChild.textContent = text; },
            close: closePopover
        });

        positionPopover();

        return popBox;
    }

    function positionPopover() {
        if (!popHost || !popAnchor || popHost.hidden) { return; }

        var rect = popAnchor.getBoundingClientRect();

        // Anchor odscrolloval preč — bublina pri ňom by visela v prázdne.
        if (rect.bottom < 0 || rect.top > window.innerHeight) {
            closePopover();
            return;
        }

        var width = popBox.offsetWidth || 352;
        var left = window.scrollX + rect.left;
        var maxLeft = window.scrollX + window.innerWidth - width - 8;
        if (left > maxLeft) { left = maxLeft; }
        if (left < window.scrollX + 8) { left = window.scrollX + 8; }

        var height = popBox.offsetHeight || 200;
        var top = window.scrollY + rect.bottom + 6;

        // Pod anchorom sa nezmestí — bublina ide nad neho.
        if (rect.bottom + height + 6 > window.innerHeight && rect.top - height - 6 > 0) {
            top = window.scrollY + rect.top - height - 6;
        }

        popHost.style.left = left + 'px';
        popHost.style.top = top + 'px';
    }

    function closePopover() {
        if (!popHost) { return; }
        popHost.hidden = true;
        popBox.textContent = '';
        popAnchor = null;
    }

    window.addEventListener('scroll', positionPopover, { passive: true });
    window.addEventListener('resize', positionPopover, { passive: true });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { closePopover(); }
    });

    // Klik mimo bubliny ju zavrie. `composedPath` preto, že cieľom môže byť prvok
    // vnútri shadow rootu, kde `contains` na hostiteľovi nestačí.
    document.addEventListener('click', function (e) {
        if (!popHost || popHost.hidden) { return; }

        var path = e.composedPath ? e.composedPath() : [e.target];
        if (path.indexOf(popHost) === -1 && path.indexOf(popAnchor) === -1) { closePopover(); }
    }, true);

    /**
     * Modálne okno panela — na to, čo sa do bubliny pri texte nezmestí.
     *
     * Bublina (`popover`) je viazaná na miesto v stránke a je úzka; úprava obsahu
     * stránky alebo sady meta polí potrebuje priestor a plnú pozornosť. Preto vlastný
     * shadow root s prekrytím: administrátor nemusí odísť z webu do adminu, ale ani
     * needituje „poslepiačky" v 22rem širokej bubline.
     *
     * Prekrytie zachytáva klik aj scroll — obsah pod ním je v tej chvíli irelevantný
     * a jeho posúvanie by modál odtrhlo od miesta, ktoré sa upravuje.
     */
    var modalHost = null;
    var modalRoot = null;
    var modalBox = null;
    var modalOnClose = null;

    var MODAL_STYLES = [
        BASE_STYLES,
        ':host { position: fixed; inset: 0; z-index: 2147483002; display: block; }',
        ':host([hidden]) { display: none !important; }',
        '.veil { position: absolute; inset: 0; background: rgba(17,24,39,.45); }',
        // `resize` funguje len pri overflow inom než `visible` — `hidden` tu aj tak
        // musí byť kvôli zaobleniu rohov. Okno je centrované transformom, takže sa
        // ťahaním rozťahuje na obe strany; to je pri obsahu na celú šírku žiaduce.
        '.box { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 34rem; max-width: calc(100vw - 2rem); max-height: calc(100vh - 3rem); min-width: 20rem; min-height: 12rem; resize: both; display: flex; flex-direction: column; border-radius: 0.75rem; background: #fff; color: #111827; box-shadow: 0 1.5rem 3rem rgba(0,0,0,.4); overflow: hidden; }',
        '.box.wide { width: 60rem; height: calc(100vh - 2rem); max-height: calc(100vh - 2rem); }',
        '.box > header { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.75rem 1rem; border-bottom: 0.0625rem solid #e5e7eb; background: #f9fafb; }',
        '.box > header strong { font-size: 0.875rem; }',
        '.box > header .sub { display: block; font-size: 0.75rem; font-weight: 400; color: #6b7280; margin-top: 0.125rem; }',
        '.box .close { border: 0; background: none; cursor: pointer; font-size: 1.125rem; line-height: 1; color: #6b7280; padding: 0.25rem 0.375rem; border-radius: 0.25rem; }',
        '.box .close:hover { background: #e5e7eb; color: #111827; }',
        '.box .body { padding: 1rem; overflow: auto; flex: 1; }',
        '.box .foot { display: flex; align-items: center; gap: 0.5rem; padding: 0.75rem 1rem; border-top: 0.0625rem solid #e5e7eb; background: #f9fafb; }',
        '.box .foot .grow { flex: 1; }',
        'button.primary { padding: 0.4375rem 0.875rem; border: 0; border-radius: 0.375rem; background: #1d4ed8; color: #fff; cursor: pointer; font-size: 0.8125rem; font-weight: 600; }',
        'button.primary:hover { background: #1a3fb0; }',
        'button.primary:disabled { opacity: .5; cursor: default; }',
        'label.f { display: block; margin-bottom: 0.875rem; }',
        'label.f > span { display: block; margin-bottom: 0.25rem; font-size: 0.6875rem; text-transform: uppercase; letter-spacing: 0.03em; color: #6b7280; font-weight: 600; }',
        'select { width: 100%; padding: 0.375rem 0.5rem; border: 0.0625rem solid #d1d5db; border-radius: 0.375rem; font-size: 0.8125rem; font-family: inherit; background: #fff; }',
        'textarea.tall { min-height: 7rem; }',
        'iframe { width: 100%; height: 100%; border: 0; display: block; }',
        '.box .note { margin: 0 0 0.75rem; padding: 0.5rem 0.6875rem; border: 0.0625rem solid #fde68a; border-radius: 0.5rem; background: #fffbeb; color: #92400e; font-size: 0.8125rem; line-height: 1.45; }',
        '.box.wide .body { padding: 0; }',
        // Editor v iframe s poznámkou nad ním: iframe vyplní zvyšok výšky.
        '.box.wide .body.withNote { display: flex; flex-direction: column; }',
        '.box.wide .body.withNote .note { flex: none; margin: 0.625rem 0.75rem; }',
        '.box.wide .body.withNote iframe { flex: 1; height: auto; min-height: 0; }'
    ].join('\n');

    /**
     * @param opts {title, subtitle, wide, build(body, api), onClose}
     *        api: {close(), footer(), setTitle(), busy(bool)}
     */
    function openModal(opts) {
        closeModal();

        if (!modalHost) {
            modalHost = document.createElement('div');
            modalRoot = modalHost.attachShadow({ mode: 'open' });

            var st = document.createElement('style');
            st.textContent = MODAL_STYLES;
            modalRoot.appendChild(st);

            document.body.appendChild(modalHost);
        }

        modalRoot.querySelectorAll('.veil, .box').forEach(function (n) { n.remove(); });

        var veil = el('div', { class: 'veil' });
        veil.addEventListener('click', closeModal);
        modalRoot.appendChild(veil);

        modalBox = el('div', { class: 'box' + (opts.wide ? ' wide' : '') });
        modalRoot.appendChild(modalBox);

        var head = el('header');
        var titleWrap = el('strong', {}, opts.title || 'Úprava');
        if (opts.subtitle) { titleWrap.appendChild(el('span', { class: 'sub' }, opts.subtitle)); }
        head.appendChild(titleWrap);

        var close = el('button', { type: 'button', class: 'close', 'aria-label': 'Zavrieť' }, '✕');
        close.addEventListener('click', closeModal);
        head.appendChild(close);
        modalBox.appendChild(head);

        var body = el('div', { class: 'body' });
        modalBox.appendChild(body);

        var foot = null;
        modalOnClose = opts.onClose || null;
        modalHost.hidden = false;

        opts.build(body, {
            close: closeModal,
            setTitle: function (text) { titleWrap.firstChild.nodeValue = text; },
            /** Pätička sa vyrobí až keď si ju obsah vypýta — čisto informatívny modál ju nemá. */
            footer: function () {
                if (!foot) {
                    foot = el('div', { class: 'foot' });
                    modalBox.appendChild(foot);
                }
                return foot;
            }
        });

        return modalBox;
    }

    function closeModal() {
        if (!modalHost || modalHost.hidden) { return; }

        modalHost.hidden = true;
        modalRoot.querySelectorAll('.veil, .box').forEach(function (n) { n.remove(); });
        modalBox = null;

        var cb = modalOnClose;
        modalOnClose = null;
        if (cb) { cb(); }
    }

    // Escape zatvára to najvrchnejšie — modál je nad bublinou aj nad panelom.
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && modalHost && !modalHost.hidden) {
            e.stopPropagation();
            closeModal();
        }
    }, true);

    /** Verejné API pre karty, ktoré si nesú vlastný JS (napr. preklady). */
    window.scAdminBar = {
        register: function (id, fn) {
            renderers[id] = fn;
            if (ctx) { render(); }
        },
        context: function () { return ctx; },
        reload: function () { ctx = null; load(); },

        /** POST na admin endpoint aj s CSRF tokenom — karty nech si ho neskladajú samy. */
        post: function (url, data) {
            var body = new FormData();
            body.append('_token', ctx ? ctx.csrf : '');
            Object.keys(data || {}).forEach(function (k) { body.append(k, data[k]); });

            return fetch(url, { method: 'POST', body: body, credentials: 'same-origin' }).then(function (res) {
                return res.json().catch(function () {
                    throw new Error('Server odpovedal nečakane (HTTP ' + res.status + ').');
                }).then(function (json) {
                    if (!res.ok) { throw new Error(json.error || ('HTTP ' + res.status)); }
                    return json;
                });
            });
        },

        /** Skratka pre karty: vytvorenie prvku bez innerHTML. */
        el: el,

        /**
         * Otvorí bublinu s akciami pri danom prvku stránky.
         *
         * `build(body, api)` naplní telo; `api.setTitle()` prepíše nadpis a
         * `api.close()` bublinu zavrie.
         */
        popover: openPopover,
        closePopover: closePopover,

        /** Modálne okno — pre úpravy, na ktoré je bublina pri texte primalá. */
        modal: openModal,
        closeModal: closeModal,

        /**
         * Prekreslí číslo na tlačidle podľa `data.badge` jednotlivých kariet.
         *
         * Karta ho volá po zmene, ktorú urobil administrátor. Celý panel sa
         * prekresliť nesmie — zavrel by otvorenú bublinu a zahodil rozpísaný text.
         */
        refreshBadge: updateBadge,

        /**
         * Oko zvýraznenia v hlavičke sekcie karty: `eye(box, {isOn, toggle, onTitle, offTitle})`.
         * `box` je telo, ktoré dostal renderer. Karta drží stav sama, oko sa podľa
         * `isOn()` prekreslí po každom prepnutí.
         */
        eye: sectionEye
    };

    function dropHint() {
        // Cookie je len signál „skús sa spýtať". Keď server odmietol, nemá zmysel,
        // aby sa stránka pýtala znova pri každom načítaní.
        document.cookie = HINT_COOKIE + '=; Max-Age=0; path=/';
    }

    function remove() {
        dropHint();
        host.remove();
    }

    function load() {
        if (loading) { return; }
        loading = true;
        showMessage('Načítavam…', false);

        var url = CONTEXT_URL
            + '?path=' + encodeURIComponent(host.dataset.path || (location.pathname + location.search))
            + '&locale=' + encodeURIComponent(document.documentElement.lang || '')
            + '&records=' + encodeURIComponent(pageRecords().join(','));

        fetch(url, { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } })
            .then(function (res) {
                var type = res.headers.get('Content-Type') || '';

                // Chybový stav sa NEskrýva za „unauthorized". Odhlásenie vyzerá inak:
                // access_control presmeruje na prihlásenie, fetch ho nasleduje a vráti
                // 200 s HTML. Keď server odpovie chybou, treba ju vidieť — inak panel
                // pri 500 ticho zmizne a nie je čo hľadať.
                if (!res.ok) {
                    throw new Error('Server odpovedal ' + res.status + '.');
                }

                if (type.indexOf('application/json') === -1) {
                    throw new Error('unauthorized');
                }

                // `res.json()` zahodí telo aj s dôvodom. Najčastejšia príčina rozbitej
                // odpovede je pritom výpis, ktorý sa dostal PRED JSON (warning alebo
                // deprecation v dev prostredí) — bez ukážky tela sa to nedá rozlíšiť.
                return res.text().then(function (body) {
                    try {
                        return JSON.parse(body);
                    } catch (err) {
                        throw new Error('Odpoveď nie je platný JSON: ' + body.slice(0, 200));
                    }
                });
            })
            .then(function (data) {
                ctx = data;
                loadSectionScripts(data.sections || []);
                render();
            })
            .catch(function (e) {
                if (e && e.message === 'unauthorized') { remove(); return; }

                // Dôvod patrí do hlášky. Samotné „nepodarilo sa" je slepá ulička:
                // pod ňou sa skrýva chyba servera, rozbitá odpoveď aj výnimka
                // z vykreslenia panela a rozlíšiť sa dajú len podľa textu.
                showMessage('Panel sa nepodarilo načítať. ' + ((e && e.message) || ''), true);
            })
            .then(function () { loading = false; });
    }

    /**
     * Záznamy vykreslené na stránke, v tvare `<modul>:<id>`.
     *
     * Server vie, aká je to routa, ale nie čo z nej vyšlo: výpis článkov skladá šablóna
     * a ďalšie dávky dopisuje JS. Zoznam preto zbiera panel z DOM a karta modulu sa
     * podľa neho rozhodne, čo ponúkne na úpravu.
     */
    function pageRecords() {
        var out = [];
        document.querySelectorAll('[data-sc-record]').forEach(function (node) {
            var ref = (node.getAttribute('data-sc-record') || '').trim();
            if (/^[a-z0-9-]{1,32}:\d{1,10}$/.test(ref) && out.indexOf(ref) === -1) { out.push(ref); }
        });

        return out.slice(0, 50);
    }

    /** Karta si môže priniesť vlastný renderer; načíta sa až keď je karta naozaj v odpovedi. */
    function loadSectionScripts(sections) {
        sections.forEach(function (sec) {
            if (!sec.script || renderers[sec.id]) { return; }
            if (document.querySelector('script[data-sc-bar="' + sec.id + '"]')) { return; }

            var s = document.createElement('script');
            s.src = sec.script;
            s.defer = true;
            s.dataset.scBar = sec.id;
            pendingScripts++;
            s.onload = s.onerror = function () {
                pendingScripts--;
                render();
            };
            document.body.appendChild(s);
        });
    }

    function showMessage(text, isError) {
        panel.textContent = '';
        panelBody.textContent = '';
        panelBody.appendChild(el('div', { class: 'msg' + (isError ? ' err' : '') }, text));
        panel.appendChild(panelBody);
        placePanel();
    }

    /**
     * Drobný zoznam „názov: hodnota" na spodku sekcie.
     *
     * Dvojice sú zabalené každá vo vlastnom `div` (v `dl` je to platné), aby sa dali
     * zalamovať do riadkov vedľa seba. Mriežka na dva stĺpce z nich robila tabuľku
     * cez celú šírku panela, ktorá pôsobila dôležitejšie než polia nad ňou.
     */
    function infoList(map) {
        var dl = el('dl', { class: 'info' });
        Object.keys(map).forEach(function (k) {
            var pair = el('div', {});
            pair.appendChild(el('dt', {}, k));
            pair.appendChild(el('dd', {}, String(map[k])));
            dl.appendChild(pair);
        });
        return dl;
    }

    function render() {
        if (!ctx) { return; }
        panel.textContent = '';
        panelBody.textContent = '';
        eyes = [];

        var head = el('div', { class: 'head' });
        head.title = 'Panel sa presúva ťahaním za tlačidlo Admin';
        head.appendChild(el('strong', {}, 'Panel administrátora'));

        // Hlavička nesie identitu panela a tri ovládacie prvky — a práve preto sú dva
        // z nich ikony. Text „na pôvodné miesto" bol vedľa nadpisu druhá veta a panel
        // pôsobil preplnene ešte skôr, než sa človek dostal k obsahu.
        var headRight = el('div', { class: 'headTools' });
        if (wrap.classList.contains('moved')) {
            var reset = el('button', { type: 'button', class: 'iconSwitch' });
            reset.title = 'Vrátiť panel na pôvodné miesto';
            reset.setAttribute('aria-label', reset.title);
            reset.style.setProperty('--sc-i', I.corner);
            reset.addEventListener('click', resetPosition);
            headRight.appendChild(reset);
        }
        var mode = el('button', { type: 'button', class: 'iconSwitch', 'aria-pressed': iconMode ? 'true' : 'false' });
        mode.title = iconMode ? 'Zobraziť v tlačidlách aj texty' : 'Zobraziť v tlačidlách len ikonky';
        mode.setAttribute('aria-label', mode.title);
        mode.style.setProperty('--sc-i', iconMode ? I.text : I.grid);
        mode.addEventListener('click', function () { setIconMode(!iconMode); });
        headRight.appendChild(mode);

        // Odkaz do adminu je ikona rovnako ako susedné prepínače — v riadku s nadpisom
        // bol jediným textom a ťahal hlavičku do šírky. Krížik ostáva za ním: zavretie
        // panela má byť posledné, kde ho človek hľadá.
        var adminLink = el('a', { href: ctx.adminUrl || '/admin' }, 'Otvoriť admin');
        toIcon(adminLink, 'Otvoriť admin', I.settings);
        headRight.appendChild(adminLink);

        // Zavrieť panel sa dalo len chipom Admin alebo Escape — a chip je po presune
        // panela kdekoľvek na obrazovke. Krížik v hlavičke robí presne to isté
        // prepnutie, len na mieste, kde ho človek hľadá.
        var close = el('button', { type: 'button', class: 'iconSwitch' });
        close.title = 'Zavrieť panel';
        close.setAttribute('aria-label', close.title);
        close.style.setProperty('--sc-i', I.close);
        close.addEventListener('click', function () { setOpen(panel.hidden); });
        headRight.appendChild(close);

        head.appendChild(headRight);

        panel.appendChild(head);
        panel.appendChild(panelBody);

        (ctx.sections || []).forEach(function (sec) {
            section(sec.id, sec.title || sec.id, sectionBadge(sec), function (box) {
                // Poradie v sekcii je vždy rovnaké: čo sa dá upraviť → čím sa to dá
                // urobiť → čo je to za záznam. Všetky tlačidlá karty idú do jednej lišty;
                // kým bol odkaz do adminu nad poľami a úprava kliknutím pod nimi, mala
                // sekcia dve lišty tlačidiel a medzi nimi zoznam.
                var actions = el('div', { class: 'actions' });

                // Editovateľné polia dodáva modul v `data.edit` a kreslí ich panel sám.
                // Vlastná kópia tohto formulára v každom module by znamenala tri miesta,
                // kde treba opraviť každú drobnosť — a tri rôzne výsledky.
                if (sec.data && sec.data.edit) { renderEditor(box, sec, actions); }

                // Výpis nemá jeden „ten" záznam — karta ich pošle viac a každý si nesie
                // vlastné polia aj vlastnú adresu na uloženie.
                if (sec.data && sec.data.records) { renderRecords(box, sec, actions); }

                // Odkazy preč zo stránky idú až za tlačidlá, ktoré robia niečo TU — odchod
                // do adminu je posledná možnosť, nie prvá ponuka. Odkaz do adminu je navyše
                // posledný aj medzi odkazmi (karta stránok posiela pred ním „Otvoriť SK
                // verziu"), takže koniec lišty je v každej karte to isté miesto.
                //
                // Ikona namiesto popisu je zámerná a nezávislá od kompaktného režimu: je to
                // tá istá akcia v každej karte, pozná sa podľa tvaru, a popis typu „Otvoriť
                // bannery v admine" inak určoval šírku celého panela.
                var isAdminLink = function (l) { return /v admine|do adminu/i.test(l.label || ''); };
                var links = (sec.links || []).slice().sort(function (a, b) {
                    return (isAdminLink(a) ? 1 : 0) - (isAdminLink(b) ? 1 : 0);
                });

                links.forEach(function (l) {
                    var link = el('a', { href: l.url, target: '_blank', rel: 'noopener' }, l.label);
                    if (isAdminLink(l)) { toIcon(link, l.label, I.link); }
                    actions.appendChild(link);
                });

                if (actions.childNodes.length) { box.appendChild(actions); }

                // Vlastný renderer karty. Keď si karta priniesla skript, ktorý sa ešte
                // načítava, vypíše sa dočasná hláška a render sa zopakuje po jeho načítaní.
                if (renderers[sec.id]) {
                    try {
                        renderers[sec.id](box, sec, window.scAdminBar);
                    } catch (e) {
                        box.appendChild(el('div', { class: 'msg err' }, 'Kartu sa nepodarilo vykresliť.'));
                    }
                } else if (sec.script && pendingScripts > 0) {
                    box.appendChild(el('div', { class: 'msg' }, 'Načítavam…'));
                }

                // Údaje o zázname idú celkom naspodok a drobným písmom — sú to
                // poznávacie znaky, nie ovládacie prvky.
                if (sec.info) { box.appendChild(infoList(sec.info)); }
            });
        });

        if (ctx.service) {
            // Sekcia sa volá „Technické údaje", nie „Stránka": vedľa karty modulu, ktorá
            // sa tiež týka tejto stránky, čítal starý názov ako druhá karta o tom istom.
            section('_service', 'Technické údaje', 0, function (box) {
                box.appendChild(infoList(ctx.service));
            }).classList.add('plain');
        }

        updateBadge();
        applyIcons();
        clampIntoView();
    }

    // ------------------------------------------------------------ úpravy obsahu

    /**
     * Zoznam editovateľných polí modulu a re¾im kliknutia priamo do stránky.
     *
     * Modul pošle popis polí (`data.edit`), panel z neho vyrobí zoznam aj modal.
     */
    /**
     * Zoznam záznamov karty — po jednom skladacom riadku na záznam.
     *
     * Polia sa kreslia tou istou funkciou ako pri jedinom zázname, takže úprava článku
     * z titulky beží presne tak ako z jeho detailu: rovnaký modal, rovnaké ukladanie
     * po poliach. Zabalené sú zámerne — štyri články po štyroch poliach je šestnásť
     * riadkov a panel by bol zase roleta.
     */
    function renderRecords(box, sec, actions) {
        var records = sec.data.records || [];

        // Texty prepínača dodáva karta — pre bannery by „označiť články“ bolo zavádzajúce.
        // Predvolené hodnoty držia pôvodné znenie pre kartu článkov.
        var labels = sec.data.pick || {};
        var onLabel = labels.on || 'Označiť články v stránke';
        var offLabel = labels.off || 'Ukončiť úpravy v stránke';

        // Zoznam polí sa kreslí len na požiadanie karty (`data.list`). Pri výpise článkov
        // by bol druhou cestou k tomu istému, len vytrhnutou z kontextu stránky; karta,
        // ktorej záznamy môžu mať prázdne polia (a tým pádom žiadnu kotvu v stránke),
        // by bez neho nemala ako tie polia vyplniť.
        if (sec.data.list) { recordList(box, records); }

        // Prepínač: po zapnutí sa záznamy na obrazovke orámujú a klik do nadpisu či perexu
        // otvorí práve to pole práve toho záznamu — rovnako, ako to robí karta prekladov
        // so zvýraznením.
        var editable = records
            .map(function (rec) { return rec.edit || {}; })
            .filter(function (edit) { return anchorsFor(edit).length; });

        if (!editable.length) {
            // Stránka síce záznamy nesie, ale ich časti nemajú kotvy — zvyčajne stará
            // šablóna výpisu bez `data-sc-field`. Pri karte so zoznamom to nie je porucha
            // (prázdny banner kotvu ani mať nemôže), takže hláška patrí len tam, kde
            // označovanie je jediná cesta k úpravám.
            if (!sec.data.list) {
                box.appendChild(el('div', { class: 'msg' }, labels.empty || 'Články na tejto stránke sa nedajú označiť.'));
            }

            return;
        }

        // Prepínač je oko v hlavičke sekcie — ide zapnúť aj pri zabalenej karte.
        sectionEye(box, {
            isOn: function () { return pickMode.active && pickMode.owner === sec.id; },
            toggle: function () {
                var on = !(pickMode.active && pickMode.owner === sec.id);
                setPickMode(on ? editable : null, sec.id);
            },
            // Poznámka záznamov (napr. článok v cudzom jazyku = automatický preklad) aj
            // do popisu oka — karta je zabalená a v jej tele by ju nikto nevidel.
            onTitle: onLabel + (editable[0] && editable[0].note ? '\n\n' + editable[0].note : ''),
            offTitle: offLabel
        });
    }

    /**
     * Záznamy karty ako skladacie riadky s poľami.
     *
     * Polia kreslí tá istá funkcia ako pri jedinom zázname, takže úprava z tohto zoznamu
     * beží presne tak ako z detailu: rovnaký modal, rovnaké ukladanie po poliach.
     * Jediný záznam sa otvára rozbalený — klik navyše by tam nemal čo skryť.
     */
    function recordList(box, records) {
        records.forEach(function (rec) {
            var edit = rec.edit || {};
            var fields = edit.fields || [];
            if (!fields.length) { return; }

            var det = el('details', { class: 'rec' });
            if (records.length === 1) { det.open = true; }

            det.appendChild(el('summary', {}, rec.label || edit.title || 'Záznam'));

            var list = el('div', { class: 'fields' });
            fields.forEach(function (field) {
                list.appendChild(fieldRow(edit, field));
            });

            det.appendChild(list);
            box.appendChild(det);
        });
    }

    function renderEditor(box, sec, actions) {
        var edit = sec.data.edit;
        var fields = edit.fields || [];

        // Poznámka pred poľami — modul do nej poví to, čo zo samotných hodnôt vidieť
        // nie je (napr. že prázdne pole neznamená prázdnu stránku).
        if (edit.note) {
            box.appendChild(el('div', {
                class: 'note'
            }, edit.note));
        }

        var list = el('div', { class: 'fields' });
        fields.forEach(function (field) {
            list.appendChild(fieldRow(edit, field));
        });
        box.appendChild(list);

        // Kliknutie do stránky je druhá cesta k tomu istému modalu: kto vie, ktorý
        // odsek chce opraviť, nemusí ho hľadať v zozname polí. Prepínač je oko
        // v hlavičke sekcie, takže sa dá zapnúť aj bez rozbalenia karty.
        if (anchorsFor(edit).length) {
            sectionEye(box, {
                isOn: function () { return pickMode.active && pickMode.owner === sec.id; },
                toggle: function () {
                    var on = !(pickMode.active && pickMode.owner === sec.id);
                    setPickMode(on ? edit : null, sec.id);
                },
                // Poznámka záznamu ide aj do popisu oka — sekcia je zabalená a v jej tele
                // by ju pred kliknutím do stránky nikto neuvidel.
                onTitle: 'Upraviť kliknutím do stránky' + (edit.note ? '\n\n' + edit.note : ''),
                offTitle: 'Ukončiť úpravy v stránke'
            });
        }
    }

    /** Riadok zoznamu: názov poľa a jeho terajšia hodnota; klik otvorí modal. */
    function fieldRow(edit, field) {
        // Výber z pevného zoznamu (stav záznamu) do modálu nepatrí: možnosti sa zmestia
        // priamo do riadku a jediné, čo by v ňom používateľ spravil, je prepnúť hodnotu
        // a potvrdiť — dva kliky a zatvorenie okna navyše za nič.
        if (field.type === 'select') { return selectRow(edit, field); }

        var row = el('button', { type: 'button', class: 'field' });
        row.appendChild(el('span', { class: 'lab' }, field.label));

        var value = el('span', { class: 'val' });
        setPreview(value, field);
        row.appendChild(value);

        row.addEventListener('click', function () {
            openFieldModal(edit, field, function () {
                setPreview(value, field);
            });
        });

        return row;
    }

    /**
     * Riadok s výberom, ktorý sa ukladá hneď po zmene.
     *
     * Riadok je `div`, nie `button` — select vnútri tlačidla je neplatné HTML a klik naň
     * by sa bil s klikom na riadok. Zápis nemá potvrdenie ani tlačidlo Zrušiť, preto sa
     * neúspešný pokus musí vrátiť na pôvodnú hodnotu: inak by v paneli svietil stav,
     * ktorý v databáze nie je.
     */
    function selectRow(edit, field) {
        var row = el('div', { class: 'field field--live' });
        row.appendChild(el('span', { class: 'lab' }, field.label));

        var input = el('select', { class: 'val' });
        input.setAttribute('aria-label', field.label);
        if (field.hint) { input.title = field.hint; }

        (field.options || []).forEach(function (o) {
            var opt = el('option', { value: String(o.value) }, o.label);
            if (String(o.value) === String(field.value)) { opt.selected = true; }
            input.appendChild(opt);
        });

        var status = el('span', { class: 'liveMsg' });

        input.addEventListener('change', function () {
            var previous = String(field.value);
            var next = input.value;

            input.disabled = true;
            status.className = 'liveMsg';
            status.textContent = 'ukladám…';

            window.scAdminBar.post(edit.saveUrl, { id: edit.id, field: field.key, value: next })
                .then(function (res) {
                    field.value = res.value !== undefined ? String(res.value) : next;
                    input.value = String(field.value);
                    input.disabled = false;
                    status.textContent = 'uložené';
                    // Potvrdenie je len na ubezpečenie; keby ostalo visieť, riadok by navzdy
                    // tvrdil niečo o poslednom zápise namiesto terajšieho stavu.
                    setTimeout(function () {
                        if (status.textContent === 'uložené') { status.textContent = ''; }
                    }, 1500);
                    applyToPage(field);
                })
                .catch(function (e) {
                    input.value = previous;
                    input.disabled = false;
                    status.className = 'liveMsg err';
                    status.textContent = e.message;
                    // Hlaska sa do riadku nezmesti cela — plne znenie zostava v tooltipe.
                    status.title = e.message;
                });
        });

        row.appendChild(input);
        row.appendChild(status);

        return row;
    }

    function setPreview(node, field) {
        var raw = field.type === 'select' ? optionLabel(field, field.value) : String(field.value || '');
        var text = raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

        // `emptyLabel` dodá modul, keď prázdne pole neznamená prázdny obsah
        // (jazyková mutácia, ktorá sa zobrazuje automatickým prekladom).
        node.textContent = text === '' ? (field.emptyLabel || 'nevyplnené') : text;
        node.classList.toggle('empty', text === '');
    }

    function optionLabel(field, value) {
        var found = (field.options || []).filter(function (o) { return String(o.value) === String(value); })[0];

        return found ? found.label : String(value || '');
    }

    /**
     * Modal s jedným poľom.
     *
     * Typ `html` sa nekreslí sem, ale do iframe s admin editorom: editor obsahu je
     * cudzí balik s vlastným CSS a vlastným bootstrapom. V shadow roote panela by
     * mu nesedelo ani meranie rozmerov, ani upload súborov — v samostatnom dokumente
     * beží presne tak, ako beží v admine.
     */
    function openFieldModal(edit, field, onSaved) {
        // Obsah aj obrázok potrebujú cudzí balík z www.starcheck.sk, a ten potrebuje
        // vlastný dokument — obidva sa preto otvárajú v iframe, nie v poli modálu.
        if (field.type === 'html' || field.type === 'image') {
            openEditorFrame(edit, field, onSaved);
            return;
        }

        openModal({
            title: field.label,
            subtitle: edit.title || '',
            build: function (body, api) {
                var input = field.type === 'select' ? el('select') :
                    field.type === 'textarea' ? el('textarea', { class: 'tall' }) :
                    el('input', { type: 'text' });

                if (field.type === 'select') {
                    (field.options || []).forEach(function (o) {
                        var opt = el('option', { value: String(o.value) }, o.label);
                        if (String(o.value) === String(field.value)) { opt.selected = true; }
                        input.appendChild(opt);
                    });
                } else {
                    input.value = field.value || '';
                }

                // Poznámka záznamu (napr. jazyková mutácia bez vlastného textu, ktorá sa
                // zobrazuje strojovým prekladom) patrí sem, nad pole. V tele sekcie ju pri
                // zabalenom paneli nikto nevidí a prázdne pole potom vyzerá ako chyba.
                if (edit.note) { body.appendChild(el('div', { class: 'note' }, edit.note)); }

                // Prázdne pole, hoci v stránke text je = text vzniká dynamicky (preklad).
                // Ukážeme ho aspoň ako placeholder, nech je jasné, čo sa prepisuje.
                if (field.type !== 'select' && !input.value) {
                    var shown = shownText(edit, field);
                    if (shown) { input.placeholder = shown; }
                }

                // Bez viditeľného popisu: názov poľa už stojí v hlavičke modálu a dvakrát
                // pod sebou vyzerá ako chyba. Pre čítačku obrazovky zostáva cez aria-label.
                input.setAttribute('aria-label', field.label);
                body.appendChild(input);

                if (field.hint) {
                    body.appendChild(el('div', { class: 'msg', style: 'padding:0 0 0.5rem;' }, field.hint));
                }

                var status = el('div', { class: 'msg', style: 'padding:0;' }, '');
                var foot = api.footer();

                var save = el('button', { type: 'button', class: 'primary' }, 'Uložiť');
                foot.appendChild(save);

                var cancel = el('button', { type: 'button', class: 'act' }, 'Zrušiť');
                cancel.addEventListener('click', api.close);
                foot.appendChild(cancel);

                foot.appendChild(el('div', { class: 'grow' }));
                foot.appendChild(status);

                save.addEventListener('click', function () {
                    save.disabled = true;
                    status.textContent = 'Ukladám…';
                    status.className = 'msg';

                    window.scAdminBar.post(edit.saveUrl, { id: edit.id, field: field.key, value: input.value })
                        .then(function (res) {
                            field.value = res.value !== undefined ? res.value : input.value;
                            if (onSaved) { onSaved(); }
                            applyToPage(field);
                            api.close();
                        })
                        .catch(function (e) {
                            save.disabled = false;
                            status.textContent = e.message;
                            status.className = 'msg err';
                        });
                });

                if (field.type === 'text') {
                    input.addEventListener('keydown', function (e) {
                        if (e.key === 'Enter') { save.click(); }
                    });
                }

                input.focus();
            }
        });
    }

    /**
     * Editor obsahu v iframe.
     *
     * Uloženie riadi stránka vo vnútri — panel sa o jej formulár nestará, len počká
     * na správu `sc-admin-bar:saved`. Tak sa dá editor v admine meniť bez toho, aby
     * sa musel meniť aj panel.
     */
    function openEditorFrame(edit, field, onSaved) {
        var url = field.editorUrl;
        if (!url) { return; }

        var frame = el('iframe', { src: url, title: field.label });
        var contentWidth = field.type === 'html' ? pageWidthOf(edit, field) : 0;

        var listener = function (event) {
            if (!event.data || event.source !== frame.contentWindow || event.origin !== location.origin) { return; }

            // Editor ohlásil, koľko z okna zaberajú jeho okraje a posuvník. Až teraz sa
            // dá okno nastaviť tak, aby editačná plocha mala presne šírku obsahu na webe.
            // Strop `max-width` z CSS ostáva — na úzkej obrazovke sa okno len oreže.
            if (event.data.type === 'sc-admin-bar:chrome') {
                if (contentWidth > 0 && modalBox && event.data.chrome >= 0) {
                    modalBox.style.width = Math.ceil(contentWidth + event.data.chrome) + 'px';
                }
                return;
            }

            if (event.data.type !== 'sc-admin-bar:saved') { return; }

            field.value = event.data.value || field.value;
            if (onSaved) { onSaved(); }
            closeModal();
            // Obsah stránky prekresliť z DOM nejde: prechádza filtrami, prekladom aj
            // liip filtrami. Jediné poctivé zobrazenie výsledku je nové načítanie.
            location.reload();
        };

        window.addEventListener('message', listener);

        openModal({
            title: field.label,
            subtitle: edit.title || '',
            wide: true,
            onClose: function () { window.removeEventListener('message', listener); },
            build: function (body) {
                if (edit.note) {
                    body.classList.add('withNote');
                    body.appendChild(el('div', { class: 'note' }, edit.note));
                }
                body.appendChild(frame);
            }
        });

        // Odhad, kým editor nabehne a ohlási presné okraje — nech okno neskočí z 60rem
        // na plnú šírku až po sekunde.
        if (contentWidth > 0) {
            modalBox.style.width = Math.ceil(contentWidth + 80) + 'px';
        }
    }

    /**
     * Šírka, ktorú má obsah poľa na webe (px), alebo 0, keď sa kotva v stránke nenájde.
     *
     * Kotva býva `display: contents` bez vlastného boxu — vtedy rozhoduje najširšie
     * z jej detí, rovnako ako pri označovaní v režime úprav.
     */
    /** Text, ktorý má pole práve teraz v stránke (napr. strojový preklad), alebo ''. */
    function shownText(edit, field) {
        if (!field.anchor) { return ''; }

        var text = '';
        pickRoots(edit).forEach(function (root) {
            var node = text ? null : root.querySelector(field.anchor);
            if (node) { text = (node.textContent || '').replace(/\s+/g, ' ').trim(); }
        });

        return text.length > 200 ? text.slice(0, 200) + '…' : text;
    }

    function pageWidthOf(edit, field) {
        if (!field.anchor) { return 0; }

        var width = 0;

        pickRoots(edit).forEach(function (root) {
            var node = root.querySelector(field.anchor);
            if (!node || width > 0) { return; }

            boxesFor(node).forEach(function (box) {
                width = Math.max(width, box.getBoundingClientRect().width);
            });
        });

        return width;
    }

    /**
     * Premietne uloženú hodnotu rovno do stránky, nech je zmena vidno bez reloadu.
     *
     * Týka sa len polí, ktoré majú v stránke kotvu (nadpis, perex). Meta polia
     * a stav žiadnu nemajú a menia sa len v admine.
     */
    function applyToPage(field) {
        if (!field.anchor) { return; }

        var nodes = document.querySelectorAll(field.anchor);
        Array.prototype.forEach.call(nodes, function (node) {
            node.textContent = field.value || '';
        });
    }

    // ------------------------------------------------- re¾im úprav kliknutím

    /**
     * Zvýraznenie editovateľných miest a klik, ktorý otvorí ich pole.
     *
     * Kotvy nesie samotná stránka v `data-sc-edit` — práve preto, že len šablóna vie,
     * kde končí nadpis a kde začína obsah. Selektorom naslepo (napr. prvé `h1`) by
     * panel na každom profile trafil niečo iné.
     */
    var pickMode = { active: false, owner: null, marks: [], handler: null };

    var PICK_STYLE_ID = 'sc-admin-bar-pick';

    function anchorsFor(edit) {
        return (edit.fields || []).filter(function (f) {
            return f.anchor && pickRoots(edit).some(function (root) { return root.querySelector(f.anchor); });
        });
    }

    /**
     * Zapne úpravy kliknutím priamo do stránky.
     *
     * Berie jeden záznam (detail stránky alebo článku) aj celý zoznam (výpis článkov
     * na titulke). Pri výpise má každý záznam v stránke vlastný výsek — `edit.scope` —
     * a jeho kotvy platia len v ňom; bez toho by klik do nadpisu tretieho článku
     * ukladal do prvého, lebo selektor `[data-sc-field="…"]` sedí na všetky.
     */
    function setPickMode(edits, owner) {
        clearPickMode();
        if (!edits) { return; }

        var list = (Array.isArray(edits) ? edits : [edits]).filter(Boolean);
        if (!list.length) { return; }

        pickMode.active = true;
        // Ktorá sekcia úpravy zapla — podľa toho svieti jej oko a zhasnú ostatné.
        pickMode.owner = owner || null;

        injectPickStyle();

        list.forEach(function (edit) {
            markedAnchors(edit).forEach(function (hit) {
                var targets = boxesFor(hit.node);

                if (!targets.length) {
                    // Kotva bez vlastného boxu, ktorá nemá ani deti-prvky (holý text
                    // v `display: contents`). Tu je zmena sadzby menšie zlo než pole,
                    // ktoré z označenia ticho vypadne.
                    hit.node.classList.add('sc-admin-bar-box');
                    targets = [hit.node];
                }

                targets.forEach(function (node, index) {
                    node.classList.add('sc-admin-bar-editable');

                    // Menovka patrí len prvému boxu — na každom odseku perexu by z nej
                    // bola tapeta. Klikateľné sú pritom všetky, vedú do toho istého poľa.
                    if (index === 0) { node.dataset.scEditLabel = hit.field.label; }

                    pickMode.marks.push({ node: node, edit: hit.edit, field: hit.field });
                });
            });
        });

        // Jeden poslucháč na dokumente, nie na každej kotve.
        //
        // Kotvy sú do seba vnorené — obsah stránky obsahuje aj jej nadpis. Poslucháč
        // na každej z nich by pri kliknutí do nadpisu spustil oba a vyhral by ten
        // vonkajší, teda nesprávny. `closest()` vyberie tú najhlbšiu, čiže presne tú,
        // na ktorú administrátor ukázal — a zároveň povie, ktorému záznamu patrí.
        pickMode.handler = function (event) {
            var node = event.target && event.target.closest
                ? event.target.closest('.sc-admin-bar-editable')
                : null;
            if (!node) { return; }

            var hit = null;
            pickMode.marks.forEach(function (m) { if (m.node === node) { hit = m; } });
            if (!hit) { return; }

            event.preventDefault();
            event.stopPropagation();
            openFieldModal(hit.edit, hit.field, null);
        };

        document.addEventListener('click', pickMode.handler, true);
    }

    /**
     * Prvky, na ktoré sa dá označenie reálne nakresliť.
     *
     * Zvyčajne je to sama kotva. Keď ale nemá vlastný box (`display: contents`), vráti
     * jej deti: kotva nemá rozmery, nekreslí sa na ňu rámik ani sa nedá trafiť kliknutím,
     * ale jej deti to všetko majú.
     *
     * Jednoduchšie by bolo vrátiť jej box cez `display: block` — a presne to tu kedysi
     * bolo. Lenže tým sa mení sadzba stránky: perex článku je vo výpise `display: contents`
     * práve preto, aby jeho odseky boli priamymi položkami flexu `.ArticleContentText`.
     * Ako blok sa z odsekov stanú obyčajné deti, ich zvislé okraje sa začnú zlučovať
     * (32 px medzi odstavcami spadne na 16 px) a označený článok má odrazu iné medzery
     * než neoznačený. Označenie nesmie prekresliť stránku, ktorú má pomôcť upraviť.
     *
     * @return Element[] prázdne pole = kotva nemá box ani použiteľné deti
     */
    function boxesFor(node) {
        if (window.getComputedStyle(node).display !== 'contents') { return [node]; }

        return Array.prototype.filter.call(node.children, function (kid) {
            return window.getComputedStyle(kid).display !== 'contents';
        });
    }

    /**
     * Prvky stránky, ktoré patria poliam záznamu.
     *
     * @return list<{node: Element, edit: object, field: object}>
     */
    function markedAnchors(edit) {
        var out = [];

        pickRoots(edit).forEach(function (root) {
            (edit.fields || []).forEach(function (field) {
                if (!field.anchor) { return; }

                Array.prototype.forEach.call(root.querySelectorAll(field.anchor), function (node) {
                    out.push({ node: node, edit: edit, field: field });
                });
            });
        });

        return out;
    }

    /** Výsek stránky, v ktorom kotvy záznamu platia. Bez `scope` je to celý dokument. */
    function pickRoots(edit) {
        if (!edit.scope) { return [document]; }

        return Array.prototype.slice.call(document.querySelectorAll(edit.scope));
    }

    function clearPickMode() {
        pickMode.marks.forEach(function (mark) {
            mark.node.classList.remove('sc-admin-bar-editable', 'sc-admin-bar-box');
            delete mark.node.dataset.scEditLabel;
        });

        if (pickMode.handler) { document.removeEventListener('click', pickMode.handler, true); }

        pickMode = { active: false, owner: null, marks: [], handler: null };

        var style = document.getElementById(PICK_STYLE_ID);
        if (style) { style.remove(); }
    }

    /** Štýl musí ísť do hlavného dokumentu — zvýraznené sú prvky samotnej stránky. */
    function injectPickStyle() {
        if (document.getElementById(PICK_STYLE_ID)) { return; }

        var style = document.createElement('style');
        style.id = PICK_STYLE_ID;
        style.textContent = [
            '.sc-admin-bar-editable { outline: 0.125rem dashed #1d4ed8; outline-offset: 0.25rem; cursor: pointer; position: relative; }',
            // `!important` je tu nutné: prebíja sa profilové `display: contents`, ktoré
            // má vyššiu špecificitu (`.colArticleContent .gridArticleContent .articlePerex`).
            // Platí len počas úprav a len na prvkoch, ktorým JS triedu pridal.
            '.sc-admin-bar-box { display: block !important; }',
            '.sc-admin-bar-editable:hover { outline-style: solid; background: rgba(29,78,216,.06); }',
            '.sc-admin-bar-editable[data-sc-edit-label]::after { content: "\u270E " attr(data-sc-edit-label); position: absolute; top: 0; right: 0; transform: translateY(-100%); padding: 0.125rem 0.375rem; background: #1d4ed8; color: #fff; font: 600 0.6875rem/1.4 system-ui, sans-serif; border-radius: 0.25rem 0.25rem 0 0; pointer-events: none; z-index: 5; }'
        ].join('\n');

        document.head.appendChild(style);
    }

    /**
     * Jedna skladacia sekcia panela.
     *
     * Každý modul dostane vlastnú sekciu, ktorú sa dá zabaliť. Panel s prekladmi,
     * stránkou aj článkom naraz je inak roleta na tri obrazovky, v ktorej je to
     * podstatné — tlačidlo, ktoré práve hľadám — vždy mimo výhľadu.
     *
     * Sekcia sa vytvára VŽDY zabalená a stav sa nepamätá. Panel je pomôcka, nie
     * pracovná plocha: otvorený sa rozťahuje cez pol obrazovky a prekrýva práve to, čo
     * si administrátor prišiel pozrieť. Zoznam zabalených hlavičiek sa prečíta na jeden
     * pohľad; čo sa dá robiť bez rozbalenia (zvýraznenie v stránke), je priamo v hlavičke.
     */
    function section(id, title, count, build) {
        var box = el('div', { class: 'sec' });

        var head = el('button', { type: 'button', class: 'secHead', 'aria-expanded': 'false' });
        head.dataset.scSection = id;
        head.appendChild(el('span', { class: 'caret', 'aria-hidden': 'true' }, '\u25B8'));
        head.appendChild(el('span', { class: 'name' }, title));
        if (count > 0) { head.appendChild(el('span', { class: 'count' }, String(count))); }

        // Hlavička je riadok: tlačidlo sekcie + nástroje na konci (oko zvýraznenia).
        // Nástroje nesmú byť v tlačidle — button do buttonu vnoriť nejde.
        var row = el('div', { class: 'secRow' });
        row.appendChild(head);
        row.appendChild(el('span', { class: 'secTools' }));
        box.appendChild(row);

        var body = el('div', { class: 'secBody' });
        body.hidden = true;
        box.appendChild(body);

        build(body);

        head.addEventListener('click', function () {
            setSectionOpen(box, head, body, body.hidden);
        });

        panelBody.appendChild(box);

        return box;
    }

    function setSectionOpen(box, head, body, open) {
        body.hidden = !open;
        box.classList.toggle('open', open);
        head.setAttribute('aria-expanded', open ? 'true' : 'false');
        clampIntoView();
    }

    /**
     * Oká zvýraznenia v hlavičkách sekcií. Stav nedrží oko, ale karta (`isOn()`), a po
     * každom prepnutí sa prekreslia všetky: úpravy kliknutím sú v stránke len jedny
     * naraz, takže zapnutie pri článkoch musí zhasnúť oko pri banneroch.
     */
    var eyes = [];

    /**
     * Prepínač zvýraznenia v stránke ako ikona oka na konci hlavičky sekcie.
     *
     * Je v hlavičke, nie v tele, aby sa dal použiť aj pri zabalenej sekcii.
     *
     * @param body telo sekcie (to, čo dostane `build` aj renderer karty)
     * @param opts {isOn(): bool, toggle(): void, onTitle: string, offTitle: string}
     *        `onTitle` popisuje zapnutie (oko je vypnuté), `offTitle` vypnutie
     */
    function sectionEye(body, opts) {
        var tools = body && body.parentNode ? body.parentNode.querySelector('.secTools') : null;
        if (!tools) { return null; }

        // `tone` rozlíši viac ôk v jednej hlavičke farbou (preklady: žlté/modré ako značky).
        var btn = el('button', { type: 'button', class: 'iconSwitch eye' + (opts.tone ? ' tone-' + opts.tone : '') });
        var eye = {
            btn: btn,
            refresh: function () {
                var on = !!opts.isOn();
                var label = on ? (opts.offTitle || 'Zrušiť zvýraznenie') : (opts.onTitle || 'Zvýrazniť v stránke');
                btn.setAttribute('aria-pressed', on ? 'true' : 'false');
                btn.title = label;
                btn.setAttribute('aria-label', label);
                btn.style.setProperty('--sc-i', on ? I.eye : I.eyeOff);
            }
        };

        btn.addEventListener('click', function () {
            opts.toggle();
            refreshEyes();
        });

        eyes.push(eye);
        tools.appendChild(btn);
        eye.refresh();

        return eye;
    }

    function refreshEyes() {
        eyes = eyes.filter(function (eye) { return eye.btn.isConnected; });
        eyes.forEach(function (eye) { eye.refresh(); });
    }

    function sectionBadge(sec) {
        return sec.data && typeof sec.data.badge === 'number' ? sec.data.badge : 0;
    }

    /** Číslo na tlačidle hlási, koľko vecí na stránke čaká na pozornosť. */
    function updateBadge() {
        var count = 0;
        ((ctx && ctx.sections) || []).forEach(function (sec) {
            if (sec.data && typeof sec.data.badge === 'number') { count += sec.data.badge; }
        });

        toggle.textContent = 'Admin';
        if (count > 0) { toggle.appendChild(el('span', { class: 'badge' }, String(count))); }
    }

    function setOpen(open) {
        panel.hidden = !open;
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) { clampIntoView(); }
        try { window.localStorage.setItem(STORE_KEY, open ? '1' : '0'); } catch (e) { /* súkromné okno */ }
        if (open && !ctx) { load(); }
    }

    toggle.addEventListener('click', function () {
        // Ťahanie končí tiež udalosťou click — bez tejto poistky by sa panel pri
        // každom presune otvoril alebo zavrel.
        if (dragMoved) {
            dragMoved = false;
            return;
        }
        setOpen(panel.hidden);
    });

    toggle.title = 'Kliknite pre otvorenie, ťahaním presuniete panel';
    enableDrag(toggle);

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !panel.hidden) { setOpen(false); }
    });

    restorePosition();

    var wasOpen = '0';
    try { wasOpen = window.localStorage.getItem(STORE_KEY) || '0'; } catch (e) { /* súkromné okno */ }

    if (wasOpen === '1') {
        setOpen(true);
    } else {
        // Aj v zbalenom stave sa dáta načítajú, nech je na tlačidle vidno počet
        // nepreložených reťazcov bez toho, aby ho musel niekto otvárať.
        load();
    }
})();
