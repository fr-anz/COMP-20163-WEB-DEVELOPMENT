import { Head } from '@inertiajs/react';

type Props = {
    appName: string;
};

export default function Home({ appName }: Props) {
    return (
        <>
            <Head title="Home" />
            <main id="main-content" className="mx-auto max-w-[1280px] px-4 py-16">
                <h1 className="font-display text-[30px] font-bold @3xl:text-h1">{appName}</h1>
                <p className="mt-4 text-body">Laravel + Inertia skeleton. The storefront is being ported here.</p>
            </main>
        </>
    );
}
