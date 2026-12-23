const IFRAME_TYPES = new Set(['youtube', 'orbitvu']);
const PHOTOSWIPE_MODULE_URL = 'https://cdn.jsdelivr.net/npm/photoswipe@5.4.4/dist/photoswipe.esm.min.js';
const PHOTOSWIPE_CSS_URL = 'https://cdn.jsdelivr.net/npm/photoswipe@5.4.4/dist/photoswipe.css';
const PRODUCT_DETAIL_PREVIEW_FILTER = 'productDetailStage480';
const PRODUCT_DETAIL_PREVIEW_MOBILE_FILTER = 'productDetailStage560';
const PRODUCT_DETAIL_PREVIEW_2X_FILTER = 'productDetailStage1000';
const PRODUCT_DETAIL_THUMB_FILTER = 'productDetailThumb80';
const ARROW_SVG = {
    prev: `
        <svg class="keyboard-arrow-left" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
            <path d="M15.41 16.59L10.83 12L15.41 7.41L14 6L8 12L14 18L15.41 16.59Z" fill="#171717" />
        </svg>
    `,
    next: `
        <svg class="keyboard-arrow-right" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
            <path d="M8.58984 16.59L13.1698 12L8.58984 7.41L9.99984 6L15.9998 12L9.99984 18L8.58984 16.59Z" fill="#171717" />
        </svg>
    `,
    close: `
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
            <path d="M7 7L17 17" stroke="#171717" stroke-width="2" stroke-linecap="round" />
            <path d="M17 7L7 17" stroke="#171717" stroke-width="2" stroke-linecap="round" />
        </svg>
    `
};

function createIframeHtml(item) {
    const allow = item.type === 'youtube'
        ? 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture'
        : '';

    return `
        <div class="product-gallery-pswp-iframe">
            <iframe
                width="100%"
                height="100%"
                src="${item.src}"
                title="${item.alt || ''}"
                frameborder="0"
                ${allow ? `allow="${allow}"` : ''}
                allowfullscreen
            ></iframe>
        </div>
    `;
}

function createPhotoSwipeItem(item) {
    if (IFRAME_TYPES.has(item.type)) {
        return {
            html: createIframeHtml(item),
            type: 'html'
        };
    }

    const size = imageSizeCache.get(item.src);

    return {
        src: item.src,
        width: item.width || size?.width || 1200,
        height: item.height || size?.height || 1600,
        alt: item.alt
    };
}

// PhotoSwipe potrebuje skutočné rozmery originálu — bez nich použil 1200×1600 (3:4)
// a fotku na šírku vtlačil do rámika na výšku. Rozmery sa zisťujú až pri otvorení.
const imageSizeCache = new Map();

function measureImage(src) {
    if (!src || imageSizeCache.has(src)) {
        return Promise.resolve(imageSizeCache.get(src) || null);
    }

    return new Promise((resolve) => {
        const probe = new Image();
        probe.onload = () => {
            const size = { width: probe.naturalWidth, height: probe.naturalHeight };
            imageSizeCache.set(src, size);
            resolve(size);
        };
        probe.onerror = () => resolve(null);
        probe.src = src;
    });
}

function createThumbMarkup(item) {
    if (item.type === 'orbitvu') {
        return `<iframe width="100%" height="100%" src="${item.src}" frameborder="0" style="pointer-events: none;" title="${item.alt}"></iframe>`;
    }

    return `<img src="${item.thumb}" alt="${item.alt}" />`;
}

function normalizeLocalImagePath(path) {
    if (!path || typeof path !== 'string') {
        return '';
    }

    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('//')) {
        return '';
    }

    return path.startsWith('/') ? path.slice(1) : path;
}

function buildImagineUrl(path, filter) {
    const normalizedPath = normalizeLocalImagePath(path);
    if (!normalizedPath) {
        return path;
    }

    return `/media/cache/resolve/${filter}/${normalizedPath}`;
}

function updateActiveState(nodes, index) {
    Array.from(nodes).forEach((node, nodeIndex) => {
        node.classList.toggle('is-active', nodeIndex === index);
    });
}

function setLoadedState(node, isLoaded) {
    if (!node) {
        return;
    }

    node.classList.toggle('is-loaded', isLoaded);
    node.classList.toggle('is-loading', !isLoaded);
}

