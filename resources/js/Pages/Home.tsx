import { Deferred, Link, usePage } from '@inertiajs/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { money } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Article, Meta, ProductSummary, SharedProps } from '@/types';

type Props = {
    meta: Meta;
    featuredProducts: ProductSummary[];
    materialsSeen: Record<string, { slug: string; name: string } | null>;
    total: number;
    /** Deferred: undefined until loaded after the first paint. */
    articles?: Article[];
};

const IMG = '/assets/img/v3';

/** Position in 1440 px design pixels; see .v3-art in habi-v3.css. */
/**
 * `sizes` for hero art drawn `w` design units wide: the canvas scales with the viewport
 * (--u-art) up to 1920 px, so the art is w/1440 of the viewport, capped at w * 4/3 px.
 */
const artSizes = (w: number) => `(min-width: 1920px) ${Math.round((w * 4) / 3)}px, ${+((w / 14.4).toFixed(2))}vw`;

const at = (x: number, y: number, w: number, h: number, extra: Record<string, number> = {}) =>
    ({ '--x': x, '--y': y, '--w': w, '--h': h, ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [`--${k}`, v])) }) as CSSProperties;

// Hero collage behind the white panel (grayscale, under a 90% white veil).
const COLLAGE: { src: string; box: [number, number, number, number]; flip?: boolean }[] = [
    { src: 'hero-collage-1', box: [835, -5, 764, 509] },
    { src: 'hero-collage-2', box: [0, 0, 431, 324] },
    { src: 'hero-collage-3', box: [0, 310, 413, 310] },
    { src: 'hero-collage-4', box: [431, -5, 341, 256] },
    { src: 'hero-collage-1', box: [624, 504, 816, 544] },
    { src: 'hero-collage-5', box: [717, 376, 324, 407] },
    { src: 'hero-collage-6', box: [772, 176, 139, 200], flip: true },
    { src: 'hero-collage-7', box: [-17, 579, 670, 444] },
    { src: 'hero-collage-7', box: [431, 250, 341, 226] },
    { src: 'hero-collage-8', box: [350, 324, 367, 262] },
    { src: 'hero-collage-9', box: [772, 0, 141, 176] },
];

// The four framed words around the bag: card box, label offset and parallax depth
// (how far the card drifts against the pointer; see useHeroParallax).
const CARDS: { key: string; box: [number, number, number, number]; label: [number, number]; depth: number }[] = [
    { key: 'fiber', box: [81, 162, 350, 262], label: [11, 171], depth: 0.8 },
    { key: 'local', box: [913, 162, 354, 217], label: [160, 125], depth: 0.55 },
    { key: 'craft', box: [207, 548, 215, 251], label: [28, 0], depth: 1 },
    { key: 'artist', box: [1032, 455, 317, 398], label: [22, -3], depth: 0.7 },
];

// Meet the weavers: an orange textured panel behind each offset photo. `depth` sets how far
// the photo drifts against its panel on scroll (see .v3-weavers__collage in habi-v3.css).
const WEAVER_PHOTOS: { back: string; backBox: [number, number, number, number]; photo: string; box: [number, number, number, number]; depth: number; focus?: string }[] = [
    { back: 'texture-orange-5', backBox: [63, 143, 474, 266], photo: 'weavers-photo-2', box: [104, 51, 466, 309], depth: 0.5 },
    { back: 'texture-orange-4', backBox: [664, 0, 267, 401], photo: 'weavers-photo-1', box: [619, 45, 267, 401], depth: 0.3 },
    { back: 'texture-orange-3', backBox: [980, 88, 371, 281], photo: 'weavers-photo-3', box: [1016, 42, 371, 281], depth: 0.6 },
    { back: 'texture-orange-2', backBox: [300, 446, 283, 356], photo: 'weavers-photo-4', box: [262, 486, 283, 356], depth: 0.35 },
    { back: 'texture-orange-1', backBox: [619, 528, 507, 314], photo: 'weavers-photo-5', box: [664, 486, 507, 314], depth: 0.45, focus: '50% 17%' },
];

