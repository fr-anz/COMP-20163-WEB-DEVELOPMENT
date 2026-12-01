import Breadcrumb from '@/components/Breadcrumb';
import { Paragraphs, Sources } from '@/components/Content';
import StorefrontLayout from '@/layouts/StorefrontLayout';
import { useT } from '@/lib/i18n';
import type { Article as ArticleRow, Meta } from '@/types';

/** One Heritage Journal article (R31) with its sources. */
export default function Article({ meta, article }: { meta: Meta; article: ArticleRow }) {
    const { t } = useT();
    return (
        <StorefrontLayout meta={meta} activeNav="journal">
            <article className="mx-auto max-w-[720px] px-4 py-6 @3xl:px-8 @3xl:py-10">
                <Breadcrumb
                    items={[
                        { href: '/', label: t('nav.home') },
                        { href: '/journal', label: t('nav.journal') },
                    ]}
                    current={article.title}
                />

                <h1 className="mt-5 font-display text-[30px] font-bold @3xl:text-display">{article.title}</h1>
                {article.published_on && (
                    <p className="mt-3 text-small text-ink-2">
                        <time dateTime={article.published_on}>{article.published_label}</time>
                    </p>
                )}

                {article.cover_path && (
                    <div className="mt-6 aspect-[16/9] overflow-hidden rounded-panel border border-line bg-[#F3EEE4]">
                        <img src={article.cover_path} alt="" className="block h-full w-full object-cover" width="720" height="405" fetchPriority="high" decoding="async" />
                    </div>
                )}

                <div className="mt-6 max-w-[68ch] text-[17px]">
                    <Paragraphs text={article.body} className="mt-4" />
                </div>

                {(article.sources ?? '').trim() !== '' && (
                    <section className="mt-10 border-t border-line pt-6" aria-labelledby="sources">
                        <h2 id="sources" className="text-body font-semibold">
                            {t('journal.sources')}
                        </h2>
                        <Sources text={article.sources} className="mt-3 list-decimal space-y-2 pl-5 text-small text-ink-2" />
                    </section>
                )}
            </article>
        </StorefrontLayout>
    );
}
