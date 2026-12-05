import Breadcrumb from '@/components/Breadcrumb';
import { Paragraphs } from '@/components/Content';
import ProductCard from '@/components/ProductCard';
import { weaverPhoto } from '@/components/WeaverPortrait';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { fiberList } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Meta, ProductSummary, Weaver as WeaverRow } from '@/types';

type Props = { meta: Meta; weaver: WeaverRow; products: ProductSummary[] };

/** Weaver profile (R30), v3 skin: portrait on the orange texture, facts, story and their bags. */
export default function Weaver({ meta, weaver, products }: Props) {
    const { t } = useT();
    const fibers = fiberList(weaver.fibers);
    const hasFacts = weaver.community !== '' || weaver.region !== '' || fibers !== '' || weaver.techniques !== '';

    return (
        <StorefrontLayout meta={meta} activeNav="weavers">
            <div className="v3 v3-page">
                <div className="v3-weaver">
                    <Breadcrumb
                        items={[
                            { href: '/', label: t('nav.home') },
                            { href: '/weavers', label: t('nav.meet_weavers') },
                        ]}
                        current={weaver.display_name}
                    />

                    <div className="v3-weaver__top">
                        <div className="v3-weaver__portrait">
                            <img src={weaverPhoto(weaver)} alt="" width="480" height="420" fetchPriority="high" decoding="async" />
                        </div>
                        <div>
                            <p className="v3-museum__label">{t('weavers.title')}</p>
                            <h1 className="v3-title v3-gradient-text--diagonal">{weaver.display_name}</h1>
                            {hasFacts && (
                                <dl className="v3-weaver__facts">
                                    {weaver.community !== '' && (
                                        <>
                                            <dt>{t('heritage.community')}</dt>
                                            <dd>{weaver.community}</dd>
                                        </>
                                    )}
                                    {weaver.region !== '' && (
                                        <>
                                            <dt>{t('heritage.region')}</dt>
                                            <dd>{weaver.region}</dd>
                                        </>
                                    )}
                                    {fibers !== '' && (
                                        <>
                                            <dt>{t('heritage.fibers')}</dt>
                                            <dd>{fibers}</dd>
                                        </>
                                    )}
                                    {weaver.techniques !== '' && (
                                        <>
                                            <dt>{t('heritage.techniques')}</dt>
                                            <dd>{weaver.techniques}</dd>
                                        </>
                                    )}
                                </dl>
                            )}
                            {weaver.story.trim() !== '' && (
                                <div className="v3-weaver__story">
                                    <Paragraphs text={weaver.story} />
                                </div>
                            )}
                        </div>
                    </div>

                    {products.length > 0 && (
                        <section className="v3-weaver__bags" aria-labelledby="weaver-bags">
                            <h2 id="weaver-bags" className="v3-gradient-text--diagonal">
                                {t('weavers.bags_by', { name: weaver.display_name })}
                            </h2>
                            <ul className="v3-cards">
                                {products.map((product, index) => (
                                    <ProductCard key={product.id} product={product} index={index} />
                                ))}
                            </ul>
                        </section>
                    )}
                </div>
            </div>
        </StorefrontLayout>
    );
}