// Materials and origin carousel: artwork id (as in StorefrontController::MATERIAL_FIBERS),
// its fiber and the tilted chips. The faded side swatches are the previous and next slides.
const MATERIALS: { id: string; fiber: string; chips: { src: string; style: CSSProperties }[] }[] = [
    {
        id: 'fiber',
        fiber: 'tikog',
        chips: [
            { src: 'chip-1', style: { right: '2%', top: '106%', width: 'calc(180 * var(--u))', aspectRatio: '180 / 128', borderRadius: 16, transform: 'rotate(7.9deg)' } },
            { src: 'chip-2', style: { left: '4%', top: '125%', width: 'calc(211.7 * var(--u))', aspectRatio: '212 / 203', borderRadius: 28, transform: 'rotate(-9.92deg)' } },
        ],
    },
    {
        id: 'strip',
        fiber: 'buri',
        chips: [
            { src: 'chip-3', style: { left: '6%', top: '108%', width: 'calc(178.6 * var(--u))', aspectRatio: '179 / 238', borderRadius: 39, transform: 'rotate(-11.28deg)' } },
            { src: 'texture-orange-2', style: { right: '3%', top: '120%', width: 'calc(201.6 * var(--u))', aspectRatio: '201 / 252', borderRadius: 25, transform: 'rotate(16.25deg)' } },
        ],
    },
    {
        id: 'yarn',
        fiber: 'pandan',
        chips: [
            { src: 'chip-4', style: { left: '5%', top: '118%', width: 'calc(302.4 * var(--u))', aspectRatio: '303 / 216', borderRadius: 35, transform: 'rotate(-14.02deg)' } },
            { src: 'texture-orange-1', style: { right: '3%', top: '104%', width: 'calc(218.9 * var(--u))', aspectRatio: '1', borderRadius: 32, transform: 'rotate(13.17deg)' } },
        ],
    },
    {
        id: 'loom',
        fiber: 'abaca',
        chips: [{ src: 'texture-orange-3', style: { right: '3%', top: '98%', width: 'calc(302.4 * var(--u))', aspectRatio: '305 / 231', borderRadius: 41, transform: 'rotate(14.12deg)' } }],
    },
];

const Chevron = ({ flip }: { flip?: boolean }) => (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
        <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

/**
 * One fiber at a time. The faded swatches either side are the previous and next
 * fibers and act as controls; the side arrows, swipe and the arrow keys also move it.
 */
function MaterialsCarousel({ materialsSeen, onActiveChange }: { materialsSeen: Props['materialsSeen']; onActiveChange: (index: number) => void }) {
    const { t } = useT();
    const [active, setActive] = useState(0);
    useEffect(() => onActiveChange(active), [active, onActiveChange]);
    const [direction, setDirection] = useState<'next' | 'prev'>('next');
    const swipeStart = useRef<number | null>(null);
    const total = MATERIALS.length;
    const neighbour = (offset: number) => MATERIALS[(active + offset + total) % total];
    const go = (index: number, dir: 'next' | 'prev') => {
        setDirection(dir);
        setActive((index + total) % total);
    };
    const step = (offset: 1 | -1) => go(active + offset, offset === 1 ? 'next' : 'prev');

    const material = MATERIALS[active];
    const prev = neighbour(-1);
    const next = neighbour(1);
    const seen = materialsSeen[material.id];
    const name = (item: (typeof MATERIALS)[number]) => t(`fiber.${item.fiber}`);

    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            step(event.key === 'ArrowRight' ? 1 : -1);
        }
    };
    const onPointerDown = (event: PointerEvent) => {
        swipeStart.current = event.pointerType === 'mouse' ? null : event.clientX;
    };
    const onPointerUp = (event: PointerEvent) => {
        if (swipeStart.current === null) return;
        const delta = event.clientX - swipeStart.current;
        swipeStart.current = null;
        if (Math.abs(delta) > 40) step(delta < 0 ? 1 : -1);
    };

    return (
        <div className="v3-carousel" role="region" aria-roledescription={t('home.carousel')} aria-label={t('home.materials_carousel')} onKeyDown={onKeyDown}>
            <article
                className="v3-band"
                data-dir={direction}
                aria-roledescription={t('home.slide')}
                aria-labelledby={`material-${material.id}`}
                aria-describedby="material-count"
            >
                <div className="v3-band__frame" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => (swipeStart.current = null)}>
                    <button type="button" className="v3-band__side v3-band__side--left" onClick={() => step(-1)} aria-label={t('home.material_prev', { name: name(prev) })} tabIndex={-1}>
                        <img src={`${IMG}/material-${prev.id}.webp`} alt="" loading="lazy" decoding="async" />
                    </button>
                    <img key={material.id} className="v3-band__main" src={`${IMG}/material-${material.id}.webp`} alt="" loading="lazy" decoding="async" draggable={false} />
                    <button type="button" className="v3-band__side v3-band__side--right" onClick={() => step(1)} aria-label={t('home.material_next', { name: name(next) })} tabIndex={-1}>
                        <img src={`${IMG}/material-${next.id}.webp`} alt="" loading="lazy" decoding="async" />
                    </button>
                    {material.chips.map((chip) => (
                        <img key={`${material.id}-${chip.src}`} className="v3-band__chip" style={chip.style} src={`${IMG}/${chip.src}.webp`} alt="" loading="lazy" decoding="async" />
                    ))}
                </div>
                <button type="button" className="v3-carousel__arrow v3-carousel__arrow--prev" onClick={() => step(-1)} aria-label={t('home.material_prev', { name: name(prev) })}>
                    <Chevron />
                </button>
                <button type="button" className="v3-carousel__arrow v3-carousel__arrow--next" onClick={() => step(1)} aria-label={t('home.material_next', { name: name(next) })}>
                    <Chevron flip />
                </button>
                {seen && (
                    <Link prefetch href={`/product/${seen.slug}`} className="v3-pill v3-band__action">
                        {t('home.view_product', { name: seen.name })}
                    </Link>
                )}
                {/* Every fiber's copy shares one grid cell, so the block is always as tall as the
                    longest description and the dots below never move. Only the active one shows. */}
                <div className="v3-band__copies">
                    {MATERIALS.map((item) => (
                        <div key={item.id} className={`v3-band__copy${item.id === material.id ? ' is-active' : ''}`} aria-hidden={item.id === material.id ? undefined : true}>
                            <h3 id={`material-${item.id}`} className="v3-band__name v3-gradient-text v3-gradient-text--on-warm">
                                {name(item)}
                            </h3>
                            <p className="v3-band__line">{t(`home.material.${item.fiber}`)}</p>
                        </div>
                    ))}
                </div>
            </article>
            <p id="material-count" className="sr-only" aria-live="polite">
                {name(material)}, {t('home.slide_of', { n: active + 1, total })}
            </p>
        </div>
    );
}

