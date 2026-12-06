import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { useT } from '@/lib/i18n';
import type { Article, Meta } from '@/types';

const IMG = '/assets/img/v3';

/** Heritage Journal index (R31), Figma HABI v3: the newest article as a featured story, the rest as cards. */
export default function Journal({ meta, articles }: { meta: Meta; articles: Article[] }) {
    const { t } = useT();
    const [featured, ...rest] = articles;

    return (
        <StorefrontLayout meta={meta} activeNav="journal">
            <div className="v3 v3-page">
                <div className="v3-journal-page">
                    <h1 className="sr-only">{t('journal.heading')}</h1>
                    <p className="v3-journal-page__lead">{t('journal.lead')}</p>

                    {featured ? (
                        <>
                            <article className="v3-feature">
                                <img
                                    className="v3-feature__image"
                                    src={featured.cover_path || `${IMG}/journal-featured.webp`}
                                    alt=""
                                    width="625"
                                    height="482"
                                    fetchPriority="high"
                                    decoding="async"
                                />
                                <div className="v3-feature__copy">
                                    {featured.published_on && (
                                        <p className="v3-tag">
                                            <time dateTime={featured.published_on}>{featured.published_label}</time>
                                        </p>
                                    )}
                                    <h2 className="v3-feature__title v3-gradient-text--diagonal">{featured.title}</h2>
                                    {featured.excerpt !== '' && <p className="v3-feature__excerpt">{featured.excerpt}</p>}
                                    <Link prefetch href={`/journal/${encodeURIComponent(featured.slug)}`} className="v3-read-link v3-feature__link" aria-label={t('home.read_article', { title: featured.title })}>
                                        <span>{t('journal.read_article')}</span> <Icon name="arrow-right" size={16} />
                                    </Link>
                                </div>
                            </article>

                            {rest.length > 0 && (
                                <ul className="v3-stories">
                                    {rest.map((article, index) => (
                                        <li key={article.slug}>
                                            <article className="v3-story group">
                                                <img
                                                    className="v3-story__image"
                                                    src={article.cover_path || `${IMG}/journal-thumb-${(index % 3) + 1}.webp`}
                                                    alt=""
                                                    width="407"
                                                    height="361"
                                                    loading="lazy"
                                                    decoding="async"
                                                />
                                                <div className="v3-story__copy">
                                                    <h2 className="v3-story__title v3-gradient-text--diagonal">
                                                        <Link prefetch href={`/journal/${encodeURIComponent(article.slug)}`} className="v3-story__link">
                                                            {article.title}
                                                        </Link>
                                                    </h2>
                                                    {article.excerpt !== '' && <p className="v3-story__excerpt">{article.excerpt}</p>}
                                                    {article.published_on && (
                                                        <p className="v3-story__meta">
                                                            <time dateTime={article.published_on}>{article.published_label}</time>
                                                        </p>
                                                    )}
                                                </div>
                                            </article>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </>
                    ) : (
                        <div className="v3-feature">
                            <div className="v3-feature__copy">
                                <h2 className="v3-feature__title v3-gradient-text--diagonal">{t('journal.empty')}</h2>
                                <Link prefetch className="v3-read-link" href="/products">
                                    {t('shell.browse_collection')}
                                </Link>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </StorefrontLayout>
    );
}
