import { createInertiaApp, router } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';
import type { ComponentType } from 'react';

// Each page is its own chunk: a shopper never downloads the admin and weaver portals, and
// staff never download the storefront. Shared code (layouts, components) is split out by Vite.
const pages = import.meta.glob<{ default: ComponentType }>('./Pages/**/*.tsx');

// Read-only storefront links prefetch on hover (`<Link prefetch>`) and keep the response for
// 30 s, Inertia's default. Every page also carries the bag and the language, so any change
// (a cart update, a language switch, checkout) drops the prefetched copies: a page opened
// from the cache can never show a stale bag or the old language.
router.on('finish', (event) => {
    if (event.detail.visit.method !== 'get') {
        router.flushAll();
    }
});

createInertiaApp({
    title: (title) => title,
    resolve: (name) => {
        const page = pages[`./Pages/${name}.tsx`];
        if (!page) {
            throw new Error(`Inertia page not found: ${name}`);
        }
        return page().then((module) => module.default);
    },
    setup({ el, App, props }) {
        createRoot(el).render(<App {...props} />);
    },
});