/**
 * Scroll progress of an element through the viewport as --parallax on it: -1 as it enters at
 * the bottom, 0 when centred, 1 as it leaves at the top. A scroll listener rather than CSS
 * scroll-driven animations, which Firefox does not support. Off for reduced motion.
 */
function useParallax<T extends HTMLElement>() {
    const ref = useRef<T>(null);
    useEffect(() => {
        const element = ref.current;
        if (!element || matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return;
        }
        let frame = 0;
        const update = () => {
            frame = 0;
            const box = element.getBoundingClientRect();
            const progress = ((innerHeight - box.top) / (innerHeight + box.height)) * 2 - 1;
            element.style.setProperty('--parallax', Math.max(-1, Math.min(1, progress)).toFixed(3));
        };
        const schedule = () => {
            frame ||= requestAnimationFrame(update);
        };
        update();
        addEventListener('scroll', schedule, { passive: true });
        addEventListener('resize', schedule);
        return () => {
            removeEventListener('scroll', schedule);
            removeEventListener('resize', schedule);
            cancelAnimationFrame(frame);
        };
    }, []);
    return ref;
}

/**
 * Hero card parallax, after apple.com/go/iwd2020: the pointer's place in the viewport (-1 to 1
 * on each axis) eases into --px / --py on the canvas, and each card drifts against it by its
 * --depth. The card under the pointer gets data-lit, which lights its word. Hit-testing by
 * card box rather than :hover, because the bag and the weave art lie over parts of the cards.
 * Mouse only; reduced motion keeps the light but not the drift.
 */
