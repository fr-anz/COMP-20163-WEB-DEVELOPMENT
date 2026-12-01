import { Link } from '@inertiajs/react';
import WeaverPortrait from '@/components/WeaverPortrait';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { fiberList } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Meta, Weaver } from '@/types';

/** Weaver directory (R30): active weavers only. */
export default function Weavers({ meta, weavers, fiberArt }: { meta: Meta; weavers: Weaver[]; fiberArt: Record<string, string> }) {
    const { t } = useT();
    return (
        <StorefrontLayout meta={meta} activeNav="weavers">
            <div className="mx-auto max-w-[1280px] px-4 py-8 @3xl:px-8 @3xl:py-12">
                <div className="border-b border-line pb-6">
                    <h1 className="font-display text-[30px] font-bold @3xl:text-h1">{t('weavers.heading')}</h1>
                </div>

                {weavers.length > 0 ? (
                    <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 @3xl:grid-cols-3 @5xl:grid-cols-4 @5xl:gap-x-6">
                        {weavers.map((weaver, index) => {
                            const place = [weaver.community, weaver.region].filter((v) => v !== '').join(' · ');
                            const craft = [fiberList(weaver.fibers), weaver.techniques].filter((v) => v !== '').join(' · ');
                            return (
                                <li key={weaver.id} className="anim-fade">
                                    <article className="group relative flex flex-col">
                                        <WeaverPortrait weaver={weaver} fiberArt={fiberArt} eager={index < 4} />
                                        <h2 className="mt-3 text-body leading-snug font-semibold">
                                            <Link
                                                href={`/weavers/${encodeURIComponent(weaver.slug)}`}
                                                className="text-left decoration-action decoration-2 underline-offset-4 group-hover:underline after:absolute after:inset-0 after:rounded-panel focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-4 focus-visible:after:outline-focus"
                                            >
                                                {weaver.display_name}
                                            </Link>
                                        </h2>
                                        {place !== '' && <p className="mt-1 text-small text-ink-2">{place}</p>}
                                        {craft !== '' && <p className="mt-1 text-small text-ink-2">{craft}</p>}
                                    </article>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <div className="mt-6 rounded-panel border border-line bg-surface p-6">
                        <h2 className="font-display text-h3 font-semibold">{t('weavers.empty')}</h2>
                        <p className="mt-3">
                            <Link className="link touch-link" href="/products">
                                {t('shell.browse_collection')}
                            </Link>
                        </p>
                    </div>
                )}
            </div>
        </StorefrontLayout>
    );
}
