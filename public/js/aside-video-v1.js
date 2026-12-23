/**
 * Videá v bočnom paneli sa načítajú až po kliknutí.
 *
 * Šablóna vykreslí náhľad z YouTube ako odkaz na video (`a[data-yt]`). Bez
 * JavaScriptu ho odkaz otvorí na YouTube; s ním sa na mieste náhľadu vloží
 * prehrávač a rovno sa spustí. Prehrávač ide z youtube-nocookie.com — cookies
 * YouTube tak nevznikajú ani po spustení, kým si človek nepozrie video priamo tam.
 *
 * Video v mriežke dostane `is-playing`; CSS ho roztiahne na celú šírku panela,
 * lebo v polovičnom stĺpci by sa pozerať nedalo.
 */
(function () {
    'use strict';

    if (window.__asideVideoBound) {
        return;
    }
    window.__asideVideoBound = true;

    document.addEventListener('click', function (event) {
        var link = event.target.closest ? event.target.closest('a[data-yt]') : null;
        if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1) {
            return;
        }

        var id = link.getAttribute('data-yt');
        if (!/^[\w-]{6,20}$/.test(id)) {
            return;
        }
        event.preventDefault();

        var iframe = document.createElement('iframe');
        iframe.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
        iframe.title = link.getAttribute('data-yt-title') || 'YouTube video';
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
        iframe.allowFullscreen = true;
        iframe.className = 'asideVideo__frame';

        var figure = link.closest('.asideVideo');
        if (figure) {
            figure.classList.add('is-playing');
        }
        link.replaceWith(iframe);
        iframe.focus();
    });
})();
