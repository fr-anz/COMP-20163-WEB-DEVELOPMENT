import { Head } from '@inertiajs/react';
import type { Meta } from '@/types';

/**
 * Keeps the tab title right while navigating between pages. The full set of
 * SEO tags is printed on the server by app.blade.php from the same `meta`.
 */
export default function PageHead({ meta }: { meta?: Meta }) {
    return meta ? <Head title={meta.title} /> : null;
}
