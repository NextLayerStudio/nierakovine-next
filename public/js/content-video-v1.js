/**
 * Videá v obsahu stránok a článkov (markup skladá ContentVideoFilter).
 *
 * YouTube: náhľad je odkaz na video (`a[data-video-yt]`). Bez JavaScriptu ho otvorí
 * na YouTube; s ním sa na mieste náhľadu vloží prehrávač z youtube-nocookie.com
 * a rovno sa spustí.
 *
 * Vlastné MP4: filter nechá `<video controls>` a skryté tlačidlo. Až tu sa ovládanie
 * schová a tlačidlo ukáže — bez JS ostane video normálne ovládateľné. Po kliknutí
 * sa ovládanie vráti a video sa spustí.
 *
 * Vlastné atribúty (`data-video-yt`, nie `data-yt`), aby sa nestretol so skriptom
 * videí v bočnom paneli, ktorý počúva na celom dokumente.
 */
(function () {
    'use strict';

    if (window.__contentVideoBound) {
        return;
    }
    window.__contentVideoBound = true;

    function initFiles(root) {
        root.querySelectorAll('.contentVideo--file:not(.is-ready)').forEach(function (figure) {
            var video = figure.querySelector('video');
            var start = figure.querySelector('.contentVideo__start');
            if (!video || !start) {
                return;
            }
            figure.classList.add('is-ready');
            video.controls = false;
            start.hidden = false;
            video.addEventListener('play', function () {
                figure.classList.add('is-playing');
                video.controls = true;
            });
        });
    }

    document.addEventListener('click', function (event) {
        if (!event.target.closest) {
            return;
        }

        var start = event.target.closest('.contentVideo__start');
        if (start) {
            var video = start.closest('.contentVideo').querySelector('video');
            if (video) {
                video.controls = true;
                video.play();
                video.focus();
            }
            return;
        }

        var link = event.target.closest('a[data-video-yt]');
        if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1) {
            return;
        }
        var id = link.getAttribute('data-video-yt');
        if (!/^[\w-]{6,20}$/.test(id)) {
            return;
        }
        event.preventDefault();

        var iframe = document.createElement('iframe');
        iframe.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
        iframe.title = link.getAttribute('data-video-title') || 'YouTube video';
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
        iframe.allowFullscreen = true;
        iframe.className = 'contentVideo__frame';

        link.closest('.contentVideo').classList.add('is-playing');
        link.replaceWith(iframe);
        iframe.focus();
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { initFiles(document); });
    } else {
        initFiles(document);
    }

    // Články dočítané tlačidlom „Zobraziť ďalšie" prichádzajú do DOM neskôr.
    if ('MutationObserver' in window) {
        // Karusely menia DOM neustále — kontrola raz za snímok, nie pri každej zmene.
        var pending = false;
        new MutationObserver(function () {
            if (pending) {
                return;
            }
            pending = true;
            requestAnimationFrame(function () {
                pending = false;
                initFiles(document);
            });
        }).observe(document.body, { childList: true, subtree: true });
    }
})();
