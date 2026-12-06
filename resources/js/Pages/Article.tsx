import { Deferred, Link } from '@inertiajs/react';
import { Paragraphs, Sources } from '@/components/Content';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { money } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Article as ArticleRow, Meta, ProductSummary } from '@/types';

/** featuredProduct is deferred: undefined until loaded after the first paint. */
type Props = { meta: Meta; article: ArticleRow; featuredProduct?: ProductSummary | null };

/** One Heritage Journal article (R31), Figma HABI v3 "Contents": header, body, sources and the bag featured in the story. */
export default function Article({ meta, article, featuredProduct }: Props) {
    const { t } = useT();
    return (
        <StorefrontLayout meta={meta} activeNav="journal">
            <div className="v3 v3-page v3-article-page">
                <article className="v3-article">
                    <Link prefetch href="/journal" className="v3-article__back">
                        <span aria-hidden="true">← </span>
                        {t('journal.back')}
                    </Link>
                    {article.published_on && (
                        <p className="v3-tag v3-tag--lg">
                            <time dateTime={article.published_on}>{article.published_label}</time>
                        </p>
                    )}
                    <h1 className="v3-article__title v3-gradient-text">{article.title}</h1>
                    {article.excerpt !== '' && <p className="v3-article__lead">{article.excerpt}</p>}

                    {article.cover_path && (
                        <img className="v3-article__cover" src={article.cover_path} alt="" width="1216" height="560" fetchPriority="high" decoding="async" />
                    )}

                    <div className="v3-article__body">
                        <Paragraphs text={article.body} />
                    </div>

                    {(article.sources ?? '').trim() !== '' && (
                        <section className="v3-article__sources" aria-labelledby="sources">
                            <h2 id="sources">{t('journal.sources')}</h2>
                            <Sources text={article.sources} className="mt-3 list-decimal space-y-2 pl-5" />
                        </section>
                    )}
                </article>

                {/* Deferred: finding the featured bag scans the article text; it sits below the story. */}
                <Deferred data="featuredProduct" fallback={<></>}>
                    {() =>
                        featuredProduct && (
                        <section className="v3-featured" aria-labelledby="featured-h">
                            <h2 id="featured-h" className="v3-featured__heading v3-gradient-text">
                                {t('journal.featured')}
                            </h2>
                            <div className="v3-featured__band">
                                <div className="v3-featured__card">
                                    <div className="v3-featured__media">
                                        <img className="v3-gallery__backdrop" src="/assets/img/v3/card-backdrop-1.webp" alt="" aria-hidden="true" loading="lazy" />
                                        <img className="v3-featured__photo" src={featuredProduct.image_path} alt="" loading="lazy" decoding="async" />
                                    </div>
                                    <div className="v3-featured__copy">
                                        <h3 className="v3-featured__name v3-gradient-text--diagonal">{featuredProduct.name}</h3>
                                        <p className="v3-featured__origin">
                                            {featuredProduct.fiber_label}
                                            {[featuredProduct.community, featuredProduct.region].some((v) => v !== '') && (
                                                <span className="block">{[featuredProduct.community, featuredProduct.region].filter((v) => v !== '').join(', ')}</span>
                                            )}
                                        </p>
                                        <p className="v3-featured__price">
                                            <span className="sr-only">{t('product.price_label')} </span>
                                            {money(featuredProduct.price_centavos)}
                                        </p>
                                        <Link prefetch href={`/product/${featuredProduct.slug}`} className="v3-pill v3-pill--sm">
                                            {t('journal.view_bag')}
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </section>
                        )
                    }
                </Deferred>
            </div>
        </StorefrontLayout>
    );
}