function useHeroParallax<T extends HTMLElement>() {
    const ref = useRef<T>(null);
    useEffect(() => {
        const root = ref.current;
        if (!root) {
            return;
        }
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const cards = [...root.querySelectorAll<HTMLElement>('.v3-hero__card')];
        const target = { x: 0, y: 0 };
        const current = { x: 0, y: 0 };
        let frame = 0;
        let lit: HTMLElement | null = null;
        const draw = () => {
            current.x += (target.x - current.x) * 0.08;
            current.y += (target.y - current.y) * 0.08;
            root.style.setProperty('--px', current.x.toFixed(4));
            root.style.setProperty('--py', current.y.toFixed(4));
            const settled = Math.abs(target.x - current.x) < 0.001 && Math.abs(target.y - current.y) < 0.001;
            frame = settled ? 0 : requestAnimationFrame(draw);
        };
        const light = (card: HTMLElement | null) => {
            if (card === lit) {
                return;
            }
            lit?.removeAttribute('data-lit');
            card?.setAttribute('data-lit', '');
            lit = card;
        };
        const move = (event: globalThis.PointerEvent) => {
            if (event.pointerType !== 'mouse') {
                return;
            }
            const { clientX: x, clientY: y } = event;
            light(
                cards.find((card) => {
                    const box = card.getBoundingClientRect();
                    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
                }) ?? null,
            );
            target.x = (x / innerWidth) * 2 - 1;
            target.y = (y / innerHeight) * 2 - 1;
            if (!still) {
                frame ||= requestAnimationFrame(draw);
            }
        };
        const leave = () => {
            light(null);
            target.x = target.y = 0;
            if (!still) {
                frame ||= requestAnimationFrame(draw);
            }
        };
        root.addEventListener('pointermove', move);
        root.addEventListener('pointerleave', leave);
        return () => {
            root.removeEventListener('pointermove', move);
            root.removeEventListener('pointerleave', leave);
            cancelAnimationFrame(frame);
        };
    }, []);
    return ref;
}

/**
 * Scroll-driven depth for the home page.
 * - The hero scrolls at three quarters speed (--hero-lag) and Meet the weavers slides up over it;
 *   once the weavers section reaches the top of the screen the lag stops and everything scrolls
 *   normally.
 * - --reveal fades and lifts each section below the hero in, timed by its heading: 0 while the
 *   heading is below the viewport, easing to 1 once it has climbed 35% of the screen (or once
 *   the section's bottom is on screen, so the last section always finishes).
 * - --bg-shift holds the journal paper back by a fifth of its section's distance from the
 *   viewport centre, so the paper lags the cards on it.
 * A scroll listener because Firefox lacks CSS scroll timelines; a MutationObserver catches the
 * deferred journal section mounting later. The container gets .is-scroll-fx only when this runs,
 * so nothing sticks or moves without JS or with reduced motion.
 */
function useScrollDepth<T extends HTMLElement>() {
    const ref = useRef<T>(null);
    useEffect(() => {
        const root = ref.current;
        if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return;
        }
        let frame = 0;
        const update = () => {
            frame = 0;
            const hero = root.querySelector<HTMLElement>(':scope > .v3-hero');
            const weavers = root.querySelector<HTMLElement>(':scope > .v3-weavers');
            if (hero && weavers) {
                // The hero scrolls at three quarters speed until Meet the weavers reaches the top of
                // the screen (by then it has slid fully over the hero), then both scroll on together.
                const handover = weavers.getBoundingClientRect().top + scrollY;
                hero.style.setProperty('--hero-lag', `${(Math.min(scrollY, Math.max(handover, 0)) * 0.25).toFixed(1)}px`);
            }
            if (weavers) {
                // Line the weavers' own checker up with the page's, so its edges cannot show.
                weavers.style.setProperty('--checker-y', `${(root.getBoundingClientRect().top - weavers.getBoundingClientRect().top).toFixed(1)}px`);
            }
            for (const section of root.querySelectorAll<HTMLElement>(':scope > section:not(.v3-hero)')) {
                const box = section.getBoundingClientRect();
                if (box.bottom < -innerHeight || box.top > innerHeight * 2) {
                    continue;
                }
                // Time the fade by the heading where the user sees it (rise included), not by the
                // section edge: the sections have different amounts of space above their headings.
                const headingTop = (section.querySelector('h2') ?? section).getBoundingClientRect().top;
                const entered = box.bottom <= innerHeight ? 1 : Math.max(0, Math.min(1, (innerHeight - headingTop) / (innerHeight * 0.35)));
                const reveal = 1 - (1 - entered) ** 2;
                const fromCentre = box.top + box.height / 2 - innerHeight / 2;
                section.style.setProperty('--reveal', reveal.toFixed(3));
                section.style.setProperty('--bg-shift', `${(fromCentre * -0.2).toFixed(1)}px`);
            }
        };
        const schedule = () => {
            frame ||= requestAnimationFrame(update);
        };
        update();
        root.classList.add('is-scroll-fx');
        const mounts = new MutationObserver(schedule);
        mounts.observe(root, { childList: true });
        addEventListener('scroll', schedule, { passive: true });
        addEventListener('resize', schedule);
        return () => {
            root.classList.remove('is-scroll-fx');
            mounts.disconnect();
            removeEventListener('scroll', schedule);
            removeEventListener('resize', schedule);
            cancelAnimationFrame(frame);
        };
    }, []);
    return ref;
}

