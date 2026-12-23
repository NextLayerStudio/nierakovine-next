/* GivingTuesday oznam nad titulkou: otvorenie, zatvorenie (krížik, Esc, pozadie, správa z iframe). */
(function () {
    var oznam = document.getElementById('gt-oznam');
    if (!oznam) return;
    var krizik = oznam.querySelector('.gt-oznam-krizik');
    var predtym = null;

    function otvor() {
        predtym = document.activeElement;
        oznam.hidden = false;
        document.documentElement.classList.add('gt-oznam-otvorene');
        // dva snímky, aby prechod naozaj prebehol z počiatočného stavu
        requestAnimationFrame(function () { requestAnimationFrame(function () {
            oznam.classList.add('is-otvorene');
            krizik.focus({ preventScroll: true });
        }); });
    }

    function zavri() {
        if (oznam.classList.contains('is-zatvara')) return;
        oznam.classList.add('is-zatvara');
        document.cookie = 'nr_gt_web=1; max-age=86400; path=/; samesite=lax';
        setTimeout(function () {
            oznam.hidden = true;
            oznam.classList.remove('is-otvorene', 'is-zatvara');
            document.documentElement.classList.remove('gt-oznam-otvorene');
            if (predtym && predtym.focus) predtym.focus({ preventScroll: true });
        }, 240);
    }

    [].slice.call(oznam.querySelectorAll('[data-gt-zavriet]')).forEach(function (el) {
        el.addEventListener('click', zavri);
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !oznam.hidden) zavri();
    });
    // „Pokračovať na web“ vnútri oznamu posiela správu rodičovi
    window.addEventListener('message', function (e) {
        if (e.origin === window.location.origin && e.data === 'gt-zavriet') zavri();
    });

    // domovská stránka sa najprv ukáže, oznam priletí o chvíľu po nej
    setTimeout(otvor, 500);
})();
