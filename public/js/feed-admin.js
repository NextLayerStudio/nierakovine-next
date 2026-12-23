/*
 * Obsluha admin feedov (Facebook aj Instagram).
 *
 * Jeden súbor pre oba — líšia sa len routami a pomerom výrezu, a tie prídu
 * z data-* atribútov koreňového `.feed-page`. Orez a upload rieši zdieľaný
 * widget AdminImageCrop (modules/_shared/assets/js/admin-image-crop.js).
 */
(function () {
    'use strict';

    var page = document.querySelector('.feed-page');
    if (!page) { return; }

    var cfg = {
        feed:       page.dataset.feed || 'fb',
        ratio:      page.dataset.ratio || '4x3',
        guideRatio: page.dataset.guideRatio || '',
        textBand:   page.dataset.textBand || '',
        fetch:      page.dataset.urlFetch,
        save:       page.dataset.urlSave,
        update:     page.dataset.urlUpdate,
        del:        page.dataset.urlDelete,
        redownload: page.dataset.urlRedownload,
        source:     page.dataset.urlSource,
        upload:     page.dataset.urlUpload,
        crop:       page.dataset.urlCrop
    };

    // Pomer výrezu riadi vzhľad náhľadov v zozname aj v modali. Modal je mimo
    // .feed-page, preto premennú vešiame na koreň dokumentu.
    document.documentElement.style.setProperty(
        '--feed-ratio',
        (window.AdminImageCrop ? window.AdminImageCrop.ratioValue(cfg.ratio) : 4 / 3).toFixed(6)
    );

    var modal   = document.querySelector('[data-modal]');
    var form    = modal.querySelector('[data-form]');
    var list    = page.querySelector('[data-list]');
    var msgEl   = modal.querySelector('[data-msg]');
    var noteEl  = modal.querySelector('[data-note]');
    var titleEl = modal.querySelector('[data-modal-title]');
    var saveBtn = modal.querySelector('[data-save]');
    var picImg  = modal.querySelector('[data-pic-img]');
    var picPh   = modal.querySelector('[data-pic-ph]');
    var picInfo = modal.querySelector('[data-pic-info]');
    var picUrl  = modal.querySelector('[data-pic-url]');
    var lastFocused = null;

    // ── Pomocné ──────────────────────────────────────────────────────────────────

    // Preklady prídu zo šablóny (admin/_feedI18n.twig) ako JSON: slovenský text → preložený.
    // Chýbajúci kľúč = slovenský text, takže bez bloku funguje JS ako doteraz.
    var I18N = {};
    try {
        var i18nEl = document.getElementById('feedAdminI18n');
        if (i18nEl) { I18N = JSON.parse(i18nEl.textContent) || {}; }
    } catch (e) { I18N = {}; }

    function t(text, params) {
        var out = Object.prototype.hasOwnProperty.call(I18N, text) ? I18N[text] : text;
        if (params) {
            Object.keys(params).forEach(function (k) { out = out.split(k).join(params[k]); });
        }
        return out;
    }

    /** Routy sú generované s id 0 na konci — nahradíme ho skutočným. */
    function withId(url, id) {
        return String(url).replace(/0$/, '') + id;
    }

    function localNow() {
        var d = new Date();
        return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }

    function formatDate(value) {
        var d = new Date(String(value).replace(' ', 'T'));
        if (isNaN(d)) { return value; }
        var p = function (n) { return String(n).padStart(2, '0'); };
        return p(d.getDate()) + '. ' + p(d.getMonth() + 1) + '. ' + d.getFullYear() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    }

    function post(url, data) {
        var fd = new FormData();
        Object.keys(data).forEach(function (k) { fd.append(k, data[k]); });

        return fetch(url, { method: 'POST', body: fd })
            .then(function (r) { return r.json(); })
            .then(function (d) {
                if (!d || !d.success) { throw new Error((d && d.error) || t('Požiadavka zlyhala.')); }
                return d;
            });
    }

    function setMsg(text, kind) {
        msgEl.textContent = text || '';
        msgEl.className = 'feed-modal__msg' + (kind ? ' is-' + kind : '');
    }

    function setNote(text, kind) {
        noteEl.hidden = !text;
        noteEl.textContent = text || '';
        noteEl.className = 'ai-hint feed-modal__note' + (kind ? ' is-' + kind : '');
    }

    // ── Obrázok v modali ─────────────────────────────────────────────────────────

    function pic() {
        return {
            picture: form.elements.picture.value,
            source:  form.elements.picture_source.value,
            focus:   form.elements.picture_focus.value
        };
    }

    function setPic(picture, source, focus, info) {
        form.elements.picture.value        = picture || '';
        form.elements.picture_source.value = source || '';
        form.elements.picture_focus.value  = focus || '';
        picUrl.value = picture || '';

        var has = !!picture;
        picImg.hidden = !has;
        picPh.hidden  = has;
        if (has) {
            picImg.src = picture + (picture.indexOf('?') === -1 ? '?t=' : '&t=') + Date.now();
        } else {
            picImg.removeAttribute('src');
        }

        modal.querySelector('[data-pic-crop]').hidden   = !has;
        modal.querySelector('[data-pic-remove]').hidden = !has;

        if (info) {
            picInfo.textContent = info;
        } else if (!has) {
            picInfo.textContent = t('Bez obrázka.');
        } else if (!focus) {
            picInfo.textContent = t('Obrázok zatiaľ nie je orezaný — na webe sa oreže na stred.');
        } else {
            picInfo.textContent = t('Orezané na pomer %ratio%.', { '%ratio%': cfg.ratio.replace('x', ' : ') });
        }
    }

    function openCrop(pickFile) {
        var p = pic();
        window.AdminImageCrop.open({
            feed: cfg.feed,
            ratio: cfg.ratio,
            guideRatio: cfg.guideRatio,
            // Do názvu stiahnutého súboru — `YYYY-mm-dd-<feed>-<slug-textu>-<key>`.
            label: form.elements.message.value,
            date: form.elements.published_at.value,
            textBand: cfg.textBand,
            picture: p.picture,
            source: p.source,
            focus: p.focus,
            pickFile: !!pickFile,
            sourceUrl: cfg.source,
            uploadUrl: cfg.upload,
            cropUrl: cfg.crop,
            onDone: function (r) {
                setPic(r.picture, r.source, r.focus, t('Orezané na %width%×%height% px.', { '%width%': r.width, '%height%': r.height }));
            }
        });
    }

    modal.querySelector('[data-pic-crop]').addEventListener('click', function () { openCrop(false); });
    modal.querySelector('[data-pic-upload]').addEventListener('click', function () { openCrop(true); });
    modal.querySelector('[data-pic-remove]').addEventListener('click', function () { setPic('', '', ''); });

    // Ručne vložená URL sa stiahne a oreže až pri uložení príspevku.
    picUrl.addEventListener('change', function () {
        var v = this.value.trim();
        setPic(v, '', '', v ? t('URL sa stiahne pri uložení.') : '');
    });

    // ── Modal ────────────────────────────────────────────────────────────────────

    function openModal(card) {
        lastFocused = document.activeElement;

        form.elements.id.value           = card ? card.dataset.id : '';
        form.elements.url.value          = card ? card.dataset.permalink : '';
        form.elements.message.value      = card ? card.dataset.message : '';
        form.elements.published_at.value = card ? card.dataset.published : localNow();
        setPic(card ? card.dataset.picture : '', card ? card.dataset.source : '', card ? card.dataset.focus : '');

        titleEl.textContent = card ? t('Upraviť príspevok') : t('Pridať príspevok');
        setMsg('');
        setNote(card ? '' : t('Vložte URL príspevku a kliknite na „Načítať" — text, obrázok aj dátum sa doplnia samé. Vyplniť sa dajú aj ručne.'));

        modal.hidden = false;
        modal.classList.add('is-open');
        (card ? form.elements.message : form.elements.url).focus();
    }

    function closeModal() {
        modal.classList.remove('is-open');
        modal.hidden = true;
        if (lastFocused) { lastFocused.focus(); }
    }

    page.querySelector('[data-add]').addEventListener('click', function () { openModal(null); });
    modal.addEventListener('click', function (e) {
        if (e.target === modal || e.target.hasAttribute('data-modal-close')) { closeModal(); }
    });
    document.addEventListener('keydown', function (e) {
        // Escape najprv zatvára crop editor, ktorý leží nad modálom.
        if (e.key === 'Escape' && !modal.hidden && !document.querySelector('.aic.is-open')) { closeModal(); }
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); });

    // ── Načítanie z feedu ────────────────────────────────────────────────────────

    var fetchBtn = modal.querySelector('[data-fetch]');
    fetchBtn.addEventListener('click', function () {
        var url = form.elements.url.value.trim();
        if (!url) { setNote(t('Zadajte URL príspevku.'), 'error'); return; }

        fetchBtn.disabled = true;
        fetchBtn.textContent = t('Načítavam…');
        setNote('');

        post(cfg.fetch, { url: url })
            .then(function (d) {
                form.elements.message.value = d.data.message || '';
                form.elements.published_at.value =
                    String(d.data.published_at || '').replace(' ', 'T').slice(0, 16) || localNow();
                setPic(d.data.picture || '', d.data.source || '', '');

                // Text bez obrázka je použiteľný, tak to nie je chyba uloženia — ale keď
                // sťahovanie spadlo, nech je vidieť prečo, inak to vyzerá ako príspevok bez fotky.
                if (d.data.picture) {
                    setNote('✓ ' + t('Načítané. Obrázok je stiahnutý — nastavte mu výrez tlačidlom „Upraviť výrez".'), 'ok');
                } else if (d.data.picture_error) {
                    setNote('✓ ' + t('Text načítaný, obrázok sa nepodarilo stiahnuť: %error% Nahrajte ho zo súboru tlačidlom „Upraviť výrez".',
                        { '%error%': d.data.picture_error }), 'error');
                } else {
                    setNote('✓ ' + t('Text načítaný, obrázok sa nepodarilo získať.'), 'ok');
                }
            })
            .catch(function (err) { setNote('✗ ' + err.message, 'error'); })
            .finally(function () { fetchBtn.disabled = false; fetchBtn.textContent = t('Načítať'); });
    });

    // ── Uloženie ─────────────────────────────────────────────────────────────────

    saveBtn.addEventListener('click', function () {
        var id      = form.elements.id.value;
        var url     = form.elements.url.value.trim();
        var message = form.elements.message.value.trim();
        var date    = form.elements.published_at.value.trim() || localNow();
        var p       = pic();

        if (!message)    { setMsg(t('Text príspevku nesmie byť prázdny.'), 'error'); return; }
        if (!id && !url) { setMsg(t('Pri novom príspevku treba URL.'), 'error'); return; }

        var data = {
            message: message,
            picture: p.picture,
            picture_source: p.source,
            picture_focus: p.focus,
            published_at: date.replace('T', ' ') + ':00'
        };
        // Nový príspevok berie URL ako `url` (md5 z nej je jeho kľúč), úprava ako `permalink_url`.
        data[id ? 'permalink_url' : 'url'] = url;

        saveBtn.disabled = true;
        saveBtn.textContent = t('Ukladám…');
        setMsg('');

        post(id ? withId(cfg.update, id) : cfg.save, data)
            .then(function (d) {
                if (!id) { location.reload(); return; }
                applyToCard(list.querySelector('.feed-card[data-id="' + id + '"]'), d.post);
                closeModal();
            })
            .catch(function (err) { setMsg('✗ ' + err.message, 'error'); })
            .finally(function () { saveBtn.disabled = false; saveBtn.textContent = t('Uložiť'); });
    });

    // ── Karta v zozname ──────────────────────────────────────────────────────────

    function applyToCard(card, p) {
        if (!card) { return; }

        card.dataset.message   = p.message;
        card.dataset.picture   = p.picture || '';
        card.dataset.source    = p.picture_source || '';
        card.dataset.focus     = p.picture_focus || '';
        card.dataset.permalink = p.permalink_url || '';
        card.dataset.published = String(p.published_at).replace(' ', 'T').slice(0, 16);
        card.dataset.sort      = String(p.published_at).replace(/\D/g, '').slice(0, 12);

        card.querySelector('[data-text]').textContent = p.message;
        card.querySelector('[data-date]').textContent = formatDate(p.published_at);

        var link = card.querySelector('[data-link]');
        link.href = p.permalink_url || '#';
        link.hidden = !p.permalink_url;

        renderThumb(card, p.picture || '');
        renderChip(card, p.picture || '', p.picture_focus || '');
    }

    function renderThumb(card, picture) {
        var current = card.querySelector('[data-thumb]');

        if (!picture) {
            if (current.tagName !== 'IMG') { return; }
            var ph = document.createElement('span');
            ph.className = 'feed-card__ph';
            ph.setAttribute('data-thumb', '');
            ph.textContent = '📷';
            current.replaceWith(ph);
            return;
        }

        var img = current;
        if (current.tagName !== 'IMG') {
            img = document.createElement('img');
            img.alt = '';
            img.loading = 'lazy';
            img.setAttribute('data-thumb', '');
            current.replaceWith(img);
        }
        img.src = picture + (picture.indexOf('?') === -1 ? '?t=' : '&t=') + Date.now();
    }

    function renderChip(card, picture, focus) {
        var chip = card.querySelector('[data-chip]');
        var kind, text;

        // Po uložení z editora sedí pomer vždy — orez sa práve počítal z aktuálneho
        // nastavenia, takže stav „Iný pomer" tu vzniknúť nemôže.
        if (!picture)                           { kind = 'none';   text = t('Bez obrázka'); }
        else if (picture.indexOf('http') === 0) { kind = 'remote'; text = t('Dočasná URL'); }
        else if (!focus)                        { kind = 'raw';    text = t('Neorezaný'); }
        else                                    { kind = 'ok';     text = t('Orezaný'); }

        chip.className = 'feed-chip feed-chip--' + kind;
        chip.textContent = text;
    }

    // ── Akcie v zozname ──────────────────────────────────────────────────────────

    list.addEventListener('click', function (e) {
        var btn  = e.target.closest('[data-act]');
        var card = e.target.closest('.feed-card');
        if (!btn || !card) { return; }

        var act = btn.dataset.act;
        if (act === 'edit')       { openModal(card); }
        if (act === 'crop')       { cropFromCard(card); }
        if (act === 'delete')     { removeCard(card, btn); }
        if (act === 'redownload') { redownloadCard(card, btn); }
    });

    /** Orez priamo zo zoznamu — otvorí editor a výsledok rovno uloží. */
    function cropFromCard(card) {
        window.AdminImageCrop.open({
            feed: cfg.feed,
            ratio: cfg.ratio,
            guideRatio: cfg.guideRatio,
            textBand: cfg.textBand,
            picture: card.dataset.picture,
            source: card.dataset.source,
            focus: card.dataset.focus,
            label: card.dataset.message,
            date: card.dataset.published,
            sourceUrl: cfg.source,
            uploadUrl: cfg.upload,
            cropUrl: cfg.crop,
            onDone: function (r) {
                post(withId(cfg.update, card.dataset.id), {
                    message: card.dataset.message,
                    picture: r.picture,
                    picture_source: r.source,
                    picture_focus: r.focus,
                    permalink_url: card.dataset.permalink,
                    published_at: card.dataset.published.replace('T', ' ') + ':00'
                })
                    .then(function (d) { applyToCard(card, d.post); })
                    .catch(function (err) { alert(t('Uloženie výrezu zlyhalo:') + ' ' + err.message); });
            }
        });
    }

    /**
     * Stiahne obrázok príspevku (znova) do lokálneho adresára. Server si URL nájde sám —
     * z dočasnej URL v DB, a keď je cesta lokálna, ale súbor chýba, oskenuje príspevok znova.
     */
    function redownloadCard(card, btn) {
        var label = btn.textContent;
        btn.disabled = true;
        btn.textContent = t('Sťahujem…');

        post(withId(cfg.redownload, card.dataset.id), {})
            .then(function (d) {
                card.dataset.picture = d.picture;
                card.dataset.source  = d.picture_source;
                card.dataset.focus   = '';
                renderThumb(card, d.picture);
                renderChip(card, d.picture, '');
                btn.hidden = true;
            })
            .catch(function (err) { alert(t('Stiahnutie zlyhalo:') + ' ' + err.message); })
            .finally(function () { btn.disabled = false; btn.textContent = label; });
    }

    function removeCard(card, btn) {
        if (!confirm(t('Zmazať príspevok?'))) { return; }
        btn.disabled = true;

        post(withId(cfg.del, card.dataset.id), {})
            .then(function () {
                card.remove();
                refreshCount();
            })
            .catch(function (err) {
                btn.disabled = false;
                alert(t('Mazanie zlyhalo:') + ' ' + err.message);
            });
    }

    // ── Toolbar ──────────────────────────────────────────────────────────────────

    var countEl  = page.querySelector('[data-count]');
    var emptyEl  = page.querySelector('[data-empty]');
    var filterEl = page.querySelector('[data-filter]');
    var sortEl   = page.querySelector('[data-sort]');

    function refreshCount() {
        var all = list.querySelectorAll('.feed-card');
        var shown = list.querySelectorAll('.feed-card:not([hidden])');
        countEl.textContent = shown.length === all.length
            ? '(' + all.length + ')'
            : '(' + t('%shown% z %all%', { '%shown%': shown.length, '%all%': all.length }) + ')';
        emptyEl.hidden = all.length > 0;
    }

    filterEl.addEventListener('input', function () {
        var q = this.value.trim().toLowerCase();
        list.querySelectorAll('.feed-card').forEach(function (card) {
            card.hidden = q !== '' && card.dataset.message.toLowerCase().indexOf(q) === -1;
        });
        refreshCount();
    });

    sortEl.addEventListener('change', function () {
        var dir = this.value === 'asc' ? 1 : -1;
        Array.from(list.querySelectorAll('.feed-card'))
            .sort(function (a, b) { return dir * a.dataset.sort.localeCompare(b.dataset.sort); })
            .forEach(function (card) { list.appendChild(card); });
    });

    refreshCount();
})();
