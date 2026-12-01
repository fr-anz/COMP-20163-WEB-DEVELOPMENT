import StorefrontLayout from '@/layouts/StorefrontLayout';
import type { Meta } from '@/types';

/** Placeholder until L3 ports the home story. */
export default function Home({ meta }: { meta: Meta }) {
    return (
        <StorefrontLayout meta={meta} activeNav="discover">
            <div className="mx-auto max-w-[1280px] px-4 py-16 @3xl:px-8">
                <h1 className="font-display text-[30px] font-bold @3xl:text-h1">{meta.title}</h1>
            </div>
        </StorefrontLayout>
    );
}
