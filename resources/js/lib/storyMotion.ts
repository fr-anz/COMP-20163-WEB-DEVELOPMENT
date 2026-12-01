/*
 * Home story motion, ported from storefront.js. With motion allowed:
 * [data-reveal] scenes fade or wipe in once; the sticky weave stage sets
 * data-step from scroll progress; the wrapper takes the data-tone of the
 * scene at mid-viewport; the opening sets --exit as it scrolls away; and one
 * thread path is laid through the [data-thread] anchors and drawn with
 * scroll. Without motion every scene renders in its final state.
 * Returns a cleanup function.
 */
export function startStoryMotion(story: HTMLElement): () => void {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const root = document.documentElement;
    if (reducedMotion.matches || !('IntersectionObserver' in window)) {
        return () => {};
    }

    const weave = story.querySelector<HTMLElement>('[data-story-weave]');
    const steps = weave ? weave.querySelectorAll('[data-weave-step]').length : 0;
    const opening = story.querySelector<HTMLElement>('.story-open');
    const scenes = Array.from(story.children).filter((child) => child.hasAttribute('data-tone')) as HTMLElement[];
    const thread = story.querySelector<SVGSVGElement>('[data-story-thread]');
    const threadPath = thread ? thread.querySelector('path') : null;
    const anchors = story.querySelectorAll<HTMLElement>('[data-thread]');
    let threadHeight = 0;

    const revealObserver = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-in');
                    revealObserver.unobserve(entry.target);
                }
            });
        },
        { rootMargin: '0px 0px -12% 0px', threshold: 0.15 },
    );
    story.querySelectorAll('[data-reveal]').forEach((element) => revealObserver.observe(element));

    // x of the gutter between a two-column element's first two items, or
    // null when they are stacked (narrow layouts).
    const gutterX = (element: Element): number | null => {
        const items = Array.from(element.children)
            .map((child) => child.getBoundingClientRect())
            .sort((a, b) => a.left - b.left);
        if (items.length < 2 || items[1].left < items[0].right - 1) {
            return null;
        }
        return (items[0].right + items[1].left) / 2;
    };

    // Lays one smooth path through every anchor, in document order.
    const layoutThread = () => {
        if (!thread || !threadPath) {
            return;
        }
        const box = story.getBoundingClientRect();
        const width = story.clientWidth;
        const lane = 8;
        const view = window.innerHeight;
        const points: [number, number][] = [];
        anchors.forEach((anchor) => {
            const rect = anchor.getBoundingClientRect();
            const top = rect.top - box.top;
            const middle = top + rect.height / 2;
            const kind = anchor.getAttribute('data-thread');
            if (kind === 'start') {
                points.push([rect.left - box.left + rect.width / 2, top + rect.height]);
            } else if (kind === 'feed') {
                const loom = anchor.querySelector('.story-loom')?.getBoundingClientRect();
                if (loom) {
                    const x = loom.left - box.left + loom.width / 2;
                    points.push([x, top + view * 0.1], [x, top + rect.height - view * 0.1]);
                }
            } else if (kind === 'center') {
                points.push([width >= 768 ? rect.left - box.left + rect.width / 2 : lane, middle]);
            } else if (kind === 'gap') {
                const gutter = gutterX(anchor);
                points.push([gutter === null ? lane : gutter - box.left, middle]);
            } else if (kind === 'end') {
                points.push([width >= 768 ? width + 24 : lane, middle]);
            }
        });
        if (points.length < 2) {
            return;
        }
        let d = `M${points[0][0]} ${points[0][1]}`;
        for (let i = 1; i < points.length; i++) {
            const from = points[i - 1];
            const to = points[i];
            const bend = (to[1] - from[1]) / 2;
            d += ` C${from[0]} ${from[1] + bend} ${to[0]} ${to[1] - bend} ${to[0]} ${to[1]}`;
        }
        threadHeight = box.height;
        thread.setAttribute('viewBox', `0 0 ${width} ${threadHeight}`);
        threadPath.setAttribute('d', d);
    };

    let ticking = false;
    const update = () => {
        ticking = false;
        const view = window.innerHeight;

        if (weave && steps) {
            const rect = weave.getBoundingClientRect();
            const travel = rect.height - view;
            const progress = travel > 0 ? Math.min(1, Math.max(0, -rect.top / travel)) : 1;
            const step = String(Math.min(steps - 1, Math.floor(progress * steps)));
            if (weave.getAttribute('data-step') !== step) {
                weave.setAttribute('data-step', step);
            }
        }

        for (const scene of scenes) {
            const bounds = scene.getBoundingClientRect();
            if (bounds.top <= view / 2 && bounds.bottom > view / 2) {
                const tone = scene.getAttribute('data-tone');
                if (tone && story.getAttribute('data-tone') !== tone) {
                    story.setAttribute('data-tone', tone);
                }
                break;
            }
        }

        if (opening) {
            const open = opening.getBoundingClientRect();
            opening.style.setProperty('--exit', Math.min(1, Math.max(0, -open.top / open.height)).toFixed(3));
        }

        if (thread && threadHeight) {
            const drawn = view * 0.75 - story.getBoundingClientRect().top;
            thread.style.clipPath = `inset(0 0 ${Math.max(0, threadHeight - drawn)}px 0)`;
        }
    };
    const requestUpdate = () => {
        if (!ticking) {
            ticking = true;
            window.requestAnimationFrame(update);
        }
    };
    const relayout = () => {
        layoutThread();
        requestUpdate();
    };

    root.classList.add('story-motion');
    relayout();
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', relayout);
    window.addEventListener('load', relayout);
    const resizeObserver = 'ResizeObserver' in window ? new ResizeObserver(relayout) : null;
    resizeObserver?.observe(story);

    const stop = () => {
        root.classList.remove('story-motion');
        revealObserver.disconnect();
        resizeObserver?.disconnect();
        window.removeEventListener('scroll', requestUpdate);
        window.removeEventListener('resize', relayout);
        window.removeEventListener('load', relayout);
    };

    // A mid-visit switch to reduced motion shows every final state at once.
    const onReducedChange = (event: MediaQueryListEvent) => {
        if (event.matches) {
            stop();
            weave?.setAttribute('data-step', String(steps - 1));
        }
    };
    reducedMotion.addEventListener('change', onReducedChange);

    return () => {
        stop();
        reducedMotion.removeEventListener('change', onReducedChange);
    };
}