function bindImageLoadState(image, holder, { preserveVisible = false, onLoaded = null } = {}) {
    if (!image || !holder) {
        return;
    }

    const markLoaded = () => {
        setLoadedState(holder, true);
        if (typeof onLoaded === 'function') {
            onLoaded();
        }
    };

    if (image.complete && image.naturalWidth > 0) {
        markLoaded();
        return;
    }

    if (!preserveVisible) {
        setLoadedState(holder, false);
    }

    image.addEventListener('load', markLoaded, { once: true });
    image.addEventListener('error', markLoaded, { once: true });
}

let photoSwipeModulePromise = null;
let photoSwipeCssPromise = null;

function ensurePhotoSwipeCss() {
    if (photoSwipeCssPromise) {
        return photoSwipeCssPromise;
    }

    const existingLink = document.querySelector(`link[href="${PHOTOSWIPE_CSS_URL}"]`);
    if (existingLink) {
        photoSwipeCssPromise = Promise.resolve();
        return photoSwipeCssPromise;
    }

    photoSwipeCssPromise = new Promise((resolve, reject) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = PHOTOSWIPE_CSS_URL;
        link.onload = () => resolve();
        link.onerror = reject;
        document.head.appendChild(link);
    });

    return photoSwipeCssPromise;
}

function loadPhotoSwipeModule() {
    if (!photoSwipeModulePromise) {
        photoSwipeModulePromise = import(PHOTOSWIPE_MODULE_URL);
    }

    return photoSwipeModulePromise;
}