type Point = [number, number];

/** Where an element sits inside `root`, from offsets, so the scroll-in rise (a transform) is ignored. */
function offsetIn(element: HTMLElement, root: HTMLElement) {
    let x = 0;
    let y = 0;
    for (let node: HTMLElement | null = element; node && node !== root; node = node.offsetParent as HTMLElement | null) {
        x += node.offsetLeft;
        y += node.offsetTop;
    }
    return { x, y, w: element.offsetWidth, h: element.offsetHeight };
}

/** A smooth curve through the points (Catmull-Rom as cubic Béziers), leaving the first point straight down. */
function curveThrough(points: Point[]) {
    const at = (i: number): Point => points[Math.max(0, Math.min(points.length - 1, i))];
    const before: Point = [points[0][0], points[0][1] - 240];
    let d = `M${points[0][0]} ${points[0][1]}`;
    for (let i = 0; i < points.length - 1; i++) {
        const p0 = i === 0 ? before : at(i - 1);
        const [p1, p2, p3] = [at(i), at(i + 1), at(i + 2)];
        d += `C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`;
    }
    return d;
}

/**
 * The orange-gold swoosh from the materials band down to the last featured bag, drawn as one
 * blurred stroke so every part matches and joins. It is measured from the page, not drawn to a
 * fixed size: it starts in the band, sweeps across it in a different direction for each material
 * (`lead`, crossfaded on change), meets an anchor at the foot of the materials section, then winds
 * behind each bag photo in turn to the last one. Same colours and blur as the Figma band waves.
 */
function GlowRibbon({ lead }: { lead: number }) {
    // The svg finds the page from itself: a parent's ref is not attached yet when this effect first runs.
    const svgRef = useRef<SVGSVGElement>(null);
    const [geometry, setGeometry] = useState<{ width: number; top: number; height: number; leads: string[]; trail: string; stroke: number } | null>(null);
    useLayoutEffect(() => {
        const root = svgRef.current?.parentElement;
        if (!root) {
            return;
        }
        let frame = 0;
        const measure = () => {
            frame = 0;
            const band = root.querySelector<HTMLElement>('.v3-band__frame');
            const materials = root.querySelector<HTMLElement>('.v3-materials');
            const photos = [...root.querySelectorAll<HTMLElement>('.v3-bag__media')];
            if (!band || !materials || photos.length === 0) {
                setGeometry(null);
                return;
            }
            const width = root.clientWidth;
            const stroke = Math.max(90, Math.min(180, width * 0.09));
            const bandBox = offsetIn(band, root);
            const start = bandBox.y + bandBox.h * 0.45;
            const foot = offsetIn(materials, root);
            const anchor: Point = [width * 0.5, foot.y + foot.h];
            const span = anchor[1] - start;
            let stops: Point[] = photos.map((photo) => {
                const box = offsetIn(photo, root);
                return [box.x + box.w / 2, box.y + box.h / 2];
            });
            // One column (phones): the photos line up, so swing the trail from side to side.
            const xs = stops.map(([x]) => x);
            if (Math.max(...xs) - Math.min(...xs) < width * 0.1) {
                stops = stops.map(([x, y], i) => [x + (i % 2 ? 1 : -1) * width * 0.28, y]);
            }
            const top = start - stroke * 3;
            const bottom = stops[stops.length - 1][1] + stroke * 3;
            const shift = (d: string) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x: string, y: string) => `${(+x).toFixed(1)} ${(+y - top).toFixed(1)}`);
            const [w, y0, h] = [width, start, span];
            const end = `S${anchor[0]} ${anchor[1] - h * 0.18} ${anchor[0]} ${anchor[1]}`;
            // One sweep per material, every one ending straight down into the anchor.
            const leads = [
                `M${w * 1.08} ${y0}C${w * 0.7} ${y0 + h * 0.05} ${w * 0.12} ${y0 + h * 0.3} ${w * 0.28} ${y0 + h * 0.62}${end}`,
                `M${-w * 0.08} ${y0}C${w * 0.3} ${y0 + h * 0.05} ${w * 0.88} ${y0 + h * 0.28} ${w * 0.72} ${y0 + h * 0.62}${end}`,
                `M${-w * 0.08} ${y0 + h * 0.5}C${w * 0.25} ${y0 + h * 0.15} ${w * 0.72} ${y0 - h * 0.05} ${w * 0.9} ${y0 + h * 0.38}${end}`,
                `M${w * 1.08} ${y0 + h * 0.45}C${w * 0.78} ${y0 + h * 0.08} ${w * 0.32} ${y0 - h * 0.02} ${w * 0.14} ${y0 + h * 0.4}${end}`,
            ].map(shift);
            setGeometry({ width, top, height: bottom - top, leads, trail: shift(curveThrough([anchor, ...stops])), stroke });
        };
        const schedule = () => {
            frame ||= requestAnimationFrame(measure);
        };
        measure();
        const resize = new ResizeObserver(schedule);
        resize.observe(root);
        const mounts = new MutationObserver(schedule);
        mounts.observe(root, { childList: true, subtree: true });
        return () => {
            resize.disconnect();
            mounts.disconnect();
            cancelAnimationFrame(frame);
        };
    }, []);

    if (!geometry) {
        return <svg ref={svgRef} className="v3-ribbon" width="0" height="0" aria-hidden="true" focusable="false" />;
    }
    const { width, top, height, leads, trail, stroke } = geometry;
    return (
        <svg ref={svgRef} className="v3-ribbon" style={{ top }} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
            <defs>
                <linearGradient id="v3-ribbon-fill" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
                    <stop stopColor="#FFE600" />
                    <stop offset="0.336538" stopColor="#FF9100" />
                    <stop offset="0.740385" stopColor="#FF9A00" />
                    <stop offset="1" stopColor="#FFE600" />
                </linearGradient>
                <filter id="v3-ribbon-blur" filterUnits="userSpaceOnUse" x={-width * 0.2} y="0" width={width * 1.4} height={height} colorInterpolationFilters="sRGB">
                    <feGaussianBlur stdDeviation={stroke * 0.33} />
                </filter>
            </defs>
            <g filter="url(#v3-ribbon-blur)" fill="none" stroke="url(#v3-ribbon-fill)" strokeWidth={stroke} strokeLinecap="round">
                {leads.map((d, index) => (
                    <path key={index} className={`v3-ribbon__lead${index === lead % leads.length ? ' is-active' : ''}`} d={d} />
                ))}
                <path d={trail} />
            </g>
        </svg>
    );
}

