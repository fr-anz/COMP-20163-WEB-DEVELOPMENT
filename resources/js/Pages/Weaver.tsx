import Breadcrumb from '@/components/Breadcrumb';
import { Paragraphs } from '@/components/Content';
import ProductCard from '@/components/ProductCard';
import WeaverPortrait from '@/components/WeaverPortrait';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { fiberList } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Meta, ProductSummary, Weaver as WeaverRow } from '@/types';

type Props = { meta: Meta; weaver: WeaverRow; products: ProductSummary[]; fiberArt: Record<string, string> };

/** Weaver profile (R30): community, region, fibers, techniques, story and their bags. */
export default function Weaver({ meta, weaver, products, fiberArt }: Props) {
    const { t } = useT();
    const fibers = fiberList(weaver.fibers);
    const hasFacts = weaver.community !== '' || weaver.region !== '' || fibers !== '' || weaver.techniques !== '';

    return (
        <StorefrontLayout meta={meta} activeNav="weavers">
            <div className="mx-auto max-w-[1280px] px-4 py-6 @3xl:px-8 @3xl:py-10">
                <Breadcrumb
                    items={[
                        { href: '/', label: t('nav.home') },
                        { href: '/weavers', label: t('nav.weavers') },
                    ]}
                    current={weaver.display_name}
                />

                <div className="mt-5 grid gap-8 @min-[900px]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @min-[900px]:gap-12">
                    <div>
                        <WeaverPortrait weaver={weaver} fiberArt={fiberArt} eager />
                    </div>
                    <div>
                        <h1 className="mt-1 font-display text-[30px] font-bold @3xl:text-h1">{weaver.display_name}</h1>
                        {hasFacts && (
                            <dl className="mt-5 grid grid-cols-[120px_1fr] gap-x-4 gap-y-2 border-y border-line py-5 text-[15px]">
                                {weaver.community !== '' && (
                                    <>
                                        <dt className="text-ink-2">{t('heritage.community')}</dt>
                                        <dd>{weaver.community}</dd>
                                    </>
                                )}
                                {weaver.region !== '' && (
                                    <>
                                        <dt className="text-ink-2">{t('heritage.region')}</dt>
                                        <dd>{weaver.region}</dd>
                                    </>
                                )}
                                {fibers !== '' && (
                                    <>
                                        <dt className="text-ink-2">{t('heritage.fibers')}</dt>
                                        <dd>{fibers}</dd>
                                    </>
                                )}
                                {weaver.techniques !== '' && (
                                    <>
                                        <dt className="text-ink-2">{t('heritage.techniques')}</dt>
                                        <dd>{weaver.techniques}</dd>
                                    </>
                                )}
                            </dl>
                        )}
                        {weaver.story.trim() !== '' && (
                            <div className="mt-5 max-w-[68ch] text-[17px]">
                                <Paragraphs text={weaver.story} className="mt-4" />
                            </div>
                        )}
                    </div>
                </div>

                {products.length > 0 && (
                    <section className="mt-10 border-t border-line pt-6" aria-labelledby="weaver-bags">
                        <h2 id="weaver-bags" className="font-display text-h2 font-bold">
                            {t('weavers.bags_by', { name: weaver.display_name })}
                        </h2>
                        <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 @3xl:grid-cols-3 @5xl:grid-cols-4 @5xl:gap-x-6">
                            {products.map((product) => (
                                <ProductCard key={product.id} product={product} />
                            ))}
                        </ul>
                    </section>
                )}
            </div>
        </StorefrontLayout>
    );
}