export function initProductGallery({ items = [] } = {}) {
    const elements = {
        gallery: document.querySelector('.product-gallery'),
        mainImage: document.getElementById('gallery-main-image'),
        mainVideo: document.getElementById('gallery-main-video'),
        mainOrbitvu: document.getElementById('gallery-main-orbitvu'),
        mainLink: document.getElementById('gallery-main-link'),
        prevButton: document.getElementById('gallery-prev'),
        nextButton: document.getElementById('gallery-next'),
        fullscreenButton: document.getElementById('gallery-fullscreen'),
        dots: document.getElementById('gallery-dots'),
        thumbs: document.getElementById('gallery-thumbs')
    };

    if (!elements.gallery || !elements.mainImage || !elements.mainVideo || !elements.mainOrbitvu || !elements.mainLink || !elements.prevButton || !elements.nextButton || !elements.fullscreenButton || !elements.dots || !elements.thumbs) {
        return {
            setItems() {}
        };
    }

    let normalizedItems = [];
    let photoSwipeItems = [];
    let activeIndex = 0;
    let hasLoadedMainImageOnce = false;
    let thumbsLayoutFrame = null;
    // sizes zo servera (téma ho môže mať iný než jadro) — fallback pre položky bez vlastného.
    const defaultMainSizes = elements.mainImage.getAttribute('sizes') || '(max-width: 767px) calc(100vw - 2rem), 496px';

    if (elements.mainImage.currentSrc || elements.mainImage.getAttribute('src')) {
        bindImageLoadState(elements.mainImage, elements.mainLink, {
            preserveVisible: true,
            onLoaded: () => {
                hasLoadedMainImageOnce = true;
            }
        });
    }

    function normalizeItems(nextItems) {
        return (nextItems ?? []).map((item) => ({
            ...item,
            type: item.type || 'image',
            preview: (item.type || 'image') === 'image' ? (item.preview || buildImagineUrl(item.src, PRODUCT_DETAIL_PREVIEW_FILTER)) : item.preview,
            previewMobile: (item.type || 'image') === 'image' ? (item.previewMobile || buildImagineUrl(item.src, PRODUCT_DETAIL_PREVIEW_MOBILE_FILTER)) : item.previewMobile,
            preview2x: (item.type || 'image') === 'image' ? (item.preview2x || buildImagineUrl(item.src, PRODUCT_DETAIL_PREVIEW_2X_FILTER)) : item.preview2x,
            thumb: (item.type || 'image') === 'image'
                ? (
                    !item.thumb ||
                    item.thumb === item.src ||
                    item.thumb.startsWith('/products/') ||
                    item.thumb.startsWith('products/')
                        ? buildImagineUrl(item.src, PRODUCT_DETAIL_THUMB_FILTER)
                        : item.thumb
                )
                : item.thumb
        }));
    }

    function updateGalleryVisibility() {
        const hasItems = normalizedItems.length > 0;
        const hasMultipleItems = normalizedItems.length > 1;

        elements.gallery.classList.toggle('product-gallery--empty', !hasItems);
        elements.prevButton.hidden = !hasMultipleItems;
        elements.nextButton.hidden = !hasMultipleItems;
        elements.dots.hidden = !hasMultipleItems;
        elements.thumbs.hidden = !hasMultipleItems;

        if (!hasItems) {
            elements.mainImage.src = '';
            elements.mainVideo.src = '';
            elements.mainOrbitvu.src = '';
            setLoadedState(elements.mainLink, true);
        }
    }

    function updateThumbsLayout() {
        const isScrollable = elements.thumbs.scrollWidth > elements.thumbs.clientWidth + 1;
        elements.thumbs.classList.toggle('is-centered', !isScrollable);
    }

    function scrollThumbsToActive(index) {
        if (elements.thumbs.classList.contains('is-centered')) {
            elements.thumbs.scrollLeft = 0;
            return;
        }

        const activeThumb = elements.thumbs.children[index];
        const maxLeft = Math.max(0, elements.thumbs.scrollWidth - elements.thumbs.clientWidth);

        if (!activeThumb) {
            return;
        }

        const thumbsRect = elements.thumbs.getBoundingClientRect();
        const thumbRect = activeThumb.getBoundingClientRect();
        const thumbCenter = elements.thumbs.scrollLeft + (thumbRect.left - thumbsRect.left) + (thumbRect.width / 2);
        const targetLeft = thumbCenter - (elements.thumbs.clientWidth / 2);

        elements.thumbs.scrollTo({
            left: Math.max(0, Math.min(targetLeft, maxLeft)),
            behavior: 'smooth'
        });
    }

    function scheduleThumbsSync(index = activeIndex) {
        if (thumbsLayoutFrame !== null) {
            window.cancelAnimationFrame(thumbsLayoutFrame);
        }

        thumbsLayoutFrame = window.requestAnimationFrame(() => {
            thumbsLayoutFrame = null;
            updateThumbsLayout();
            scrollThumbsToActive(index);
        });
    }

    function renderMain(index) {
        const item = normalizedItems[index];
        if (!item) {
            return;
        }

        const isImage = item.type === 'image';
        const isYoutube = item.type === 'youtube';
        const isOrbitvu = item.type === 'orbitvu';

        activeIndex = index;

        elements.mainImage.hidden = !isImage;
        if (isImage) {
            // srcset/sizes nesie položka zo šablóny (public/_galleryMainImage.twig, téma ho
            // môže prepísať) — zhodné s <img> aj s preloadom v hlavičke. Atribúty sa menia
            // len pri skutočnej zmene: prvé vykreslenie by inak prepísalo obrázok zo
            // servera a LCP by sa sťahoval nanovo, bez fetchpriority a mimo preloadu.
            const nextSrc = item.preview || item.src;
            const nextSrcset = item.srcset ?? (item.preview2x
                ? `${nextSrc} 480w, ${item.previewMobile || nextSrc} 560w, ${item.preview2x} 1000w`
                : '');
            const nextSizes = item.sizes || defaultMainSizes;
            if (elements.mainImage.getAttribute('srcset') !== nextSrcset) {
                elements.mainImage.srcset = nextSrcset;
            }
            if (elements.mainImage.getAttribute('sizes') !== nextSizes) {
                elements.mainImage.sizes = nextSizes;
            }
            if (elements.mainImage.getAttribute('src') !== nextSrc) {
                elements.mainImage.src = nextSrc;
            }
            bindImageLoadState(elements.mainImage, elements.mainLink, {
                preserveVisible: true,
                onLoaded: () => {
                    hasLoadedMainImageOnce = true;
                }
            });
        } else {
            elements.mainImage.src = '';
            elements.mainImage.srcset = '';
            elements.mainImage.sizes = '';
            setLoadedState(elements.mainLink, true);
        }
        elements.mainImage.alt = item.alt;

        elements.mainVideo.hidden = !isYoutube;
        elements.mainVideo.src = isYoutube ? item.src : '';
        elements.mainVideo.title = item.alt;

        elements.mainOrbitvu.hidden = !isOrbitvu;
        elements.mainOrbitvu.src = isOrbitvu ? item.src : '';
        elements.mainOrbitvu.title = item.alt;

        elements.mainLink.href = item.src;
        elements.mainLink.dataset.index = String(index);
        elements.mainLink.dataset.type = item.type;
        elements.fullscreenButton.hidden = !IFRAME_TYPES.has(item.type);

        updateActiveState(elements.thumbs.children, index);
        updateActiveState(elements.dots.children, index);
        scheduleThumbsSync(index);
    }

    async function openPhotoSwipe(index) {
        if (!normalizedItems.length) {
            return;
        }

        const isMeasurable = (item) => item && !IFRAME_TYPES.has(item.type);
        const [{ default: PhotoSwipe }] = await Promise.all([
            loadPhotoSwipeModule(),
            ensurePhotoSwipeCss(),
            isMeasurable(normalizedItems[index]) ? measureImage(normalizedItems[index].src) : null
        ]);
        photoSwipeItems = normalizedItems.map(createPhotoSwipeItem);

        const pswp = new PhotoSwipe({
            dataSource: photoSwipeItems,
            index,
            bgOpacity: 1,
            showHideAnimationType: 'fade',
            mainClass: 'product-gallery-pswp',
            arrowPrevSVG: ARROW_SVG.prev,
            arrowNextSVG: ARROW_SVG.next,
            closeSVG: ARROW_SVG.close,
            closeTitle: 'Close',
            arrowPrevTitle: 'Previous',
            arrowNextTitle: 'Next'
        });

        pswp.on('change', () => {
            renderMain(pswp.currIndex);
        });

        let isClosed = false;
        pswp.on('destroy', () => {
            isClosed = true;
        });

        pswp.init();

        normalizedItems.forEach((item, itemIndex) => {
            if (!isMeasurable(item) || imageSizeCache.has(item.src)) {
                return;
            }
            measureImage(item.src).then((size) => {
                if (!size || isClosed) {
                    return;
                }
                photoSwipeItems[itemIndex] = createPhotoSwipeItem(item);
                pswp.refreshSlideContent(itemIndex);
            });
        });
    }

    function rebuildControls() {
        elements.dots.innerHTML = '';
        elements.thumbs.innerHTML = '';

        normalizedItems.forEach((item, index) => {
            const dotButton = document.createElement('button');
            dotButton.type = 'button';
            dotButton.className = 'product-gallery-dot';
            dotButton.setAttribute('aria-label', `Go to image ${index + 1}`);
            dotButton.addEventListener('click', () => renderMain(index));
            elements.dots.appendChild(dotButton);

            const thumbButton = document.createElement('button');
            thumbButton.type = 'button';
            thumbButton.className = 'product-gallery-thumb is-loading';
            thumbButton.setAttribute('aria-label', item.alt || '');
            thumbButton.innerHTML = createThumbMarkup(item);
            thumbButton.addEventListener('click', () => renderMain(index));
            const thumbImage = thumbButton.querySelector('img');
            bindImageLoadState(thumbImage, thumbButton);
            if (!thumbImage) {
                setLoadedState(thumbButton, true);
            }
            elements.thumbs.appendChild(thumbButton);
        });
    }

    function setItems(nextItems = []) {
        normalizedItems = normalizeItems(nextItems);
        photoSwipeItems = normalizedItems.map(createPhotoSwipeItem);
        activeIndex = 0;
        rebuildControls();
        updateGalleryVisibility();

        if (!normalizedItems.length) {
            return;
        }

        renderMain(0);
        scheduleThumbsSync(0);
    }

    window.addEventListener('resize', () => {
        scheduleThumbsSync(activeIndex);
    });
    elements.prevButton.addEventListener('click', () => renderMain((activeIndex - 1 + normalizedItems.length) % normalizedItems.length));
    elements.nextButton.addEventListener('click', () => renderMain((activeIndex + 1) % normalizedItems.length));
    elements.fullscreenButton.addEventListener('click', () => openPhotoSwipe(activeIndex));
    elements.mainLink.addEventListener('click', (event) => {
        event.preventDefault();
        openPhotoSwipe(Number(elements.mainLink.dataset.index || 0));
    });

    setItems(items);

    return {
        setItems
    };
}
