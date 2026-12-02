import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import ImagePicker from '@/components/admin/ImagePicker';
import { ErrorSummary, Field, StaffForm, type Errors } from '@/components/admin/ui';
import StaffLayout from '@/layouts/StaffLayout';

type Props = { article: { id: number; cover_path: string | null } | null; values: Record<string, string>; errors: Errors; limits: Record<string, number> };

/** Write or edit a journal article; new articles start as drafts. */
export default function ArticleForm({ article, values, errors, limits }: Props) {
    const title = article ? 'Edit article' : 'Add article';
    return (
        <StaffLayout title={title} activeNav="journal">
            <Link href="/admin/journal" className="btn btn--tertiary btn--sm">
                <Icon name="arrow-left" size={18} />
                <span>All articles</span>
            </Link>
            <h1 className="mt-2 mb-4 text-h2 font-semibold">{title}</h1>
            <StaffForm action={article ? `/admin/journal/${article.id}` : '/admin/journal'} className="max-w-[720px] rounded-panel border border-line bg-surface">
                <div className="grid gap-4 px-5 py-4">
                    <ErrorSummary errors={errors} />
                    <Field name="title" label="Title" value={values.title} errors={errors} required maxLength={limits.title} />
                    <Field name="slug" label="Address" value={values.slug} errors={errors} maxLength={limits.slug} optional autoComplete="off" hint="Shown as /journal/address. Leave empty to create it from the title." />
                    <Field name="excerpt" label="Excerpt" value={values.excerpt} errors={errors} textarea rows={2} maxLength={limits.excerpt} optional />
                    <Field name="body" label="Article text" value={values.body} errors={errors} required textarea rows={14} maxLength={limits.body} hint="Plain text. Leave a blank line between paragraphs." />
                    <Field
                        name="sources"
                        label="Sources"
                        value={values.sources}
                        errors={errors}
                        textarea
                        rows={4}
                        maxLength={limits.sources}
                        optional
                        hint="One per line: Author or Organisation. Title. Publisher, Year. https://… (link optional)."
                    />
                    <div>
                        <p className="field-label" id="f-cover-title">
                            Cover image
                        </p>
                        <ImagePicker
                            name="cover"
                            current={article?.cover_path ?? null}
                            currentAlt="Current cover"
                            thumbClass="h-12 w-20"
                            showEmptyThumb={false}
                            label="Upload cover"
                            hint="JPG, PNG or WebP · up to 2 MB · 16:9"
                            error={errors.cover}
                        />
                    </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-page px-5 py-3">
                    <Link className="btn btn--secondary" href="/admin/journal">
                        <span>Cancel</span>
                    </Link>
                    <button type="submit" className="btn btn--primary">
                        <span>{article ? 'Save article' : 'Save draft'}</span>
                    </button>
                </div>
            </StaffForm>
        </StaffLayout>
    );
}
