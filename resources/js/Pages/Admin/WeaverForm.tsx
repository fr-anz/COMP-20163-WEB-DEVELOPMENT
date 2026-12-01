import { Link } from '@inertiajs/react';
import Icon from '@/components/Icon';
import ImagePicker from '@/components/admin/ImagePicker';
import { ErrorSummary, Field, StaffForm, type Errors } from '@/components/admin/ui';
import StaffLayout from '@/layouts/StaffLayout';

type Props = {
    weaver: { id: number; display_name: string; photo_path: string | null } | null;
    values: Record<string, string>;
    errors: Errors;
    limits: Record<string, number>;
    min_password: number;
};

/** Add or edit a weaver account and public profile. */
export default function WeaverForm({ weaver, values, errors, limits, min_password }: Props) {
    const title = weaver ? `Edit ${weaver.display_name}` : 'Add weaver';
    return (
        <StaffLayout title={title} activeNav="weavers">
            <Link href="/admin/weavers" className="btn btn--tertiary btn--sm">
                <Icon name="arrow-left" size={18} />
                <span>All weavers</span>
            </Link>
            <h1 className="mt-2 mb-4 text-h2 font-semibold">{title}</h1>
            <StaffForm action={weaver ? `/admin/weavers/${weaver.id}` : '/admin/weavers'} className="max-w-[640px] rounded-panel border border-line bg-surface">
                <div className="grid gap-4 px-5 py-4">
                    <ErrorSummary errors={errors} />
                    <Field name="email" label="Sign-in email" value={values.email} errors={errors} required type="email" autoComplete="off" maxLength={limits.email} />
                    {!weaver && (
                        <Field
                            name="password"
                            label="Initial password"
                            value=""
                            errors={errors}
                            type="password"
                            autoComplete="new-password"
                            optional
                            hint={`At least ${min_password} characters. Leave empty to generate one; it is shown once after saving.`}
                        />
                    )}
                    <Field name="display_name" label="Display name" value={values.display_name} errors={errors} required maxLength={limits.display_name} />
                    <div className="grid gap-4 @2xl:grid-cols-2">
                        <Field name="community" label="Community" value={values.community} errors={errors} maxLength={limits.community} />
                        <Field name="region" label="Region" value={values.region} errors={errors} maxLength={limits.region} />
                    </div>
                    <div className="grid gap-4 @2xl:grid-cols-2">
                        <Field name="fibers" label="Fibers" value={values.fibers} errors={errors} maxLength={limits.fibers} placeholder="e.g. tikog, pandan" />
                        <Field name="techniques" label="Techniques" value={values.techniques} errors={errors} maxLength={limits.techniques} />
                    </div>
                    <Field name="story" label="Story" value={values.story} errors={errors} textarea rows={6} maxLength={limits.story} hint="Plain text. Leave a blank line between paragraphs." />
                    <div>
                        <p className="field-label" id="f-photo-title">
                            Photo
                        </p>
                        <ImagePicker
                            name="photo"
                            current={weaver?.photo_path ?? null}
                            currentAlt="Current profile photo"
                            label="Upload photo"
                            hint="JPG, PNG or WebP · up to 2 MB · 4:5 illustration"
                            error={errors.photo}
                        />
                    </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-page px-5 py-3">
                    <Link className="btn btn--secondary" href="/admin/weavers">
                        <span>Cancel</span>
                    </Link>
                    <button type="submit" className="btn btn--primary">
                        <span>{weaver ? 'Save weaver' : 'Add weaver'}</span>
                    </button>
                </div>
            </StaffForm>
        </StaffLayout>
    );
}
