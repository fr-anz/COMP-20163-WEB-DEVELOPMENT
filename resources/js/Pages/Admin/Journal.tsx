import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import { StaffForm, td, Th } from '@/components/admin/ui';
import StaffLayout from '@/layouts/StaffLayout';

type Article = { id: number; title: string; slug: string; status: string; published_at: string | null; updated_at: string };

/** Heritage Journal articles (R31): drafts and published, publish and unpublish. */
export default function Journal({ articles }: { articles: Article[] }) {
    return (
        <StaffLayout title="Journal" activeNav="journal">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <h1 className="text-h2 font-semibold">Journal</h1>
                <Link className="btn btn--primary btn--sm" href="/admin/journal/new">
                    <Icon name="plus" size={18} />
                    <span>Add article</span>
                </Link>
            </div>
            <div className="relative overflow-x-auto rounded-control border border-line bg-surface">
                <table className="w-full min-w-[640px] text-left text-small">
                    <caption className="sr-only">Journal articles</caption>
                    <thead>
                        <tr>
                            {['Article', 'Status', 'Published', 'Updated'].map((heading) => (
                                <Th key={heading}>{heading}</Th>
                            ))}
                            <Th right>
                                <span className="sr-only">Actions</span>
                            </Th>
                        </tr>
                    </thead>
                    <tbody>
                        {articles.length > 0 ? (
                            articles.map((article) => {
                                const published = article.status === 'published';
                                return (
                                    <tr key={article.id} className="hover:bg-page">
                                        <td className={td}>
                                            <span className="font-semibold">{article.title}</span>
                                            <span className="block text-caption text-ink-2">/journal/{article.slug}</span>
                                        </td>
                                        <td className={td}>
                                            {published ? (
                                                <span className="chip bg-success-bg text-success">
                                                    <Icon name="check" size={14} />
                                                    Published
                                                </span>
                                            ) : (
                                                <span className="chip bg-inset text-ink-2">
                                                    <Icon name="edit" size={14} />
                                                    Draft
                                                </span>
                                            )}
                                        </td>
                                        <td className={`${td} tabular-nums`}>{article.published_at ? article.published_at.slice(0, 10) : '—'}</td>
                                        <td className={`${td} tabular-nums`}>{article.updated_at.slice(0, 10)}</td>
                                        <td className={`${td} text-right`}>
                                            <div className="flex flex-wrap items-center justify-end gap-1">
                                                <Link href={`/admin/journal/${article.id}/edit`} aria-label={`Edit ${article.title}`} title={`Edit ${article.title}`} className="icon-btn relative">
                                                    <Icon name="edit" />
                                                </Link>
                                                <StaffForm action={`/admin/journal/${article.id}/${published ? 'unpublish' : 'publish'}`}>
                                                    <button type="submit" className={`btn ${published ? 'btn--tertiary' : 'btn--secondary'} btn--sm`}>
                                                        {published ? 'Unpublish' : 'Publish'}
                                                        <span className="sr-only"> {article.title}</span>
                                                    </button>
                                                </StaffForm>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td colSpan={5} className="px-3 py-2.5 text-ink-2">
                                    No articles yet.{' '}
                                    <Link className="link" href="/admin/journal/new">
                                        Write the first article
                                    </Link>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </StaffLayout>
    );
}
