import { Link } from '@inertiajs/react';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { useT } from '@/lib/i18n';
import type { Article, Meta } from '@/types';

/** Heritage Journal index (R31): published articles, newest first. */
export default function Journal({ meta, articles }: { meta: Meta; articles: Article[] }) {
    const { t } = useT();
    return (
        <StorefrontLayout meta={meta} activeNav="journal">
            <div className="mx-auto max-w-[1280px] px-4 py-8 @3xl:px-8 @3xl:py-12">
                <div className="border-b border-line pb-6">
                    <h1 className="font-display text-[30px] font-bold @3xl:text-h1">{t('journal.heading')}</h1>
                </div>

                {articles.length > 0 ? (
                    <ul className="mt-6 grid gap-x-6 gap-y-8 @3xl:grid-cols-2 @5xl:grid-cols-3">
                        {articles.map((article, index) => (
                            <li key={article.slug} className="anim-fade">
                                <article className="group relative flex flex-col">
                                    <div className="aspect-[16/9] overflow-hidden rounded-panel border border-line bg-[#F3EEE4]">
                                        <img
                                            src={article.cover_path || '/assets/img/reference/hero-band.svg'}
                                            alt=""
                                            className="block h-full w-full object-cover"
                                            width="640"
                                            height="360"
                                            {...(index < 3 ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })}
                                            decoding="async"
                                        />
                                    </div>
                                    <h2 className="mt-4 font-display text-h3 font-semibold">
                                        <Link
                                            href={`/journal/${encodeURIComponent(article.slug)}`}
                                            className="text-left decoration-action decoration-2 underline-offset-4 group-hover:underline after:absolute after:inset-0 after:rounded-panel focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-4 focus-visible:after:outline-focus"
                                        >
                                            {article.title}
                                        </Link>
                                    </h2>
                                    {article.excerpt !== '' && <p className="mt-2 text-ink-2">{article.excerpt}</p>}
                                    {article.published_on && (
                                        <p className="mt-2 text-small text-ink-2">
                                            <time dateTime={article.published_on}>{article.published_label}</time>
                                        </p>
                                    )}
                                </article>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <div className="mt-6 rounded-panel border border-line bg-surface p-6">
                        <h2 className="font-display text-h3 font-semibold">{t('journal.empty')}</h2>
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