/**
 * Habi home (R1), Figma HABI v3: hero, meet the weavers, materials and
 * origin, the bags, the Heritage Journal and the closing call to the
 * collection. Copy and products come from the catalog; artwork is static.
 */
export default function Home({ meta, featuredProducts, materialsSeen, articles }: Props) {
    const { t } = useT();
    const { appName } = usePage<SharedProps>().props;
    const weaversCollage = useParallax<HTMLDivElement>();
    const heroCanvas = useHeroParallax<HTMLDivElement>();
    const home = useScrollDepth<HTMLDivElement>();
    const [material, setMaterial] = useState(0);

    return (
        <StorefrontLayout meta={meta} activeNav="discover">
            <div ref={home} className="v3 v3-home">
                <section className="v3-hero" aria-labelledby="hero-h">
                    <div ref={heroCanvas} className="v3-hero__canvas" aria-hidden="true">
                        <div className="v3-hero__collage">
                            {COLLAGE.map((item, index) => (
                                <img key={index} className={`v3-art${item.flip ? ' is-flipped' : ''}`} style={at(...item.box)} src={`${IMG}/${item.src}.webp`} alt="" decoding="async" />
                            ))}
                            <div className="v3-hero__veil" />
                            {CARDS.map((card) => (
                                <div key={card.key} className="v3-art v3-hero__card" style={at(...card.box, { lx: card.label[0], ly: card.label[1], depth: card.depth })}>
                                    <img src={`${IMG}/hero-card-${card.key}.webp`} alt="" decoding="async" />
                                    <span>{t(`home.card.${card.key}`)}</span>
                                </div>
                            ))}
                        </div>
                        <img className="v3-art" style={at(539, 778, 377, 158)} src={`${IMG}/hero-glow.svg`} alt="" />
                        <img
                            className="v3-art v3-hero__bag"
                            style={at(393, 200, 654, 654)}
                            src={`${IMG}/hero-bag.webp`}
                            srcSet={`${IMG}/hero-bag-800w.webp 800w, ${IMG}/hero-bag.webp 1300w`}
                            sizes={artSizes(654)}
                            alt=""
                            fetchPriority="high"
                        />
                        <img
                            className="v3-art"
                            style={at(0, 639, 1440, 916)}
                            src={`${IMG}/hero-weave-bottom.webp`}
                            srcSet={`${IMG}/hero-weave-bottom-1440w.webp 1440w, ${IMG}/hero-weave-bottom-1920w.webp 1920w, ${IMG}/hero-weave-bottom.webp 2880w`}
                            sizes={artSizes(1440)}
                            alt=""
                            decoding="async"
                        />
                        <img
                            className="v3-art v3-hero__rim"
                            style={at(0, 418, 1440, 803)}
                            src={`${IMG}/hero-bayong-edge.webp`}
                            srcSet={`${IMG}/hero-bayong-edge-800w.webp 800w, ${IMG}/hero-bayong-edge.webp 1440w`}
                            sizes={artSizes(1440)}
                            alt=""
                            decoding="async"
                        />
                        <img className="v3-art" style={at(0, 0, 1440, 130)} src={`${IMG}/hero-weave-corners.webp`} alt="" decoding="async" />
                        <img className="v3-art" style={at(0, 0, 1440, 303)} src={`${IMG}/hero-weave-top.webp`} alt="" decoding="async" />
                        <svg className="v3-hero__defs" width="0" height="0" focusable="false">
                            {/* Inner shadow that makes the giant wordmark look cut into the weave. Sized to the text box so it scales with it. */}
                            <filter id="v3-giant-inset" primitiveUnits="objectBoundingBox" x="-0.05" y="-0.1" width="1.1" height="1.2">
                                <feComponentTransfer in="SourceAlpha" result="hole">
                                    <feFuncA type="table" tableValues="1 0" />
                                </feComponentTransfer>
                                <feGaussianBlur in="hole" stdDeviation="0.008 0.035" />
                                <feOffset dx="0.01" dy="0.05" result="cast" />
                                <feFlood floodColor="#3b2a14" floodOpacity="0.6" />
                                <feComposite in2="cast" operator="in" />
                                <feComposite in2="SourceAlpha" operator="in" result="shadow" />
                                <feMerge>
                                    <feMergeNode in="SourceGraphic" />
                                    <feMergeNode in="shadow" />
                                </feMerge>
                            </filter>
                        </svg>
                        <span className="v3-hero__giant">{appName}</span>
                        <img className="v3-art" style={at(-4, 956, 1447, 603)} src={`${IMG}/hero-white-fade.webp`} alt="" decoding="async" />
                        <span className="v3-hero__logo v3-gradient-text">{appName}</span>
                    </div>
                    <h1 id="hero-h" className="v3-hero__title v3-gradient-text">
                        {t('home.hero')}
                    </h1>
                </section>

                <section className="v3-weavers" aria-labelledby="weavers-h">
                    <h2 id="weavers-h" className="v3-heading">
                        <span className="v3-heading__script v3-gradient-text">{t('home.weavers_script')}</span>
                        <span className="v3-heading__main v3-gradient-text">{t('home.weavers_heading')}</span>
                    </h2>
                    <div ref={weaversCollage} className="v3-weavers__collage">
                        {WEAVER_PHOTOS.flatMap((item, index) => [
                            <img key={`b${index}`} className="v3-art is-back" style={at(...item.backBox)} src={`${IMG}/${item.back}.webp`} alt="" loading="lazy" decoding="async" />,
                            <img key={`p${index}`} className="v3-art is-photo" style={{ ...at(...item.box, { depth: item.depth }), objectPosition: item.focus }} src={`${IMG}/${item.photo}.webp`} alt="" loading="lazy" decoding="async" />,
                        ])}
                    </div>
                    <div className="v3-weavers__action">
                        <Link prefetch href="/weavers" className="v3-pill">
                            {t('home.weavers_all')}
                        </Link>
                    </div>
                </section>

                <GlowRibbon lead={material} />

                <section id="materials" className="v3-materials" aria-labelledby="mat-h">
                    <div className="v3-materials__strips" aria-hidden="true">
                        <img className="v3-materials__strip v3-materials__strip--left" src={`${IMG}/texture-orange-4.webp`} alt="" loading="lazy" />
                        <img className="v3-materials__strip v3-materials__strip--right" src={`${IMG}/texture-orange-3.webp`} alt="" loading="lazy" />
                    </div>
                    <h2 id="mat-h" className="v3-heading">
                        <span className="v3-heading__script v3-gradient-text">{t('home.materials_script')}</span>
                        <span className="v3-heading__main v3-gradient-text">{t('home.materials_heading')}</span>
                    </h2>
                    <MaterialsCarousel materialsSeen={materialsSeen} onActiveChange={setMaterial} />
                </section>

                {featuredProducts.length > 0 && (
                    <section className="v3-bags" aria-labelledby="bags-h">
                        <h2 id="bags-h" className="v3-bags__heading v3-gradient-text v3-gradient-text--on-warm">
                            {t('home.bag_heading')}
                        </h2>
                        <ul className="v3-bags__list">
                            {featuredProducts.map((product, index) => (
                                <li key={product.id} className={`v3-bag${index % 2 === 1 ? ' v3-bag--flip' : ''}`}>
                                    <div className="v3-bag__media" aria-hidden="true">
                                        <span className="v3-bag__tile">
                                            <img src={`${IMG}/${index % 2 === 1 ? 'bag-tile-right' : 'bag-tile-left'}.webp`} alt="" loading="lazy" decoding="async" />
                                        </span>
                                        <img className="v3-bag__photo" src={product.image_path} alt="" loading="lazy" decoding="async" />
                                    </div>
                                    <div className="v3-bag__text">
                                        <h3 className="v3-bag__name v3-gradient-text v3-gradient-text--on-warm">{product.name}</h3>
                                        <p className="v3-bag__price">
                                            <span className="sr-only">{t('product.price_label')} </span>
                                            {money(product.price_centavos)}
                                        </p>
                                        <Link prefetch href={`/product/${product.slug}`} className="v3-pill" aria-label={t('home.story_of', { name: product.name })}>
                                            {t('home.check_story')}
                                        </Link>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                {/* Deferred: the journal sits far below the fold, so its cards follow the first paint. */}
                <Deferred data="articles" fallback={<></>}>
                    {() =>
                        articles !== undefined &&
                        articles.length > 0 && (
                        <section className="v3-journal" aria-labelledby="journal-h">
                            <img className="v3-journal__texture" src={`${IMG}/texture-journal.webp`} alt="" aria-hidden="true" loading="lazy" decoding="async" />
                            <h2 id="journal-h" className="v3-journal__head">
                                <span className="v3-journal__from">{t('home.journal_script')}</span>
                                <span className="v3-journal__title">
                                    <span className="v3-gradient-text">{t('home.journal_heading')}</span>
                                </span>
                            </h2>
                            <ul className="v3-journal__cards">
                                {articles.map((article, index) => (
                                    <li key={article.slug} className="v3-journal-card">
                                        <img
                                            className="v3-journal-card__cover"
                                            src={article.cover_path ?? `${IMG}/journal-cover-${(index % 2) + 1}.webp`}
                                            alt=""
                                            loading="lazy"
                                            decoding="async"
                                        />
                                        {article.published_label && <p className="v3-journal-card__date">{article.published_label}</p>}
                                        <h3 className="v3-journal-card__title">{article.title}</h3>
                                        <p className="v3-journal-card__excerpt">{article.excerpt}</p>
                                        <Link prefetch href={`/journal/${article.slug}`} className="v3-pill" aria-label={t('home.read_article', { title: article.title })}>
                                            {t('home.read_this')}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                            <div className="v3-journal__all">
                                <Link prefetch href="/journal" className="v3-pill v3-pill--light">
                                    {t('home.journal_all')}
                                </Link>
                            </div>
                        </section>
                        )
                    }
                </Deferred>

                <section className="v3-finale" aria-labelledby="cta-h">
                    <img className="v3-finale__tile v3-finale__tile--left" src={`${IMG}/bag-tile-left.webp`} alt="" aria-hidden="true" loading="lazy" />
                    <img className="v3-finale__tile v3-finale__tile--right" src={`${IMG}/bag-tile-right.webp`} alt="" aria-hidden="true" loading="lazy" />
                    <h2 id="cta-h" className="v3-finale__title v3-gradient-text">
                        {t('home.finale_line1')}
                        <br />
                        {t('home.finale_line2')}
                    </h2>
                    <Link prefetch href="/products" className="v3-pill">
                        {t('home.shop')}
                    </Link>
                </section>
            </div>
        </StorefrontLayout>
    );
}
