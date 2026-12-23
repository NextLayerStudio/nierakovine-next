/**
 * POZOR: tento súbor musí zostať v modules/_shared/assets/js/, nie v public/js/.
 * public/js je build-output — scripts/build-js.ps1 na začiatku zmaže všetky ploché
 * .js/.css/.map a nanovo ich naskladá z modulových assetov. Keď tu súbor nebol,
 * clean rebuild ho odstránil a admin.twig potom načítaval neexistujúci /js/admin-slugify.js.
 */
/**
 * AdminSlugify — tlačidlo, ktoré z iného poľa vygeneruje URL slug.
 *
 * Kontrakt v šablóne:
 *   <button type="button" class="icon-btn js-slugify"
 *           data-slug-source="{{ form.title.vars.id }}"
 *           data-slug-target="{{ form.url.vars.id }}">…ikona…</button>
 *
 * Výsledok obsahuje len malé písmená a-z, číslice a pomlčky. Diakritika sa
 * rozloží cez NFD a spojky sa zahodia, takže „Řádové záležitosti“ → „radove-zalezitosti“.
 *
 * Voliteľne `data-slug-mode="path"` pre HIERARCHICKÉ cesty (modul pages má routy typu
 * `/o-spolku/historie/odkaz-predchudcu`). Vtedy sa prepíše len posledný segment a časť
 * pred posledným lomítkom ostane nedotknutá — obyčajný slugify by lomítka zožral
 * a z `/o-spolku/historie` by spravil `o-spolku-historie`, čím by stránku presunul.
 * Keď je pole prázdne, použije sa `data-slug-prefix` (napr. „/“).
 *
 * Delegované na document — funguje aj pre polia doplnené do DOM neskôr.
 */
(function () {
    'use strict';

    // đ a ł sa cez NFD nerozložia (nie sú písmeno + diakritika, ale samostatné znaky).
    var EXTRA = { 'đ': 'd', 'Đ': 'd', 'ł': 'l', 'Ł': 'l', 'ß': 'ss', 'æ': 'ae', 'ø': 'o' };

    function slugify(text) {
        var s = String(text == null ? '' : text);

        s = s.replace(/[đĐłŁßæø]/g, function (ch) { return EXTRA[ch] || ch; });

        if (s.normalize) {
            s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
        }

        return s
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')   // všetko ostatné (medzery, interpunkcia) na pomlčku
            .replace(/-{2,}/g, '-')        // viac pomlčiek za sebou zlúčiť
            .replace(/^-+|-+$/g, '');      // orezať pomlčky na krajoch
    }

    document.addEventListener('click', function (e) {
        var btn = e.target.closest('.js-slugify');
        if (!btn) { return; }

        e.preventDefault();

        var source = document.getElementById(btn.dataset.slugSource);
        var target = document.getElementById(btn.dataset.slugTarget);
        if (!source || !target) { return; }

        var slug = slugify(source.value);
        if (slug === '') { return; }   // prázdny nadpis → nemazať to, čo už v URL je

        if (btn.dataset.slugMode === 'path') {
            var current = String(target.value || '');
            var cut = current.lastIndexOf('/');
            // Prefix aj s lomítkom: '/o-spolku/historie' → '/o-spolku/'.
            // Prázdne pole nemá z čoho odvodiť rodiča, preto data-slug-prefix.
            slug = (cut >= 0 ? current.slice(0, cut + 1) : (btn.dataset.slugPrefix || '')) + slug;
        }

        target.value = slug;
        // Nech na zmenu zareagujú prípadní poslucháči (validácia, náhľad).
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.dispatchEvent(new Event('change', { bubbles: true }));
    });

    // Sprístupnené aj pre iné skripty, ktoré potrebujú rovnaké pravidlá.
    window.adminSlugify = slugify;
})();
